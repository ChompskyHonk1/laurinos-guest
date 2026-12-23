import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LoaderCircle, UserPlus } from 'lucide-react';
import {
  AUTH_DISABLED_MESSAGE,
  GUEST_AUTH_ENABLED,
  authSignUp,
  getAuthConfigIssue,
} from '../lib/auth';
import { useToast } from '../context/ToastContext';
import { AuthCard, AuthError, AuthNotice, AuthPageFrame, PasswordField } from '../components/AuthUi';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function validBirthday(value: string): boolean {
  if (!value) return true;
  if (!ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    year >= 1900 &&
    date.getTime() <= Date.now()
  );
}

export function SignUpPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const configIssue = getAuthConfigIssue();
  const authReady = GUEST_AUTH_ENABLED && !configIssue;

  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birthday, setBirthday] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  function clearError() {
    if (error) setError(null);
  }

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
    if (firstName.trim().length < 1) {
      setError('Enter your name.');
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (!validPhone(phone)) {
      setError('Enter a valid phone number.');
      return;
    }
    if (!validBirthday(birthday)) {
      setError('Enter your birthday as a valid date.');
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
      const result = await authSignUp({
        firstName: firstName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        birthday,
        password,
        marketingOptIn,
      });
      setPassword('');
      setConfirmPassword('');
      if (result.needsEmailConfirmation) {
        setConfirmationSent(true);
        setBusy(false);
        return;
      }
      showToast(`Welcome to Laurino's, ${result.profile?.firstName ?? firstName.trim()}`);
      navigate('/account', { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not create your account.');
      setBusy(false);
    }
  }

  if (confirmationSent) {
    return (
      <AuthPageFrame title="Check your email">
        <AuthCard
          icon={<UserPlus aria-hidden="true" className="size-5" strokeWidth={1.9} />}
          heading="Check your email"
          description={`We sent a confirmation link to ${email.trim()}. Confirm your email, then sign in to finish setting up your account.`}
        >
          <AuthNotice>
            <span className="font-bold text-navy">One more step:</span> open the link in your
            inbox. The link returns you to the sign-in page.
          </AuthNotice>
          <Link to="/sign-in" className="btn-primary mt-5 min-h-13 w-full text-[15px]">
            Go to sign in
          </Link>
          <Link to="/" className="btn-quiet mt-1.5 w-full text-[13px]">
            Continue as guest
          </Link>
        </AuthCard>
      </AuthPageFrame>
    );
  }

  return (
    <AuthPageFrame title="Create account">
      <AuthCard
        icon={<UserPlus aria-hidden="true" className="size-5" strokeWidth={1.9} />}
        heading="Join the tavern list"
        description="Save your details, see your order history, and unlock a birthday dessert. You can always order as a guest too."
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
            <label htmlFor="sign-up-name" className="field-label">
              Name
            </label>
            <input
              id="sign-up-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="First name"
              value={firstName}
              onChange={(event) => {
                setFirstName(event.target.value);
                clearError();
              }}
              className="field-input"
            />
          </div>

          <div className="mt-4">
            <label htmlFor="sign-up-email" className="field-label">
              Email address
            </label>
            <input
              id="sign-up-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                clearError();
              }}
              className="field-input"
            />
          </div>

          <div className="mt-4">
            <label htmlFor="sign-up-phone" className="field-label">
              Phone number
            </label>
            <input
              id="sign-up-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(508) 555-0142"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                clearError();
              }}
              className="field-input"
            />
          </div>

          <div className="mt-4">
            <label htmlFor="sign-up-birthday" className="field-label">
              Birthday <span className="normal-case tracking-normal text-navy/55">(optional)</span>
            </label>
            <input
              id="sign-up-birthday"
              name="birthday"
              type="date"
              autoComplete="bday"
              min="1900-01-01"
              max={new Date().toISOString().slice(0, 10)}
              value={birthday}
              onChange={(event) => {
                setBirthday(event.target.value);
                clearError();
              }}
              className="field-input"
            />
            <p className="mt-2 text-[12px] leading-relaxed text-navy/70">
              Add it to unlock a complimentary dessert during your birthday month.
            </p>
          </div>

          <div className="mt-4">
            <PasswordField
              id="sign-up-password"
              label="Password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                clearError();
              }}
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
          </div>

          <div className="mt-4">
            <PasswordField
              id="sign-up-confirm-password"
              label="Confirm password"
              value={confirmPassword}
              onChange={(value) => {
                setConfirmPassword(value);
                clearError();
              }}
              autoComplete="new-password"
              placeholder="Re-enter your password"
            />
          </div>

          <label
            htmlFor="sign-up-marketing"
            className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-gold/45 bg-cream p-3.5"
          >
            <input
              id="sign-up-marketing"
              name="marketingOptIn"
              type="checkbox"
              checked={marketingOptIn}
              onChange={(event) => setMarketingOptIn(event.target.checked)}
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-navy"
            />
            <span className="min-w-0">
              <span className="block text-[13px] font-bold leading-snug text-navy">
                Send me deals by text and email
              </span>
              <span className="mt-0.5 block text-[12px] leading-relaxed text-navy/70">
                Optional specials, tavern news, and birthday treats. Leave unchecked to skip.
              </span>
            </span>
          </label>

          <AuthError id="sign-up-error" message={error} />

          <button
            type="submit"
            disabled={busy || !authReady}
            className="btn-primary mt-5 min-h-13 w-full text-[15px]"
          >
            {busy ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
                Creating account…
              </>
            ) : !GUEST_AUTH_ENABLED ? (
              'Accounts coming soon'
            ) : (
              'Create account'
            )}
          </button>

          <p className="mt-4 text-center text-[13px] text-navy/80">
            Already have an account?{' '}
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
