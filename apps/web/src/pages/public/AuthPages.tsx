import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Flame, KeyRound, Leaf, Lock, Mail, Phone, Shield } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandMark } from '../../components/BrandMark';
import { SelectField } from '../../components/SelectField';
import { apiFetch } from '../../lib/api';
import { useAuth, type AuthUser } from '../../lib/auth';

interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

interface DemoProfile {
  userId: string;
  fullName: string;
  organizationName: string;
  orgType: 'SUPPLIER' | 'PLANT' | 'PLATFORM';
  city: string;
  verificationStatus: string;
  roleKey: string;
}

type WorkflowPortal = 'SUPPLIER' | 'PLANT' | 'PLATFORM';

const PORTAL_PATH: Record<WorkflowPortal, string> = {
  SUPPLIER: '/supplier',
  PLANT: '/plant',
  PLATFORM: '/admin',
};

const ROLE_SHORT_LABEL: Record<WorkflowPortal, string> = {
  SUPPLIER: 'Waste Provider',
  PLANT: 'Consumer',
  PLATFORM: 'Admin / Ops',
};

function MinimalAuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative min-h-screen bg-[#f7f4ee] bg-cover bg-center text-[#1f1b16] flex flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10"
      style={{ backgroundImage: `url('${import.meta.env.BASE_URL}login-dreamy-bg.jpg')` }}
    >
      <div className="pointer-events-none fixed inset-0 bg-[#f7f4ee]/55 backdrop-blur-[2px]" />
      <div className="relative z-10 mb-6 flex flex-col items-center text-center">
        <Link to="/" className="inline-flex">
          <BrandMark size="lg" />
        </Link>
        <span className="mt-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[#5e554a]">
          Organic Waste-to-Energy Portal
        </span>
      </div>
      <div className="relative z-10 w-full flex justify-center">{children}</div>
    </div>
  );
}

