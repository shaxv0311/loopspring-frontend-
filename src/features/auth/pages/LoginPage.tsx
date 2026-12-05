import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getRoleHomeRoute } from '../../../config/navigation';
import { ApiError, apiRequest } from '../../../lib/api-client';
import { isValidEmail } from '../../../lib/validation';
import { getClientDeviceLabel } from '../../../lib/platform/env';
import { checkBackendHealth } from '../../../lib/platform/network';
import { useAuthStore } from '../../../stores/auth.store';
import { useUiStore } from '../../../stores/ui.store';
import type { AuthResponse } from '../../../types/auth';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { InputField } from '../../../components/ui/Input';
import { LoopSpringLogo } from '../../../components/ui/LoopSpringLogo';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { accessToken, user, setSession } = useAuthStore();
  const { isOnline, isApiConnected, toggleTheme } = useUiStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [authBanner, setAuthBanner] = useState<'invalid' | 'expired' | 'unavailable' | null>(
    searchParams.get('reason') === 'expired' ? 'expired' : null
  );
  const [errorDetail, setErrorDetail] = useState('');

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState('');

  useEffect(() => {
    if (accessToken && user) {
      navigate(user.mustChangePassword ? '/force-change-password' : getRoleHomeRoute(user.role), {
        replace: true,
      });
    }
  }, [accessToken, user, navigate]);

  useEffect(() => {
    if (!isApiConnected) {
      setAuthBanner('unavailable');
    } else if (authBanner === 'unavailable') {
      setAuthBanner(null);
    }
  }, [isApiConnected, authBanner]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setPasswordError('');
    setAuthBanner(null);
    setErrorDetail('');

    let invalid = false;
    if (!email.trim()) {
      setEmailError('Work email is required');
      invalid = true;
    } else if (!isValidEmail(email)) {
      setEmailError('Please enter a valid work email address');
      invalid = true;
    }
    if (!password) {
      setPasswordError('Password is required');
      invalid = true;
    }
    if (invalid) return;

    setLoading(true);
    try {
      const res = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          email: email.trim(),
          password,
          rememberMe,
          deviceInfo: getClientDeviceLabel(),
        }),
      });
      setSession(res);
      if (res.user.themePref === 'dark' || res.user.themePref === 'light') {
        useUiStore.getState().setTheme(res.user.themePref);
      }
      navigate(
        res.user.mustChangePassword ? '/force-change-password' : getRoleHomeRoute(res.user.role),
        { replace: true }
      );
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors?.email) setEmailError(err.fieldErrors.email);
        if (err.fieldErrors?.password) setPasswordError(err.fieldErrors.password);
        if (err.status === 0) {
          setAuthBanner('unavailable');
        } else {
          setAuthBanner('invalid');
          setErrorDetail(err.message);
        }
      } else {
        setAuthBanner('unavailable');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetLoading(true);
    setResetMessage('');
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      setResetMessage(res.message);
    } catch (err) {
      setResetMessage(err instanceof Error ? err.message : 'Failed to submit reset request');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-light-surface dark:bg-dark-surface">
      {/* Left Brand Panel */}
      <aside className="hidden lg:flex lg:col-span-5 bg-light-sidebar dark:bg-dark-sidebar text-light-on-sidebar p-2xl flex-col justify-between">
        <div className="flex items-center gap-md">
          <div className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary flex items-center justify-center shrink-0">
            <LoopSpringLogo className="w-6 h-6" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-headline-sm text-light-on-sidebar">
              LoopSpring IMS
            </span>
            <span className="font-body text-body-sm text-light-sidebar-muted">
              Technologies &amp; Consultancy PVT LTD
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-xl max-w-md">
          <div className="flex flex-col gap-md">
            <h1 className="font-display text-display-lg text-light-on-sidebar">
              One platform for HR, Sales, and Projects.
            </h1>
            <p className="font-body text-body-lg text-light-sidebar-muted">
              Unified internal operations for LoopSpring employees, sales executives, project teams,
              and administrators across desktop and mobile.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-md pt-lg border-t border-dark-border">
            <div className="flex items-center gap-md">
              <div className="w-8 h-8 rounded bg-office-accent/20 text-office-light flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">badge</span>
              </div>
              <span className="font-body text-body-md text-light-on-sidebar">
                Office Management — Attendance, Leave &amp; Salary
              </span>
            </div>
            <div className="flex items-center gap-md">
              <div className="w-8 h-8 rounded bg-sales-accent/20 text-sales-light flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">storefront</span>
              </div>
              <span className="font-body text-body-md text-light-on-sidebar">
                Sales Management — Shop Profiles, Assignments &amp; Quotations
              </span>
            </div>
            <div className="flex items-center gap-md">
              <div className="w-8 h-8 rounded bg-project-accent/20 text-project-light flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]">account_tree</span>
              </div>
              <span className="font-body text-body-md text-light-on-sidebar">
                Project Management — Fixed Sections &amp; Progress Tracking
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-light-sidebar-muted">
          <span className="font-body text-body-sm">Internal Enterprise Portal</span>
          <span className="font-mono text-mono-sm">Tauri + Web</span>
        </div>
      </aside>

      {/* Right Auth Panel */}
      <main className="lg:col-span-7 flex flex-col justify-between p-lg sm:p-2xl">
        <header className="flex items-center justify-between gap-md">
          <div className="flex lg:hidden items-center gap-sm">
            <div className="w-8 h-8 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary flex items-center justify-center">
              <LoopSpringLogo className="w-5 h-5" />
            </div>
            <span className="font-headline text-headline-sm">LoopSpring IMS</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light or dark theme"
            className="ml-auto inline-flex items-center justify-center w-9 h-9 rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-card hover:bg-light-elevated text-light-on-surface-secondary"
          >
            <span className="material-symbols-outlined text-[20px]">contrast</span>
          </button>
        </header>

        <section className="w-full max-w-md mx-auto my-auto py-xl">
          <div className="bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg p-xl sm:p-2xl shadow-sm flex flex-col gap-xl">
            <div className="flex flex-col gap-xs">
              <h2 className="font-headline text-headline-lg">Welcome back</h2>
              <p className="font-body text-body-md text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
                Sign in with your LoopSpring employee account. Accounts are provisioned by Admin.
              </p>
            </div>

            {authBanner === 'invalid' && (
              <div
                role="alert"
                className="rounded border border-danger/30 bg-danger-light px-md py-md flex items-start gap-sm"
              >
                <span className="material-symbols-outlined text-[18px] text-danger-text shrink-0 mt-0.5">
                  error
                </span>
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-danger-text">
                    {errorDetail || 'Invalid email or password'}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface">
                    Verify your credentials or request a password reset from Admin.
                  </span>
                </div>
              </div>
            )}

            {authBanner === 'expired' && (
              <div
                role="alert"
                className="rounded border border-warning/30 bg-warning-light px-md py-md flex items-start gap-sm"
              >
                <span className="material-symbols-outlined text-[18px] text-warning-text shrink-0 mt-0.5">
                  schedule
                </span>
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-warning-text">
                    Session expired
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface">
                    Your session timed out for security. Sign in again to continue.
                  </span>
                </div>
              </div>
            )}

            {authBanner === 'unavailable' && (
              <div
                role="alert"
                className="rounded border border-danger/30 bg-danger-light px-md py-md flex items-start justify-between gap-sm"
              >
                <div className="flex items-start gap-sm">
                  <span className="material-symbols-outlined text-[18px] text-danger-text shrink-0 mt-0.5">
                    cloud_off
                  </span>
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label-md text-danger-text">
                      Backend server unavailable
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface">
                      The LoopSpring API server is currently unreachable.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void checkBackendHealth()}
                  className="font-label text-label-md text-danger-text underline shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            <form className="flex flex-col gap-lg" onSubmit={(e) => void handleSubmit(e)}>
              <InputField
                label="Work Email"
                type="email"
                icon="mail"
                placeholder="name@loopspring.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={emailError}
                autoComplete="email"
              />

              <div className="flex flex-col gap-xs">
                <label className="font-label text-label-md">Password</label>
                <div className="relative flex items-center">
                  <span className="material-symbols-outlined text-[18px] text-light-on-surface-secondary absolute left-md pointer-events-none">
                    lock
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`w-full rounded border bg-light-card dark:bg-dark-elevated pl-2xl pr-2xl py-sm text-body-md focus:outline-none focus:ring-2 ${
                      passwordError
                        ? 'border-danger focus:ring-danger/20'
                        : 'border-light-border dark:border-dark-border focus:border-light-primary focus:ring-light-primary/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label="Show or hide password"
                    className="absolute right-md text-light-on-surface-secondary hover:text-light-on-surface"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                {passwordError && (
                  <span role="alert" className="font-body text-body-sm text-danger-text">
                    {passwordError}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-sm">
                <label className="inline-flex items-center gap-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-light-border dark:border-dark-border text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
                    Remember me
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetMessage('');
                    setForgotOpen(true);
                  }}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <Button type="submit" loading={loading} className="w-full py-md">
                {loading ? 'Signing in...' : 'Sign In to LoopSpring'}
              </Button>
            </form>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-sm text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
          <span className="font-body text-body-sm">
            © 2026 LoopSpring Technologies &amp; Consultancy PVT LTD
          </span>
          <div className="flex items-center gap-md">
            <span
              className={`inline-flex items-center gap-xs text-body-sm ${
                isOnline ? 'text-success-text' : 'text-danger-text'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${isOnline ? 'bg-success' : 'bg-danger'}`}
              />
              {isOnline ? 'Internet Online' : 'Internet Offline'}
            </span>
            <span
              className={`inline-flex items-center gap-xs text-body-sm ${
                isApiConnected ? 'text-success-text' : 'text-danger-text'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${isApiConnected ? 'bg-success' : 'bg-danger'}`}
              />
              {isApiConnected ? 'API Connected' : 'API Unreachable'}
            </span>
          </div>
        </footer>
      </main>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Password"
        maxWidth="max-w-md"
      >
        <form className="flex flex-col gap-lg" onSubmit={(e) => void handleForgotSubmit(e)}>
          <p className="font-body text-body-md text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
            Enter your LoopSpring work email. A password reset request will be routed to your
            System Administrator.
          </p>
          <InputField
            label="Work Email"
            type="email"
            placeholder="name@loopspring.in"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            required
          />
          {resetMessage && (
            <div className="p-md rounded bg-info-light text-info-text font-body text-body-sm">
              {resetMessage}
            </div>
          )}
          <div className="flex justify-end gap-sm">
            <Button variant="secondary" onClick={() => setForgotOpen(false)}>
              Close
            </Button>
            <Button type="submit" loading={resetLoading}>
              Send Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
