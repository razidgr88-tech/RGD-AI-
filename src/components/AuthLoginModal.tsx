import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldAlert, UserPlus, X } from 'lucide-react';
import { RgdLogo } from './RgdLogo';

export interface AuthSuccessPayload {
  role: 'admin' | 'user';
  email: string;
  name: string;
  company?: string;
  isNewUser?: boolean;
  token: string;
}

interface AuthLoginModalProps {
  isOpen: boolean;
  isAdminPortal?: boolean;
  allowPublicSignups?: boolean;
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
  onAuthenticated: (session: AuthSuccessPayload) => void | Promise<void>;
}

type AuthMode = 'signin' | 'signup';

async function postAuthRequest(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<{
  ok: boolean;
  status: number;
  data: Partial<AuthSuccessPayload> & { error?: string; code?: string };
}> {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text();
      let parsed: Partial<AuthSuccessPayload> & { error?: string; code?: string } = {};
      if (rawText) {
        try {
          parsed = JSON.parse(rawText) as Partial<AuthSuccessPayload> & {
            error?: string;
            code?: string;
          };
        } catch {
          parsed = {
            error:
              res.status >= 500
                ? `Authentication service temporarily unavailable (HTTP ${res.status}). Please try again.`
                : `Unexpected response from authentication service (HTTP ${res.status}).`,
          };
        }
      }

      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt + 1 < maxAttempts) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        continue;
      }

      return { ok: res.ok, status: res.status, data: parsed };
    } catch (err) {
      lastError = err;
      if (attempt + 1 < maxAttempts) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        continue;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Network error');
}

export function AuthLoginModal({
  isOpen,
  isAdminPortal = false,
  allowPublicSignups = true,
  initialMode = 'signin',
  onClose,
  onAuthenticated,
}: AuthLoginModalProps) {
  const [mode, setMode] = useState<AuthMode>(isAdminPortal ? 'signin' : initialMode);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAdminPortal) {
      setMode('signin');
    } else if (isOpen) {
      setMode(initialMode);
    }
    setError('');
    setErrorCode(null);
    setShowPassword(false);
  }, [isOpen, isAdminPortal, initialMode]);

  if (!isOpen) return null;

  const canShowSignup = !isAdminPortal && allowPublicSignups;
  const effectiveMode: AuthMode = canShowSignup ? mode : 'signin';

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setErrorCode(null);
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanEmail = email.trim();
    const cleanPassword = password.trim();

    if (effectiveMode === 'signup') {
      if (name.trim().length < 2) {
        setError('Enter your full name (at least 2 characters).');
        return;
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError('Enter a valid email address.');
        return;
      }
      if (cleanPassword.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (cleanPassword !== confirmPassword.trim()) {
        setError('Passwords do not match.');
        return;
      }
    } else {
      if (!cleanEmail || !cleanPassword) {
        setError('Enter both your email address and password.');
        return;
      }
    }

    setSubmitting(true);
    setError('');
    setErrorCode(null);

    try {
      const endpoint = effectiveMode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const payload =
        effectiveMode === 'signup'
          ? {
              name: name.trim(),
              company: company.trim(),
              email: cleanEmail,
              password: cleanPassword,
            }
          : {
              email: cleanEmail,
              password: cleanPassword,
              portal: isAdminPortal ? 'admin' : 'public',
            };

      const { ok, data } = await postAuthRequest(endpoint, payload);

      if (!ok || !data.token || !data.role || !data.email) {
        setError(data.error || 'Authentication failed. Check your credentials.');
        setErrorCode(data.code || null);
        return;
      }

      setName('');
      setCompany('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setErrorCode(null);
      await onAuthenticated({
        role: data.role,
        email: data.email,
        name: data.name || 'Workspace Member',
        company: data.company,
        isNewUser: Boolean(data.isNewUser),
        token: data.token,
      });
    } catch {
      setError('Unable to reach authentication service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-login-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/40 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
    >
      <div className="my-auto w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-indigo-950/[0.1] bg-white/95 backdrop-blur-xl p-5 sm:p-6 shadow-[0_28px_70px_-18px_rgba(37,99,235,0.28)] text-[#0B1021]">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <RgdLogo compact variant="light" />
            <div>
              <h2 id="auth-login-title" className="font-display text-lg font-bold text-[#0B1021]">
                {isAdminPortal
                  ? 'Admin Console Sign In'
                  : effectiveMode === 'signup'
                    ? 'Create your RGD AI account'
                    : 'Sign in to RGD AI'}
              </h2>
              <p className="text-xs text-slate-500">
                {isAdminPortal
                  ? 'Restricted access — enter your administrator credentials'
                  : effectiveMode === 'signup'
                    ? 'Start with free neural credits in your workspace'
                    : 'Enter your account email and password to continue'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0B1021] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Public Mode Switcher: Never rendered on Admin Portal */}
        {canShowSignup && (
          <div
            role="tablist"
            aria-label="Account authentication mode"
            className="mt-4 grid grid-cols-2 rounded-xl border border-indigo-950/[0.08] bg-[#F4F7FF] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === 'signin'}
              onClick={() => switchMode('signin')}
              className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                effectiveMode === 'signin'
                  ? 'bg-white text-[#0B1021] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B1021]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                effectiveMode === 'signup'
                  ? 'bg-white text-[#0B1021] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B1021]'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {effectiveMode === 'signup' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="auth-company" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Workspace (Optional)
                </label>
                <input
                  id="auth-company"
                  type="text"
                  autoComplete="organization"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Acme Labs"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) {
                  setError('');
                  setErrorCode(null);
                }
              }}
              placeholder="name@company.com"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={effectiveMode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder={effectiveMode === 'signup' ? 'Minimum 6 characters' : 'Enter password'}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-3.5 pr-10 py-2.5 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-[#0B1021] transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {effectiveMode === 'signup' && (
            <div>
              <label htmlFor="auth-confirm-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Confirm Password
              </label>
              <input
                id="auth-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 font-medium space-y-2"
            >
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              {errorCode === 'ACCOUNT_NOT_FOUND' && canShowSignup && (
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2557F4] hover:underline cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Create a new account with this email →
                </button>
              )}
              {errorCode === 'ACCOUNT_EXISTS' && (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2557F4] hover:underline cursor-pointer"
                >
                  Switch to Sign In →
                </button>
              )}
            </div>
          )}

          <div className="pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-md shadow-blue-600/20 disabled:opacity-60"
            >
              {isAdminPortal && <Lock className="w-3.5 h-3.5" />}
              {submitting
                ? effectiveMode === 'signup'
                  ? 'Creating Account...'
                  : 'Verifying...'
                : isAdminPortal
                  ? 'Sign In to Admin Console'
                  : effectiveMode === 'signup'
                    ? 'Create Free Account'
                    : 'Sign In'}
            </button>
          </div>
        </form>

        {canShowSignup && (
          <p className="mt-4 text-center text-xs text-slate-500">
            {effectiveMode === 'signin' ? (
              <>
                New to RGD AI?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-[#2557F4] hover:underline cursor-pointer"
                >
                  Create a new account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-semibold text-[#2557F4] hover:underline cursor-pointer"
                >
                  Sign in instead
                </button>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