export function LoginPage({ portal }: { portal?: WorkflowPortal }) {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [useOtp, setUseOtp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('+91');
  const [otpSent, setOtpSent] = useState(false);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const title =
    portal === 'SUPPLIER'
      ? 'Waste Provider sign in'
      : portal === 'PLANT'
        ? 'Consumer sign in'
        : portal === 'PLATFORM'
          ? 'Operations sign in'
          : 'Sign in';

  const { data: demoProfiles = [] } = useQuery({
    queryKey: ['demo-profiles', portal ?? 'ALL'],
    queryFn: () =>
      apiFetch<DemoProfile[]>(
        portal ? `/auth/demo-profiles?portal=${portal}` : '/auth/demo-profiles',
        { skipAuth: true },
      ),
    enabled: import.meta.env.DEV,
    retry: false,
  });

  const routeUser = (user: AuthUser) => {
    const dest =
      user.orgType === 'PLANT' ? '/plant' : user.orgType === 'PLATFORM' ? '/admin' : '/supplier';
    navigate(dest);
  };

  const enterDemoProfile = async (profile: DemoProfile) => {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/demo-login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ userId: profile.userId, portal: profile.orgType }),
      });
      setSession(res.accessToken, res.refreshToken, res.user);
      navigate(PORTAL_PATH[profile.orgType]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submitEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email, password, ...(portal ? { portal } : {}) }),
      });
      setSession(res.accessToken, res.refreshToken, res.user);
      routeUser(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const requestOtp = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ devCode?: string }>('/auth/otp/request', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ phone, purpose: 'LOGIN' }),
      });
      setOtpSent(true);
      if (res.devCode) setDevCodeHint(res.devCode);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verifyOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/otp/verify', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ phone, code, ...(portal ? { portal } : {}) }),
      });
      setSession(res.accessToken, res.refreshToken, res.user);
      routeUser(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const groupedOrder: WorkflowPortal[] = portal ? [portal] : ['SUPPLIER', 'PLANT'];

  return (
    <MinimalAuthShell>
      <div className="w-full max-w-[480px] rounded-2xl border border-black/[0.08] bg-[#fdfbf7]/92 p-5 shadow-[0_4px_24px_rgba(31,27,22,0.08),0_12px_36px_-8px_rgba(47,93,58,0.12)] backdrop-blur-md sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-serif-display text-[28px] leading-tight text-[#1f1b16]">{title}</h1>
            <p className="mt-1 text-[13px] text-[#5e554a]">
              Enter your workspace or choose a demo profile below
            </p>
          </div>
          {portal !== 'PLATFORM' && (
            <div className="inline-flex shrink-0 rounded-lg border border-black/[0.08] bg-[#f7f4ee] p-0.5">
              <button
                type="button"
                onClick={() => setUseOtp(false)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium transition-ui ${
                  !useOtp ? 'bg-white text-[#1f1b16] shadow-xs' : 'text-[#7b7266] hover:text-[#1f1b16]'
                }`}
              >
                <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
                Email
              </button>
              <button
                type="button"
                onClick={() => setUseOtp(true)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium transition-ui ${
                  useOtp ? 'bg-white text-[#1f1b16] shadow-xs' : 'text-[#7b7266] hover:text-[#1f1b16]'
                }`}
              >
                <Phone className="h-3.5 w-3.5" strokeWidth={1.5} />
                OTP
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
            {error}
          </div>
        )}

        {demoProfiles.length > 0 && (
          <div className="mt-5">
            <div className="text-[12px] font-medium text-[#5e554a]">Quick demo access</div>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {groupedOrder.flatMap((group) =>
                demoProfiles
                  .filter((p) => p.orgType === group)
                  .map((p) => {
                    const RoleIcon =
                      group === 'SUPPLIER' ? Leaf : group === 'PLANT' ? Flame : Shield;
                    const roleHint =
                      group === 'SUPPLIER'
                        ? 'Post & supply waste'
                        : group === 'PLANT'
                          ? 'Buy & track energy'
                          : 'Platform operations';
                    return (
                      <button
                        key={p.userId}
                        type="button"
                        disabled={busy}
                        onClick={() => enterDemoProfile(p)}
                        title={`${p.organizationName} (${p.city})`}
                        className="group flex items-center justify-between rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-left transition-ui hover:border-[#2f5d3a] hover:bg-[#edf4ef]/60 disabled:opacity-60"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#edf4ef] text-[#2f5d3a]">
                            <RoleIcon className="h-4 w-4" strokeWidth={1.5} />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium text-[#1f1b16]">
                              {ROLE_SHORT_LABEL[group]}
                            </div>
                            <div className="truncate text-[11px] text-[#7b7266]">{roleHint}</div>
                          </div>
                        </div>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-[#7b7266] group-hover:text-[#2f5d3a]"
                          strokeWidth={1.5}
                        />
                      </button>
                    );
                  }),
              )}
            </div>
            <div className="my-5 flex items-center gap-3 text-[12px] text-[#7b7266]">
              <div className="h-px flex-1 bg-black/10" />
              <span>or sign in with credentials</span>
              <div className="h-px flex-1 bg-black/10" />
            </div>
          </div>
        )}

        {!useOtp ? (
          <form onSubmit={submitEmailLogin} className="mt-4 space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-[#1f1b16]">Email</label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b7266]"
                  strokeWidth={1.5}
                />
                <input
                  type="email"
                  required
                  placeholder="you@company.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-lg border border-black/12 bg-white pl-9 pr-3 text-[14px] text-[#1f1b16] placeholder:text-[#a3a3a3] focus:border-[#2f5d3a] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-[13px] font-medium text-[#1f1b16]">Password</label>
                <Link to="/forgot-password" className="text-[12px] text-[#2f5d3a] hover:underline">
                  Forgot password
                </Link>
              </div>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b7266]"
                  strokeWidth={1.5}
                />
                <input
                  type="password"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-lg border border-black/12 bg-white pl-9 pr-3 text-[14px] text-[#1f1b16] placeholder:text-[#a3a3a3] focus:border-[#2f5d3a] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white transition-ui hover:bg-[#254b2e] disabled:opacity-60"
            >
              <span>{busy ? 'Signing in...' : 'Sign in'}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtpLogin} className="mt-4 space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-[#1f1b16]">Phone number</label>
              <div className="mt-1.5 flex gap-2">
                <div className="relative flex-1">
                  <Phone
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b7266]"
                    strokeWidth={1.5}
                  />
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-10 w-full rounded-lg border border-black/12 bg-white pl-9 pr-3 font-mono-tabular text-[14px] text-[#1f1b16] focus:border-[#2f5d3a] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={requestOtp}
                  disabled={busy}
                  className="h-10 shrink-0 rounded-lg border border-black/12 bg-white px-3.5 text-[13px] font-medium text-[#1f1b16] transition-ui hover:bg-[#f7f4ee]"
                >
                  Send OTP
                </button>
              </div>
            </div>
            {otpSent && (
              <>
                {devCodeHint && (
                  <div className="rounded-lg border border-[#2f5d3a]/25 bg-[#edf4ef] p-2.5 font-mono-tabular text-[12px] text-[#1e4027]">
                    OTP: {devCodeHint}
                  </div>
                )}
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b7266]"
                    strokeWidth={1.5}
                  />
                  <input
                    required
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="h-10 w-full rounded-lg border border-black/12 bg-white pl-9 pr-3 font-mono-tabular text-[14px] text-[#1f1b16] focus:border-[#2f5d3a] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white transition-ui hover:bg-[#254b2e]"
                >
                  <span>Verify &amp; sign in</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </>
            )}
          </form>
        )}

        {portal !== 'PLATFORM' && (
          <div className="mt-5 border-t border-black/[0.08] pt-4 text-center text-[13px] text-[#5e554a]">
            New to WasteInEnergyOut?{' '}
            <Link
              to={portal === 'PLANT' ? '/register/plant' : '/register'}
              className="font-medium text-[#2f5d3a] hover:underline"
            >
              Create account
            </Link>
          </div>
        )}
      </div>
    </MinimalAuthShell>
  );
}

