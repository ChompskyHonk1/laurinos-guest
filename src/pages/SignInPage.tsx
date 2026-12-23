import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LoaderCircle, LogIn } from 'lucide-react';
import {
  AUTH_DISABLED_MESSAGE,
  GUEST_AUTH_ENABLED,
  authSignIn,
  getAuthConfigIssue,
} from '../lib/auth';
import { useToast } from '../context/ToastContext';
import { AuthCard, AuthError, AuthNotice, AuthPageFrame, PasswordField } from '../components/AuthUi';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignInPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const configIssue = getAuthConfigIssue();
  const authReady = GUEST_AUTH_ENABLED && !configIssue;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!GUEST_AUTH_ENABLED) {
      setError(AUTH_DISABLED_MESSAGE);
      return;
    }
    if (configIssue) {
      setError(configIssue);
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const profile = await authSignIn(email, password);
      setPassword('');
      showToast(`Welcome back, ${profile.firstName}`);
      navigate('/account', { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not sign you in.');
      setBusy(false);
    }
  }

  return (
    <AuthPageFrame title="Sign in">
      <AuthCard
        icon={<LogIn aria-hidden="true" className="size-5" strokeWidth={1.9} />}
        heading="Welcome back"
        description="Sign in with your email and password to see your orders, saved details, and birthday reward."
      >
        {!GUEST_AUTH_ENABLED && (
          <div className="mt-4">
            <AuthNotice tone="disabled">{AUTH_DISABLED_MESSAGE}</AuthNotice>
          </div>
        )}
        {configIssue && (
          <div className="mt-4">
            <AuthNotice tone="disabled">{configIssue}</AuthNotice>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <div>
            <label htmlFor="sign-in-email" className="field-label">
              Email address
            </label>
            <input
              id="sign-in-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'sign-in-error' : undefined}
              className="field-input"
            />
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="sign-in-password" className="field-label">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="mb-1.5 text-[12px] font-bold text-navy underline decoration-gold decoration-2 underline-offset-4 hover:text-navy/80"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordField
              id="sign-in-password"
              label=""
              value={password}
              onChange={(value) => {
                setPassword(value);
                if (error) setError(null);
              }}
              autoComplete="current-password"
              placeholder="Your password"
              error={Boolean(error)}
              describedBy={error ? 'sign-in-error' : undefined}
            />
          </div>

          <AuthError id="sign-in-error" message={error} />

          <button
            type="submit"
            disabled={busy || !authReady}
            className="btn-primary mt-5 min-h-13 w-full text-[15px]"
          >
            {busy ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
                Signing in…
              </>
            ) : !GUEST_AUTH_ENABLED ? (
              'Accounts coming soon'
            ) : (
              'Sign in'
            )}
          </button>

          <p className="mt-4 text-center text-[13px] text-navy/80">
            New to Laurino&apos;s?{' '}
            <Link
              to="/sign-up"
              className="font-bold text-navy underline decoration-gold decoration-2 underline-offset-4"
            >
              Create an account
            </Link>
          </p>
        </form>

        <div className="mt-5 border-t border-gold/30 pt-4">
          <Link to="/" className="btn-quiet w-full text-[13px]">
            Continue as guest
          </Link>
        </div>
      </AuthCard>
    </AuthPageFrame>
  );
}
