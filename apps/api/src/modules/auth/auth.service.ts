import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { queryMany, queryOne, withTransaction } from '../../db/pool.js';
import { AuditService } from '../../common/audit.service.js';
import { getAccessSecret, getRefreshSecret } from '../../common/auth.guard.js';

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function generateReferralCode(orgName: string): string {
  const prefix = orgName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6)
    .padEnd(4, 'X');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
}

@Injectable()
export class AuthService {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  private async issueTokens(userId: string, orgId: string) {
    const accessToken = jwt.sign({ sub: userId, orgId }, getAccessSecret(), {
      expiresIn: (process.env.JWT_ACCESS_TTL ?? '15m') as jwt.SignOptions['expiresIn'],
    });
    const rawRefresh = crypto.randomBytes(40).toString('hex');
    const refreshJwt = jwt.sign({ sub: userId, orgId, jti: rawRefresh }, getRefreshSecret(), {
      expiresIn: (process.env.JWT_REFRESH_TTL ?? '7d') as jwt.SignOptions['expiresIn'],
    });

    await queryOne(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
      [userId, sha256(refreshJwt)],
    );

    return { accessToken, refreshToken: refreshJwt };
  }

  async registerWithEmail(input: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    orgType: 'SUPPLIER' | 'PLANT' | 'LOGISTICS';
    organizationName: string;
    businessType?: string;
    city: string;
    referralCode?: string;
  }) {
    const emailLower = input.email.toLowerCase();
    const existing = await queryOne<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [
      emailLower,
    ]);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }
    if (input.phone) {
      const phoneExists = await queryOne<{ id: string }>(`SELECT id FROM users WHERE phone = $1`, [
        input.phone,
      ]);
      if (phoneExists) {
        throw new ConflictException('An account with this phone number already exists');
      }
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const roleKey =
      input.orgType === 'SUPPLIER'
        ? 'SUPPLIER_ADMIN'
        : input.orgType === 'PLANT'
          ? 'PLANT_ADMIN'
          : 'LOGISTICS_PARTNER';

    const created = await withTransaction(async (client) => {
      const userRes = await client.query<{ id: string }>(
        `INSERT INTO users (full_name, email, phone, password_hash, email_verified)
         VALUES ($1, $2, $3, $4, FALSE) RETURNING id`,
        [input.fullName, emailLower, input.phone ?? null, passwordHash],
      );
      const userId = userRes.rows[0].id;

      const orgRes = await client.query<{ id: string }>(
        `INSERT INTO organizations (name, org_type, city, referral_code, created_by_user_id)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [
          input.organizationName,
          input.orgType,
          input.city,
          generateReferralCode(input.organizationName),
          userId,
        ],
      );
      const orgId = orgRes.rows[0].id;

      const roleRes = await client.query<{ id: string }>(`SELECT id FROM roles WHERE key = $1`, [
        roleKey,
      ]);
      if (!roleRes.rows[0]) {
        throw new Error(`Role ${roleKey} missing in database. Run seed first.`);
      }

      await client.query(
        `INSERT INTO organization_members (organization_id, user_id, role_id, is_primary)
         VALUES ($1, $2, $3, TRUE)`,
        [orgId, userId, roleRes.rows[0].id],
      );

      if (input.orgType === 'SUPPLIER') {
        await client.query(
          `INSERT INTO supplier_profiles (organization_id, business_type, city, contact_person)
           VALUES ($1, $2, $3, $4)`,
          [orgId, input.businessType ?? 'OTHER_ORGANIC', input.city, input.fullName],
        );
      } else if (input.orgType === 'PLANT') {
        await client.query(
          `INSERT INTO plant_profiles (organization_id, plant_name, daily_capacity_kg, service_radius_km, address_line, locality, city, latitude, longitude, operational_hours)
           VALUES ($1, $2, 5000, 35, 'To be completed', $3, $3, 18.5204, 73.8567, '07:00 - 19:00 IST')`,
          [orgId, input.organizationName, input.city],
        );
      } else {
        await client.query(
          `INSERT INTO logistics_profiles (organization_id, service_areas, contact_phone)
           VALUES ($1, $2, $3)`,
          [orgId, input.city, input.phone ?? ''],
        );
      }

      if (input.referralCode) {
        const referrer = await client.query<{ id: string }>(
          `SELECT id FROM organizations WHERE referral_code = $1`,
          [input.referralCode.trim().toUpperCase()],
        );
        if (referrer.rows[0] && referrer.rows[0].id !== orgId) {
          await client.query(
            `INSERT INTO referrals (referrer_org_id, referred_org_id, referral_code_used)
             VALUES ($1, $2, $3)`,
            [referrer.rows[0].id, orgId, input.referralCode.trim().toUpperCase()],
          );
        }
      }

      await this.audit.log(
        {
          actorUserId: userId,
          actorOrgId: orgId,
          action: 'USER_REGISTERED',
          entityType: 'ORGANIZATION',
          entityId: orgId,
          metadata: { orgType: input.orgType, method: 'EMAIL' },
        },
        client,
      );

      return { userId, orgId };
    });

    const tokens = await this.issueTokens(created.userId, created.orgId);
    const profile = await this.getMe(created.userId, created.orgId);
    return { ...tokens, user: profile };
  }

  async requestOtp(phone: string, purpose: 'REGISTER' | 'LOGIN') {
    const code = String(crypto.randomInt(100000, 1000000));
    await queryOne(
      `INSERT INTO otp_challenges (phone, purpose, code_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')`,
      [phone, purpose, sha256(code)],
    );

    const isDevMode =
      process.env.NODE_ENV !== 'production' && (process.env.OTP_DEV_MODE ?? 'true') === 'true';

    if (isDevMode) {
      console.log(`[BioSetu Dev OTP] phone=${phone} purpose=${purpose} code=${code}`);
    }

    return {
      sent: true,
      expiresInSeconds: 600,
      ...(isDevMode ? { devCode: code } : {}),
    };
  }

  async verifyOtp(input: {
    phone: string;
    code: string;
    portal?: 'SUPPLIER' | 'PLANT' | 'LOGISTICS' | 'PLATFORM';
    fullName?: string;
    orgType?: 'SUPPLIER' | 'PLANT' | 'LOGISTICS';
    organizationName?: string;
    businessType?: string;
    city?: string;
    referralCode?: string;
  }) {
    const challenge = await queryOne<{
      id: string;
      code_hash: string;
      attempts: number;
    }>(
      `SELECT id, code_hash, attempts
       FROM otp_challenges
       WHERE phone = $1 AND consumed_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [input.phone],
    );

    if (!challenge) {
      throw new UnauthorizedException('OTP expired or not found. Request a new code.');
    }
    if (challenge.attempts >= 5) {
      throw new UnauthorizedException('Too many OTP attempts. Request a new code.');
    }

    if (sha256(input.code) !== challenge.code_hash) {
      await queryOne(`UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1`, [
        challenge.id,
      ]);
      throw new UnauthorizedException('Invalid OTP code');
    }

    await queryOne(`UPDATE otp_challenges SET consumed_at = NOW() WHERE id = $1`, [challenge.id]);

    const existingUser = await queryOne<{ id: string }>(
      `SELECT id FROM users WHERE phone = $1`,
      [input.phone],
    );

    if (existingUser) {
      const membership = await queryOne<{ organization_id: string; org_type: string }>(
        `SELECT om.organization_id, o.org_type
         FROM organization_members om
         JOIN organizations o ON o.id = om.organization_id
         WHERE om.user_id = $1 ORDER BY om.is_primary DESC LIMIT 1`,
        [existingUser.id],
      );
      if (!membership) {
        throw new UnauthorizedException('No organization membership found');
      }
      if (input.portal && membership.org_type !== input.portal) {
        throw new ForbiddenException(
          `This account belongs to the ${membership.org_type} workflow. Please sign in from its dedicated portal.`,
        );
      }
      await queryOne(`UPDATE users SET phone_verified = TRUE WHERE id = $1`, [existingUser.id]);
      await queryOne(
        `INSERT INTO organization_badges (organization_id, badge, explanation)
         VALUES ($1, 'CONTACT_VERIFIED', 'Phone number verified via OTP')
         ON CONFLICT (organization_id, badge) DO NOTHING`,
        [membership.organization_id],
      );
      const tokens = await this.issueTokens(existingUser.id, membership.organization_id);
      const profile = await this.getMe(existingUser.id, membership.organization_id);
      return { ...tokens, user: profile };
    }

    if (!input.fullName || !input.organizationName || !input.orgType) {
      throw new BadRequestException(
        'New registration requires fullName, organizationName, and orgType',
      );
    }

    const roleKey =
      input.orgType === 'SUPPLIER'
        ? 'SUPPLIER_ADMIN'
        : input.orgType === 'PLANT'
          ? 'PLANT_ADMIN'
          : 'LOGISTICS_PARTNER';

    const created = await withTransaction(async (client) => {
      const userRes = await client.query<{ id: string }>(
        `INSERT INTO users (full_name, phone, phone_verified) VALUES ($1, $2, TRUE) RETURNING id`,
        [input.fullName, input.phone],
      );
      const userId = userRes.rows[0].id;
      const city = input.city ?? 'Bangalore';

      const orgRes = await client.query<{ id: string }>(
        `INSERT INTO organizations (name, org_type, city, referral_code, created_by_user_id)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [
          input.organizationName,
          input.orgType,
          city,
          generateReferralCode(input.organizationName!),
          userId,
        ],
      );
      const orgId = orgRes.rows[0].id;

      const roleRes = await client.query<{ id: string }>(`SELECT id FROM roles WHERE key = $1`, [
        roleKey,
      ]);
      await client.query(
        `INSERT INTO organization_members (organization_id, user_id, role_id, is_primary)
         VALUES ($1, $2, $3, TRUE)`,
        [orgId, userId, roleRes.rows[0].id],
      );

      await client.query(
        `INSERT INTO organization_badges (organization_id, badge, explanation)
         VALUES ($1, 'CONTACT_VERIFIED', 'Phone number verified via OTP')`,
        [orgId],
      );

      if (input.orgType === 'SUPPLIER') {
        await client.query(
          `INSERT INTO supplier_profiles (organization_id, business_type, city, contact_person)
           VALUES ($1, $2, $3, $4)`,
          [orgId, input.businessType ?? 'OTHER_ORGANIC', city, input.fullName],
        );
      } else if (input.orgType === 'PLANT') {
        await client.query(
          `INSERT INTO plant_profiles (organization_id, plant_name, daily_capacity_kg, service_radius_km, address_line, locality, city, latitude, longitude, operational_hours)
           VALUES ($1, $2, 5000, 35, 'To be completed', $3, $3, 18.5204, 73.8567, '07:00 - 19:00 IST')`,
          [orgId, input.organizationName, city],
        );
      } else {
        await client.query(
          `INSERT INTO logistics_profiles (organization_id, service_areas, contact_phone)
           VALUES ($1, $2, $3)`,
          [orgId, city, input.phone],
        );
      }

      if (input.referralCode) {
        const referrer = await client.query<{ id: string }>(
          `SELECT id FROM organizations WHERE referral_code = $1`,
          [input.referralCode.trim().toUpperCase()],
        );
        if (referrer.rows[0] && referrer.rows[0].id !== orgId) {
          await client.query(
            `INSERT INTO referrals (referrer_org_id, referred_org_id, referral_code_used)
             VALUES ($1, $2, $3)`,
            [referrer.rows[0].id, orgId, input.referralCode.trim().toUpperCase()],
          );
        }
      }

      await this.audit.log(
        {
          actorUserId: userId,
          actorOrgId: orgId,
          action: 'USER_REGISTERED',
          entityType: 'ORGANIZATION',
          entityId: orgId,
          metadata: { orgType: input.orgType, method: 'OTP' },
        },
        client,
      );

      return { userId, orgId };
    });

    const tokens = await this.issueTokens(created.userId, created.orgId);
    const profile = await this.getMe(created.userId, created.orgId);
    return { ...tokens, user: profile };
  }

  async loginWithEmail(
    email: string,
    password: string,
    portal?: 'SUPPLIER' | 'PLANT' | 'LOGISTICS' | 'PLATFORM',
  ) {
    const user = await queryOne<{
      id: string;
      password_hash: string | null;
      is_active: boolean;
    }>(`SELECT id, password_hash, is_active FROM users WHERE email = $1`, [
      email.toLowerCase(),
    ]);

    if (!user || !user.password_hash || !user.is_active) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const membership = await queryOne<{
      organization_id: string;
      org_type: string;
      is_suspended: boolean;
    }>(
      `SELECT om.organization_id, o.org_type, o.is_suspended
       FROM organization_members om
       JOIN organizations o ON o.id = om.organization_id
       WHERE om.user_id = $1
       ORDER BY om.is_primary DESC LIMIT 1`,
      [user.id],
    );

    if (!membership) {
      throw new UnauthorizedException('No organization associated with this user');
    }
    if (membership.is_suspended) {
      throw new UnauthorizedException('Organization account is suspended');
    }
    if (portal && membership.org_type !== portal) {
      throw new ForbiddenException(
        `This account belongs to the ${membership.org_type} workflow. Please sign in through its dedicated portal.`,
      );
    }

    const tokens = await this.issueTokens(user.id, membership.organization_id);
    const profile = await this.getMe(user.id, membership.organization_id);
    return { ...tokens, user: profile };
  }

  async refreshSession(refreshToken: string) {
    let payload: { sub: string; orgId: string };
    try {
      payload = jwt.verify(refreshToken, getRefreshSecret()) as { sub: string; orgId: string };
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const hash = sha256(refreshToken);
    const stored = await queryOne<{ id: string }>(
      `SELECT id FROM refresh_tokens
       WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()`,
      [hash],
    );
    if (!stored) {
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    await queryOne(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`, [stored.id]);
    const tokens = await this.issueTokens(payload.sub, payload.orgId);
    const profile = await this.getMe(payload.sub, payload.orgId);
    return { ...tokens, user: profile };
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await queryOne(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1`, [
        sha256(refreshToken),
      ]);
    }
    return { loggedOut: true };
  }

  async requestPasswordReset(email: string) {
    const user = await queryOne<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [
      email.toLowerCase(),
    ]);
    if (!user) {
      return { sent: true };
    }
    const token = crypto.randomBytes(24).toString('hex');
    await queryOne(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      [user.id, sha256(token)],
    );
    const isDevMode =
      process.env.NODE_ENV !== 'production' && (process.env.OTP_DEV_MODE ?? 'true') === 'true';
    if (isDevMode) {
      console.log(`[BioSetu Dev Password Reset] email=${email} token=${token}`);
    }
    return { sent: true, ...(isDevMode ? { devResetToken: token } : {}) };
  }

  async resetPassword(token: string, newPassword: string) {
    if (newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }
    const row = await queryOne<{ id: string; user_id: string }>(
      `SELECT id, user_id FROM password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()`,
      [sha256(token)],
    );
    if (!row) {
      throw new BadRequestException('Invalid or expired password reset token');
    }
    const hash = await bcrypt.hash(newPassword, 10);
    await withTransaction(async (client) => {
      await client.query(`UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`, [
        hash,
        row.user_id,
      ]);
      await client.query(`UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`, [
        row.id,
      ]);
    });
    return { reset: true };
  }

  async listDemoProfiles(portal?: 'SUPPLIER' | 'PLANT' | 'PLATFORM') {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Demo profiles are disabled in production');
    }
    return queryMany(
      `SELECT u.id AS "userId", u.full_name AS "fullName", u.email,
              o.id AS "organizationId", o.name AS "organizationName",
              o.org_type AS "orgType", o.city, o.verification_status AS "verificationStatus",
              r.key AS "roleKey"
       FROM users u
       JOIN organization_members om ON om.user_id = u.id
       JOIN organizations o ON o.id = om.organization_id
       JOIN roles r ON r.id = om.role_id
       WHERE u.email IN ('indiranagar.hotel@wasteinenergyout.in', 'peenya.plant@wasteinenergyout.in')
         AND o.is_suspended = FALSE
         AND ($1::text IS NULL OR o.org_type::text = $1)
       ORDER BY CASE o.org_type WHEN 'SUPPLIER' THEN 1 ELSE 2 END`,
      [portal ?? null],
    );
  }

  async loginDemoProfile(userId: string, portal: 'SUPPLIER' | 'PLANT' | 'PLATFORM') {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Demo login is disabled in production');
    }
    const membership = await queryOne<{
      user_id: string;
      organization_id: string;
      org_type: string;
      is_suspended: boolean;
    }>(
      `SELECT u.id AS user_id, o.id AS organization_id, o.org_type, o.is_suspended
       FROM users u
       JOIN organization_members om ON om.user_id = u.id
       JOIN organizations o ON o.id = om.organization_id
       WHERE u.id = $1 AND u.is_active = TRUE
       ORDER BY om.is_primary DESC LIMIT 1`,
      [userId],
    );
    if (!membership) throw new UnauthorizedException('Demo profile not found');
    if (membership.is_suspended) throw new ForbiddenException('Organization is suspended');
    if (membership.org_type !== portal) {
      throw new ForbiddenException(
        `Profile belongs to ${membership.org_type} workflow, not ${portal}`,
      );
    }

    const tokens = await this.issueTokens(membership.user_id, membership.organization_id);
    const profile = await this.getMe(membership.user_id, membership.organization_id);
    return { ...tokens, user: profile };
  }

  async getMe(userId: string, orgId: string) {
    return queryOne(
      `SELECT u.id AS "userId", u.full_name AS "fullName", u.email, u.phone,
              u.phone_verified AS "phoneVerified", u.email_verified AS "emailVerified",
              o.id AS "organizationId", o.name AS "organizationName", o.org_type AS "orgType",
              o.city, o.verification_status AS "verificationStatus",
              o.referral_code AS "referralCode",
              r.key AS "roleKey",
              COALESCE(
                (SELECT json_agg(json_build_object('badge', ob.badge, 'explanation', ob.explanation))
                 FROM organization_badges ob WHERE ob.organization_id = o.id AND ob.revoked_at IS NULL),
                '[]'::json
              ) AS badges
       FROM users u
       JOIN organization_members om ON om.user_id = u.id
       JOIN organizations o ON o.id = om.organization_id
       JOIN roles r ON r.id = om.role_id
       WHERE u.id = $1 AND o.id = $2`,
      [userId, orgId],
    );
  }
}
