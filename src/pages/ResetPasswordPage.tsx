import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, LoaderCircle, LockKeyhole } from 'lucide-react';
import {
  AUTH_DISABLED_MESSAGE,
  GUEST_AUTH_ENABLED,
  authUpdatePassword,
  getAuthConfigIssue,
  getSupabaseClient,
} from '../lib/auth';
import { AuthCard, AuthError, AuthNotice, AuthPageFrame, PasswordField } from '../components/AuthUi';

export function ResetPasswordPage() {
  const configIssue = getAuthConfigIssue();
  const authReady = GUEST_AUTH_ENABLED && !configIssue;
  const [hasSession, setHasSession] = useState<boolean | null>(GUEST_AUTH_ENABLED ? null : false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!GUEST_AUTH_ENABLED || configIssue) return;
    let active = true;
    let supabase;
    try {
      supabase = getSupabaseClient();
    } catch {
      return;
    }
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setHasSession(Boolean(data.session));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
        setHasSession(Boolean(session));
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [configIssue]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!GUEST_AUTH_ENABLED) {
      setError(AUTH_DISABLED_MESSAGE);
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await authUpdatePassword(password);
      setPassword('');
      setConfirmPassword('');
      setDone(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not update your password.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthPageFrame title="Password updated">
        <AuthCard
          icon={<Check aria-hidden="true" className="size-5" strokeWidth={2.2} />}
          heading="You're all set"
          description="Your password has been updated. You can keep ordering, or head to your account."
        >
          <Link to="/account" className="btn-primary mt-5 min-h-13 w-full text-[15px]">
            Go to account
          </Link>
          <Link to="/menu" className="btn-outline mt-2 min-h-12 w-full text-[14px]">
            Browse the menu
          </Link>
        </AuthCard>
      </AuthPageFrame>
    );
  }

  return (
    <AuthPageFrame title="Choose a new password">
      <AuthCard
        icon={<LockKeyhole aria-hidden="true" className="size-5" strokeWidth={1.9} />}
        heading="New password"
        description="Choose a new password for your Laurino's account."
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

        {authReady && hasSession === false && (
          <div className="mt-4">
            <AuthNotice>
              Open the password reset link from your email on this device to set a new password.{' '}
              <Link
                to="/forgot-password"
                className="font-bold text-navy underline decoration-gold decoration-2 underline-offset-4"
              >
                Request another link
              </Link>
              .
            </AuthNotice>
          </div>
        )}

        {authReady && hasSession !== false && (
          <form onSubmit={handleSubmit} noValidate className="mt-5">
            <PasswordField
              id="reset-password"
              label="New password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                if (error) setError(null);
              }}
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
            <div className="mt-4">
              <PasswordField
                id="reset-confirm-password"
                label="Confirm new password"
                value={confirmPassword}
                onChange={(value) => {
                  setConfirmPassword(value);
                  if (error) setError(null);
                }}
                autoComplete="new-password"
                placeholder="Re-enter your password"
              />
            </div>

            <AuthError id="reset-error" message={error} />

            <button
              type="submit"
              disabled={busy}
              className="btn-primary mt-5 min-h-13 w-full text-[15px]"
            >
              {busy ? (
                <>
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
                  Updating password…
                </>
              ) : (
                'Update password'
              )}
            </button>
          </form>
        )}

        <div className="mt-5 border-t border-gold/30 pt-4">
          <Link to="/sign-in" className="btn-quiet w-full text-[13px]">
            Back to sign in
          </Link>
        </div>
      </AuthCard>
    </AuthPageFrame>
  );
}