export function RegisterPage({ orgType }: { orgType: 'SUPPLIER' | 'PLANT' }) {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [authMethod, setAuthMethod] = useState<'email' | 'otp'>('email');
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [businessType, setBusinessType] = useState('RESTAURANT');
  const [city, setCity] = useState('Bangalore');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(params.get('ref') ?? '');
  const [otpSent, setOtpSent] = useState(false);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleRegisterEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          fullName,
          email,
          phone: phone.length > 4 ? phone : undefined,
          password,
          orgType,
          organizationName,
          businessType: orgType === 'SUPPLIER' ? businessType : undefined,
          city,
          referralCode: referralCode || undefined,
        }),
      });
      setSession(res.accessToken, res.refreshToken, res.user);
      navigate(orgType === 'PLANT' ? '/plant' : '/supplier');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const requestOtp = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ devCode?: string }>('/auth/otp/request', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ phone, purpose: 'REGISTER' }),
      });
      setOtpSent(true);
      if (res.devCode) setDevCodeHint(res.devCode);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/otp/verify', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          phone,
          code: otpCode,
          portal: orgType,
          fullName,
          orgType,
          organizationName,
          businessType: orgType === 'SUPPLIER' ? businessType : undefined,
          city,
          referralCode: referralCode || undefined,
        }),
      });
      setSession(res.accessToken, res.refreshToken, res.user);
      navigate(orgType === 'PLANT' ? '/plant' : '/supplier');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <MinimalAuthShell>
      <div className="w-full max-w-md rounded-2xl border border-black/10 bg-[#fdfbf7] p-6 sm:p-7">
        <h1 className="text-[22px] font-medium text-[#1f1b16]">
          {orgType === 'PLANT' ? 'Register Consumer (Biogas Plant)' : 'Register Waste Provider'}
        </h1>

        <div className="mt-4 grid grid-cols-2 rounded-lg border border-black/10 bg-[#efe9df] p-1 text-[13px]">
          <button
            type="button"
            onClick={() => setAuthMethod('email')}
            className={`h-8 rounded-md font-medium transition-ui ${
              authMethod === 'email' ? 'bg-white text-[#1f1b16]' : 'text-[#5e554a]'
            }`}
          >
            Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => setAuthMethod('otp')}
            className={`h-8 rounded-md font-medium transition-ui ${
              authMethod === 'otp' ? 'bg-white text-[#1f1b16]' : 'text-[#5e554a]'
            }`}
          >
            Phone OTP
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
            {error}
          </div>
        )}

        <form
          onSubmit={authMethod === 'email' ? handleRegisterEmail : handleVerifyOtp}
          className="mt-4 space-y-3.5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[13px] font-medium text-[#1f1b16]">Full name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#1f1b16]">
                {orgType === 'PLANT' ? 'Plant name' : 'Business name'}
              </label>
              <input
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
              />
            </div>
          </div>

          {orgType === 'SUPPLIER' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Business type"
                value={businessType}
                onChange={setBusinessType}
                options={[
                  { value: 'RESTAURANT', label: 'Restaurant' },
                  { value: 'HOTEL', label: 'Hotel' },
                  { value: 'COMMERCIAL_KITCHEN', label: 'Commercial kitchen' },
                  { value: 'FRUIT_VEG_MARKET', label: 'Fruit & vegetable market' },
                  { value: 'FOOD_PROCESSING', label: 'Food processing unit' },
                  { value: 'GROCERY_DISTRIBUTION', label: 'Grocery distribution' },
                  { value: 'AGRICULTURAL', label: 'Agricultural business' },
                  { value: 'DAIRY', label: 'Dairy business' },
                  { value: 'HOUSING_INSTITUTIONAL', label: 'Housing / institutional' },
                ]}
              />
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">City</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                />
              </div>
            </div>
          )}

          {authMethod === 'email' ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Phone (optional)</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="flex gap-2">
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 flex-1 rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                />
                <button
                  type="button"
                  onClick={requestOtp}
                  disabled={busy}
                  className="h-10 rounded-lg border border-black/12 bg-white px-3 text-[13px] font-medium text-[#1f1b16]"
                >
                  Send OTP
                </button>
              </div>
              {otpSent && (
                <div>
                  {devCodeHint && (
                    <div className="mb-2 rounded-lg border border-[#2f5d3a]/25 bg-[#edf4ef] p-2 font-mono-tabular text-[12px] text-[#1e4027]">
                      OTP: {devCodeHint}
                    </div>
                  )}
                  <input
                    required
                    maxLength={6}
                    placeholder="6-digit OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                  />
                </div>
              )}
            </>
          )}

          {orgType === 'SUPPLIER' && (
            <div>
              <label className="block text-[13px] font-medium text-[#1f1b16]">Referral code (optional)</label>
              <input
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy || (authMethod === 'otp' && !otpSent)}
            className="h-10 w-full rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white transition-ui hover:bg-[#254b2e] disabled:opacity-60"
          >
            {busy ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <div className="mt-4 text-center text-[12px] text-[#5e554a]">
          Already registered?{' '}
          <Link
            to={orgType === 'PLANT' ? '/plant/login' : '/login'}
            className="font-medium text-[#2f5d3a] hover:underline"
          >
            Sign in
          </Link>
        </div>
      </div>
    </MinimalAuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'confirm' | 'done'>('request');
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ devResetToken?: string }>('/auth/password-reset/request', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email }),
      });
      if (res.devResetToken) setDevToken(res.devResetToken);
      setStep('confirm');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/auth/password-reset/confirm', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ token, newPassword }),
      });
      setStep('done');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <MinimalAuthShell>
      <div className="w-full max-w-sm rounded-2xl border border-black/10 bg-[#fdfbf7] p-6 sm:p-7">
        <h1 className="text-[22px] font-medium text-[#1f1b16]">Reset password</h1>
        {error && (
          <div className="mt-4 rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
            {error}
          </div>
        )}

        {step === 'request' && (
          <form onSubmit={sendRequest} className="mt-4 space-y-3.5">
            <input
              type="email"
              required
              placeholder="Account email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
            />
            <button
              type="submit"
              className="h-10 w-full rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white"
            >
              Send reset link
            </button>
          </form>
        )}

        {step === 'confirm' && (
          <form onSubmit={confirmReset} className="mt-4 space-y-3.5">
            {devToken && (
              <div className="rounded-lg border border-[#2f5d3a]/25 bg-[#edf4ef] p-2 font-mono-tabular text-[12px] text-[#1e4027] break-all">
                Token: {devToken}
              </div>
            )}
            <input
              required
              placeholder="Reset token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
            />
            <button
              type="submit"
              className="h-10 w-full rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white"
            >
              Update password
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-4 space-y-3.5">
            <p className="text-[14px] text-[#15803d]">Password updated.</p>
            <Link
              to="/login"
              className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white"
            >
              Return to sign in
            </Link>
          </div>
        )}
      </div>
    </MinimalAuthShell>
  );
}
