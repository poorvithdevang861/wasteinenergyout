import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PublicLayout } from '../../components/PublicLayout';
import { apiFetch } from '../../lib/api';
import { useAuth, type AuthUser } from '../../lib/auth';

interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export function LoginPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('+91');
  const [otpSent, setOtpSent] = useState(false);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const routeByOrg = (user: AuthUser) => {
    if (user.orgType === 'PLANT') navigate('/plant');
    else if (user.orgType === 'PLATFORM') navigate('/admin');
    else navigate('/supplier');
  };

  const submitEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email, password }),
      });
      setSession(res.accessToken, res.refreshToken, res.user);
      routeByOrg(res.user);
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
        body: JSON.stringify({ phone, code }),
      });
      setSession(res.accessToken, res.refreshToken, res.user);
      routeByOrg(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-black/10 bg-[#fdfbf7] p-6 sm:p-8">
          <h1 className="text-[24px] font-medium text-[#1f1b16]">Log in to BioSetu</h1>
          <p className="mt-1 text-[14px] text-[#5e554a]">
            Access your supplier, biogas plant, or operations workspace.
          </p>

          <div className="mt-5 grid grid-cols-2 rounded-lg border border-black/10 bg-[#efe9df] p-1 text-[13px]">
            <button
              type="button"
              onClick={() => setMode('email')}
              className={`h-8 rounded-md font-medium transition-ui ${
                mode === 'email' ? 'bg-white text-[#1f1b16]' : 'text-[#5e554a]'
              }`}
            >
              Email &amp; Password
            </button>
            <button
              type="button"
              onClick={() => setMode('otp')}
              className={`h-8 rounded-md font-medium transition-ui ${
                mode === 'otp' ? 'bg-white text-[#1f1b16]' : 'text-[#5e554a]'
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

          {mode === 'email' ? (
            <form onSubmit={submitEmailLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Password</label>
                  <Link to="/forgot-password" className="text-[12px] text-[#2f5d3a] hover:underline">
                    Forgot password
                  </Link>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 w-full rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white transition-ui hover:bg-[#254b2e] disabled:opacity-60"
              >
                {busy ? 'Signing in...' : 'Log in'}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOtpLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">Phone number</label>
                <div className="mt-1.5 flex gap-2">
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
                    className="h-10 rounded-lg border border-black/12 bg-white px-3 text-[13px] font-medium text-[#1f1b16] hover:bg-[#efe9df]"
                  >
                    Send OTP
                  </button>
                </div>
              </div>

              {otpSent && (
                <>
                  {devCodeHint && (
                    <div className="rounded-lg border border-[#2f5d3a]/25 bg-[#edf4ef] p-2.5 font-mono-tabular text-[12px] text-[#1e4027]">
                      Dev OTP code: {devCodeHint}
                    </div>
                  )}
                  <div>
                    <label className="block text-[13px] font-medium text-[#1f1b16]">6-digit OTP</label>
                    <input
                      required
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-10 w-full rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white hover:bg-[#254b2e]"
                  >
                    Verify &amp; log in
                  </button>
                </>
              )}
            </form>
          )}

          {import.meta.env.DEV && (
            <div className="mt-6 border-t border-black/10 pt-4">
              <div className="text-[12px] text-[#7b7266]">Development seed accounts (password: BioSetu@2026)</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  ['Supplier (Wakad)', 'hotel.wakad@biosetu.in'],
                  ['Plant (Chakan)', 'chakan.plant@biosetu.in'],
                  ['Platform Admin', 'admin@biosetu.in'],
                ].map(([label, em]) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      setMode('email');
                      setEmail(em);
                      setPassword('BioSetu@2026');
                    }}
                    className="rounded-md border border-black/10 bg-white px-2.5 py-1 text-[12px] text-[#5e554a] hover:text-[#1f1b16]"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 text-center text-[13px] text-[#5e554a]">
            New waste generator?{' '}
            <Link to="/register" className="font-medium text-[#2f5d3a] hover:underline">
              Register organization
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function RegisterPage({ defaultOrgType = 'SUPPLIER' }: { defaultOrgType?: 'SUPPLIER' | 'PLANT' }) {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [authMethod, setAuthMethod] = useState<'email' | 'otp'>('email');
  const [orgType, setOrgType] = useState<'SUPPLIER' | 'PLANT'>(defaultOrgType);
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [businessType, setBusinessType] = useState('RESTAURANT');
  const [city, setCity] = useState('Pune');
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
    <PublicLayout>
      <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-black/10 bg-[#fdfbf7] p-6 sm:p-8">
          <h1 className="text-[24px] font-medium text-[#1f1b16]">
            {orgType === 'PLANT' ? 'Register a biogas or CBG plant' : 'Register your waste-generating business'}
          </h1>
          <p className="mt-1 text-[14px] text-[#5e554a]">
            Start with essential details. Business verification and waste profiles follow inside your workspace.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setOrgType('SUPPLIER')}
              className={`h-10 rounded-lg border text-[13px] font-medium transition-ui ${
                orgType === 'SUPPLIER'
                  ? 'border-[#2f5d3a] bg-[#edf4ef] text-[#1e4027]'
                  : 'border-black/10 bg-white text-[#5e554a]'
              }`}
            >
              Waste Generator / Supplier
            </button>
            <button
              type="button"
              onClick={() => setOrgType('PLANT')}
              className={`h-10 rounded-lg border text-[13px] font-medium transition-ui ${
                orgType === 'PLANT'
                  ? 'border-[#2f5d3a] bg-[#edf4ef] text-[#1e4027]'
                  : 'border-black/10 bg-white text-[#5e554a]'
              }`}
            >
              Biogas / CBG Plant
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 rounded-lg border border-black/10 bg-[#efe9df] p-1 text-[13px]">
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
            className="mt-5 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">Your full name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">Organization name</label>
                <input
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                />
              </div>
            </div>

            {orgType === 'SUPPLIER' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Business type</label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                  >
                    <option value="RESTAURANT">Restaurant</option>
                    <option value="HOTEL">Hotel</option>
                    <option value="COMMERCIAL_KITCHEN">Commercial kitchen</option>
                    <option value="FRUIT_VEG_MARKET">Fruit &amp; vegetable market</option>
                    <option value="FOOD_PROCESSING">Food processing unit</option>
                    <option value="GROCERY_DISTRIBUTION">Grocery / food distribution</option>
                    <option value="AGRICULTURAL">Agricultural business</option>
                    <option value="DAIRY">Dairy business</option>
                    <option value="HOUSING_INSTITUTIONAL">Housing / institutional</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">City / Region</label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                  />
                </div>
              </div>
            )}

            {authMethod === 'email' ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[13px] font-medium text-[#1f1b16]">Work email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#1f1b16]">Phone (optional)</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Password (min 8 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Phone number</label>
                  <div className="mt-1.5 flex gap-2">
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
                </div>
                {otpSent && (
                  <div>
                    {devCodeHint && (
                      <div className="mb-2 rounded-lg border border-[#2f5d3a]/25 bg-[#edf4ef] p-2.5 font-mono-tabular text-[12px] text-[#1e4027]">
                        Dev OTP code: {devCodeHint}
                      </div>
                    )}
                    <label className="block text-[13px] font-medium text-[#1f1b16]">6-digit OTP</label>
                    <input
                      required
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-[13px] font-medium text-[#1f1b16]">Referral code (optional)</label>
              <input
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="e.g. SUP-WAKAD"
                className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
              />
            </div>

            <button
              type="submit"
              disabled={busy || (authMethod === 'otp' && !otpSent)}
              className="h-11 w-full rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white transition-ui hover:bg-[#254b2e] disabled:opacity-60"
            >
              {busy ? 'Creating account...' : 'Create account'}
            </button>
          </form>
        </div>
      </div>
    </PublicLayout>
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
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-black/10 bg-[#fdfbf7] p-6 sm:p-8">
          <h1 className="text-[22px] font-medium text-[#1f1b16]">Reset password</h1>
          {error && (
            <div className="mt-4 rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
              {error}
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={sendRequest} className="mt-4 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">Account email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                />
              </div>
              <button
                type="submit"
                className="h-10 w-full rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white"
              >
                Send reset instructions
              </button>
            </form>
          )}

          {step === 'confirm' && (
            <form onSubmit={confirmReset} className="mt-4 space-y-4">
              {devToken && (
                <div className="rounded-lg border border-[#2f5d3a]/25 bg-[#edf4ef] p-2.5 font-mono-tabular text-[12px] text-[#1e4027] break-all">
                  Dev reset token: {devToken}
                </div>
              )}
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">Reset token</label>
                <input
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">New password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                />
              </div>
              <button
                type="submit"
                className="h-10 w-full rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white"
              >
                Update password
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="mt-4 space-y-4">
              <p className="text-[14px] text-[#15803d]">Password updated successfully.</p>
              <Link
                to="/login"
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#2f5d3a] text-[14px] font-medium text-white"
              >
                Return to login
              </Link>
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
