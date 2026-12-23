import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, LoaderCircle, MailCheck } from 'lucide-react';
import {
  AUTH_DISABLED_MESSAGE,
  GUEST_AUTH_ENABLED,
  authRequestPasswordReset,
  getAuthConfigIssue,
} from '../lib/auth';
import { AuthCard, AuthError, AuthNotice, AuthPageFrame } from '../components/AuthUi';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordPage() {
  const configIssue = getAuthConfigIssue();
  const authReady = GUEST_AUTH_ENABLED && !configIssue;

  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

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
    setBusy(true);
    setError(null);
    try {
      await authRequestPasswordReset(email);
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not send the reset email.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <AuthPageFrame title="Check your email">
        <AuthCard
          icon={<MailCheck aria-hidden="true" className="size-5" strokeWidth={1.9} />}
          heading="Check your email"
          description={`If an account exists for ${email.trim()}, we sent a link to reset your password. Open it on this device to choose a new password.`}
        >
          <AuthNotice>
            <span className="font-bold text-navy">Didn&apos;t get it?</span> Check spam or request
            another link in a minute.
          </AuthNotice>
          <Link to="/sign-in" className="btn-primary mt-5 min-h-13 w-full text-[15px]">
            Back to sign in
          </Link>
          <Link to="/" className="btn-quiet mt-1.5 w-full text-[13px]">
            Continue as guest
          </Link>
        </AuthCard>
      </AuthPageFrame>
    );
  }

  return (
    <AuthPageFrame title="Forgot password">
      <AuthCard
        icon={<KeyRound aria-hidden="true" className="size-5" strokeWidth={1.9} />}
        heading="Reset your password"
        description="Enter your email and we'll send a link to choose a new password."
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
            <label htmlFor="forgot-email" className="field-label">
              Email address
            </label>
            <input
              id="forgot-email"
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
              aria-describedby={error ? 'forgot-error' : undefined}
              className="field-input"
            />
          </div>

          <AuthError id="forgot-error" message={error} />

          <button
            type="submit"
            disabled={busy || !authReady}
            className="btn-primary mt-5 min-h-13 w-full text-[15px]"
          >
            {busy ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
                Sending link…
              </>
            ) : !GUEST_AUTH_ENABLED ? (
              'Accounts coming soon'
            ) : (
              'Send reset link'
            )}
          </button>

          <p className="mt-4 text-center text-[13px] text-navy/80">
            Remembered it?{' '}
            <Link
              to="/sign-in"
              className="font-bold text-navy underline decoration-gold decoration-2 underline-offset-4"
            >
              Sign in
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
