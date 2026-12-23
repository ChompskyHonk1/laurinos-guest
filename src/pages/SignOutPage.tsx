import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, LoaderCircle, LogOut } from 'lucide-react';
import { signOut } from '../lib/api';
import { GUEST_AUTH_ENABLED } from '../lib/auth';
import { useToast } from '../context/ToastContext';
import { AuthCard, AuthError, AuthPageFrame } from '../components/AuthUi';

export function SignOutPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await signOut();
      setSignedOut(true);
      showToast('Signed out');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not sign you out.');
    } finally {
      setBusy(false);
    }
  }

  if (signedOut) {
    return (
      <AuthPageFrame title="Signed out">
        <AuthCard
          icon={<Check aria-hidden="true" className="size-5" strokeWidth={2.2} />}
          heading="You're signed out"
          description="You can still order as a guest. Sign back in any time to see your saved details and birthday reward."
        >
          {GUEST_AUTH_ENABLED && (
            <Link to="/sign-in" className="btn-primary mt-5 min-h-13 w-full text-[15px]">
              Sign in again
            </Link>
          )}
          <Link to="/menu" className="btn-outline mt-2 min-h-12 w-full text-[14px]">
            Order as guest
          </Link>
          <Link to="/" className="btn-quiet mt-1.5 w-full text-[13px]">
            Back to home
          </Link>
        </AuthCard>
      </AuthPageFrame>
    );
  }

  return (
    <AuthPageFrame title="Sign out">
      <AuthCard
        icon={<LogOut aria-hidden="true" className="size-5" strokeWidth={1.9} />}
        heading="Sign out?"
        description="You'll need to sign in again to see your order history and birthday reward. Ordering as a guest will still work."
      >
        <AuthError id="sign-out-error" message={error} />
        <button
          type="button"
          onClick={handleSignOut}
          disabled={busy}
          className="btn-primary mt-5 min-h-13 w-full text-[15px]"
        >
          {busy ? (
            <>
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
              Signing out…
            </>
          ) : (
            'Sign out'
          )}
        </button>
        <button
          type="button"
          onClick={() => navigate(-1)}
          disabled={busy}
          className="btn-outline mt-2 min-h-12 w-full text-[14px]"
        >
          Cancel
        </button>
      </AuthCard>
    </AuthPageFrame>
  );
}
