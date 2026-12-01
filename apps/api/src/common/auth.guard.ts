import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { queryMany, queryOne } from '../db/pool.js';

export interface AuthUserContext {
  userId: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  organizationId: string;
  organizationName: string;
  orgType: 'SUPPLIER' | 'PLANT' | 'LOGISTICS' | 'PLATFORM';
  verificationStatus: string;
  isSuspended: boolean;
  roleKey: string;
  permissions: string[];
}

export const PERMISSIONS_METADATA_KEY = 'required_permissions';
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_METADATA_KEY, permissions);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUserContext => {
    const req = ctx.switchToHttp().getRequest<Request & { authUser?: AuthUserContext }>();
    if (!req.authUser) {
      throw new UnauthorizedException('Authentication required');
    }
    return req.authUser;
  },
);

export function getAccessSecret(): string {
  return process.env.JWT_ACCESS_SECRET ?? 'biosetu-dev-access-secret-change-me';
}

export function getRefreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET ?? 'biosetu-dev-refresh-secret-change-me';
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request & { authUser?: AuthUserContext }>();
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token');
    }
    const token = authHeader.slice('Bearer '.length).trim();

    let payload: { sub: string; orgId: string };
    try {
      payload = jwt.verify(token, getAccessSecret()) as { sub: string; orgId: string };
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const row = await queryOne<{
      user_id: string;
      email: string | null;
      phone: string | null;
      full_name: string;
      is_active: boolean;
      organization_id: string;
      organization_name: string;
      org_type: 'SUPPLIER' | 'PLANT' | 'LOGISTICS' | 'PLATFORM';
      verification_status: string;
      is_suspended: boolean;
      role_key: string;
      role_id: string;
    }>(
      `SELECT u.id AS user_id, u.email, u.phone, u.full_name, u.is_active,
              o.id AS organization_id, o.name AS organization_name, o.org_type,
              o.verification_status, o.is_suspended,
              r.key AS role_key, r.id AS role_id
       FROM users u
       JOIN organization_members om ON om.user_id = u.id
       JOIN organizations o ON o.id = om.organization_id
       JOIN roles r ON r.id = om.role_id
       WHERE u.id = $1 AND o.id = $2`,
      [payload.sub, payload.orgId],
    );

    if (!row || !row.is_active) {
      throw new UnauthorizedException('Account inactive or membership not found');
    }

    if (row.is_suspended) {
      throw new ForbiddenException('Organization account is currently suspended. Contact support.');
    }

    const permRows = await queryMany<{ key: string }>(
      `SELECT p.key
       FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.role_id = $1`,
      [row.role_id],
    );

    const authUser: AuthUserContext = {
      userId: row.user_id,
      email: row.email,
      phone: row.phone,
      fullName: row.full_name,
      organizationId: row.organization_id,
      organizationName: row.organization_name,
      orgType: row.org_type,
      verificationStatus: row.verification_status,
      isSuspended: row.is_suspended,
      roleKey: row.role_key,
      permissions: permRows.map((p) => p.key),
    };

    req.authUser = authUser;

    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_METADATA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (required && required.length > 0) {
      const hasAll = required.every((perm) => authUser.permissions.includes(perm));
      if (!hasAll) {
        throw new ForbiddenException(`Missing required permission: ${required.join(', ')}`);
      }
    }

    return true;
  }
}
