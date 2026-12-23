import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CakeSlice,
  ChevronRight,
  CircleAlert,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  deleteAccount,
  getOrderHistory,
  getProfile,
  signIn,
  updateProfile,
} from '../lib/api';
import type { Order, Profile, ProfileUpdate, SignInInput } from '../lib/api';
import { GUEST_AUTH_ENABLED } from '../lib/auth';
import { useToast } from '../context/ToastContext';
import { useCart } from '../context/CartContext';
import { formatMoney, formatOrderDate, pluralize } from '../lib/format';
import { lineSummary, orderItemCount } from '../lib/menu';
import { ORDER_STATUS_STEPS } from '../lib/site';
import { PrimaryHeader } from '../components/PrimaryHeader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MenuImage } from '../components/MenuImage';

type SignInChannel = 'email' | 'phone';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function statusLabel(status: Order['status']): string {
  return ORDER_STATUS_STEPS.find((step) => step.status === status)?.label ?? status;
}

/* ------------------------------- Sign in -------------------------------- */

function SignInPanel({ onSignedIn }: { onSignedIn: (profile: Profile) => void }) {
  const [channel, setChannel] = useState<SignInChannel>('email');
  const [step, setStep] = useState<'identifier' | 'code'>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step !== 'code') return;
    const timer = window.setTimeout(() => codeInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [step]);

  function selectChannel(next: SignInChannel) {
    if (busy || next === channel) return;
    setChannel(next);
    setIdentifier('');
    setCode('');
    setError(null);
    setStep('identifier');
  }

  function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = identifier.trim();
    if (channel === 'email' && !isValidEmail(value)) {
      setError('Enter a valid email address.');
      return;
    }
    if (channel === 'phone' && !isValidPhone(value)) {
      setError('Enter a valid phone number.');
      return;
    }
    setError(null);
    setStep('code');
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const input: SignInInput =
        channel === 'email'
          ? { channel: 'email', email: identifier.trim(), code }
          : { channel: 'phone', phone: identifier.trim(), code };
      const profile = await signIn(input);
      onSignedIn(profile);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not sign you in.');
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="sign-in-heading"
      className="rise rounded-[28px] border border-navy/10 bg-cream p-5 shadow-card sm:p-6"
    >
      <div className="flex size-12 items-center justify-center rounded-full border border-gold/55 bg-cream text-navy">
        <LockKeyhole aria-hidden="true" className="size-5" strokeWidth={1.9} />
      </div>

      <h2
        id="sign-in-heading"
        className="mt-4 font-display text-[28px] font-semibold leading-tight text-navy"
      >
        {step === 'identifier' ? 'Welcome back' : 'Enter your code'}
      </h2>
      <p className="mt-2 text-[14px] leading-relaxed text-navy/85">
        {step === 'identifier'
          ? 'Sign in with your email or phone to see your orders and birthday reward.'
          : `We sent a 6-digit code to ${identifier.trim()}.`}
      </p>

      {step === 'identifier' ? (
        <form onSubmit={handleContinue} noValidate className="mt-5">
          <div
            role="group"
            aria-label="Sign in with"
            className="grid grid-cols-2 gap-2 rounded-full border border-gold/45 bg-cream p-1"
          >
            <button
              type="button"
              aria-pressed={channel === 'email'}
              onClick={() => selectChannel('email')}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-full text-[13px] font-bold transition-colors ${
                channel === 'email' ? 'bg-navy text-cream' : 'text-navy/85 hover:text-navy'
              }`}
            >
              <Mail aria-hidden="true" className="size-4" strokeWidth={2} />
              Email
            </button>
            <button
              type="button"
              aria-pressed={channel === 'phone'}
              onClick={() => selectChannel('phone')}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-full text-[13px] font-bold transition-colors ${
                channel === 'phone' ? 'bg-navy text-cream' : 'text-navy/85 hover:text-navy'
              }`}
            >
              <Phone aria-hidden="true" className="size-4" strokeWidth={2} />
              Phone
            </button>
          </div>

          <div className="mt-4">
            <label htmlFor="sign-in-identifier" className="field-label">
              {channel === 'email' ? 'Email address' : 'Phone number'}
            </label>
            <input
              id="sign-in-identifier"
              name="identifier"
              type={channel === 'email' ? 'email' : 'tel'}
              inputMode={channel === 'email' ? 'email' : 'tel'}
              autoComplete={channel === 'email' ? 'email' : 'tel'}
              placeholder={channel === 'email' ? 'you@example.com' : '(508) 555-0142'}
              value={identifier}
              onChange={(event) => {
                setIdentifier(event.target.value);
                if (error) setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'sign-in-error' : undefined}
              className="field-input"
            />
          </div>

          {error && (
            <p
              id="sign-in-error"
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-2xl border border-navy/45 bg-navy/[0.05] p-3 text-[13px] font-bold leading-relaxed text-navy"
            >
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy" />
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary mt-5 min-h-13 w-full text-[15px]">
            Continue
          </button>
          <p className="mt-4 text-center text-[12px] leading-relaxed text-navy/85">
            Demo mode: no message is sent. You&apos;ll enter a code on the next step.
          </p>
        </form>
      ) : (
        <form onSubmit={handleVerify} noValidate className="mt-5">
          <div className="flex items-start gap-2.5 rounded-2xl border border-gold/50 bg-cream p-3.5">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy/85" />
            <p className="text-[13px] leading-relaxed text-navy/85">
              <span className="font-bold text-navy">Demo mode:</span> no code is actually sent.
              Enter any 6 digits, like <span className="font-display font-semibold">123456</span>, to
              sign in.
            </p>
          </div>

          <div className="mt-4">
            <label htmlFor="sign-in-code" className="field-label">
              6-digit code
            </label>
            <input
              ref={codeInputRef}
              id="sign-in-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              maxLength={6}
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
                if (error) setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'sign-in-code-error' : undefined}
              className="field-input text-center font-display text-[23px] font-semibold tracking-[0.32em] placeholder:tracking-[0.32em]"
            />
          </div>

          {error && (
            <p
              id="sign-in-code-error"
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-2xl border border-navy/45 bg-navy/[0.05] p-3 text-[13px] font-bold leading-relaxed text-navy"
            >
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy" />
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-primary mt-5 min-h-13 w-full text-[15px]"
          >
            {busy ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
                Signing in…
              </>
            ) : (
              'Verify & sign in'
            )}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setStep('identifier');
              setCode('');
              setError(null);
            }}
            className="btn-quiet mt-1.5 w-full"
          >
            Use a different {channel === 'email' ? 'email' : 'phone'}
          </button>
        </form>
      )}
    </section>
  );
}

/* ------------------------------ Profile form ----------------------------- */

interface ProfileFormProps {
  profile: Profile;
  onSaved: (profile: Profile) => void;
}

function ProfileForm({ profile, onSaved }: ProfileFormProps) {
  const [firstName, setFirstName] = useState(profile.firstName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [birthday, setBirthday] = useState(profile.birthday);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    firstName.trim() !== profile.firstName ||
    email.trim() !== profile.email ||
    phone.trim() !== profile.phone ||
    birthday !== profile.birthday;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || saving) return;
    const patch: ProfileUpdate = {};
    if (firstName.trim() !== profile.firstName) patch.firstName = firstName;
    if (email.trim() !== profile.email) patch.email = email;
    if (phone.trim() !== profile.phone) patch.phone = phone;
    if (birthday !== profile.birthday) patch.birthday = birthday;

    setSaving(true);
    setError(null);
    try {
      const updated = await updateProfile(patch);
      setFirstName(updated.firstName);
      setEmail(updated.email);
      setPhone(updated.phone);
      setBirthday(updated.birthday);
      onSaved(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-[26px] border border-navy/10 bg-cream p-5 shadow-card"
      aria-labelledby="profile-form-heading"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow text-[10px]">Profile</p>
          <h2
            id="profile-form-heading"
            className="mt-0.5 font-display text-[22px] font-semibold leading-tight text-navy"
          >
            Your details
          </h2>
        </div>
        <CakeSlice aria-hidden="true" className="size-5 text-navy/85" strokeWidth={1.8} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-first-name" className="field-label">
            First name
          </label>
          <input
            id="profile-first-name"
            name="firstName"
            type="text"
            autoComplete="given-name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-birthday" className="field-label">
            Birthday
          </label>
          <input
            id="profile-birthday"
            name="birthday"
            type="date"
            autoComplete="bday"
            min="1900-01-01"
            max={new Date().toISOString().slice(0, 10)}
            value={birthday}
            onChange={(event) => setBirthday(event.target.value)}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-email" className="field-label">
            Email
          </label>
          <input
            id="profile-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="profile-phone" className="field-label">
            Phone
          </label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="(508) 555-0142"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className="field-input"
          />
        </div>
      </div>
      <p className="mt-2.5 text-[12px] leading-relaxed text-navy/85">
        Add your birthday to unlock a complimentary dessert during your birthday month.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-2xl border border-navy/45 bg-navy/[0.05] p-3 text-[13px] font-bold leading-relaxed text-navy"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy" />
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!dirty || saving}
        className="btn-primary mt-5 min-h-12 w-full text-[14px]"
      >
        {saving ? (
          <>
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
            Saving…
          </>
        ) : (
          'Save changes'
        )}
      </button>
    </form>
  );
}

/* ------------------------------- Account -------------------------------- */

interface AccountData {
  profile: Profile | null;
  orders: Order[];
}

export function AccountPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { clearCart } = useCart();
  const [data, setData] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [togglingOptIn, setTogglingOptIn] = useState(false);
  const [optInError, setOptInError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletedNotice, setDeletedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const [profile, orders] = await Promise.all([getProfile(), getOrderHistory()]);
        if (!active) return;
        setData({ profile, orders });
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : 'We could not load your account.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  function handleSignedIn(profile: Profile) {
    setData((current) => ({ profile, orders: current?.orders ?? [] }));
    setDeletedNotice(false);
    setOptInError(null);
    showToast(`Welcome back, ${profile.firstName}`);
  }

  function handleProfileSaved(updated: Profile) {
    setData((current) => (current ? { ...current, profile: updated } : current));
    showToast('Profile saved');
  }

  async function handleToggleOptIn() {
    const profile = data?.profile;
    if (!profile || togglingOptIn) return;
    const next = !profile.marketingOptIn;
    setTogglingOptIn(true);
    setOptInError(null);
    try {
      const updated = await updateProfile({ marketingOptIn: next });
      setData((current) => (current ? { ...current, profile: updated } : current));
      showToast(next ? 'Offers & birthday messages on' : 'Offers & birthday messages off');
    } catch (caught) {
      setOptInError(
        caught instanceof Error ? caught.message : 'We could not update your preference.',
      );
    } finally {
      setTogglingOptIn(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      clearCart();
      setConfirmOpen(false);
      setData({ profile: null, orders: [] });
      setDeletedNotice(true);
      setOptInError(null);
      showToast('Your account has been deleted');
    } catch (caught) {
      setDeleteError(
        caught instanceof Error ? caught.message : 'We could not delete your account. Try again.',
      );
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  const profile = data?.profile ?? null;
  const orders = data?.orders ?? [];

  return (
    <div className="page-enter pb-tabbar">
      <PrimaryHeader size="sm" />

      <div className="px-5">
        <section className="brand-warm relative mx-[-0.25rem] mt-3 overflow-hidden rounded-[28px] border border-navy/10 p-5">
          <div className="relative">
          <p className="eyebrow text-navy">Account</p>
          <h1 className="mt-1.5 font-display text-[32px] font-semibold leading-tight tracking-[-0.015em] text-navy">
            {profile ? `Hi, ${profile.firstName}` : 'Your account'}
          </h1>
          <p className="mt-2 max-w-[340px] text-[14px] leading-relaxed text-navy/75">
            {profile
              ? 'Keep your details fresh, check past orders, and manage your birthday treat.'
              : 'Sign in to see your order history and unlock your birthday reward.'}
          </p>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-[22px] border border-navy/45 bg-navy/[0.05] p-4"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-navy" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-navy">We couldn&apos;t load your account.</p>
              <p className="mt-0.5 text-[13px] text-navy/85">{error}</p>
              <button
                type="button"
                onClick={() => setReloadKey((value) => value + 1)}
                className="btn-quiet mt-1 -ml-2 min-h-9 px-2 text-[13px] underline decoration-gold decoration-2 underline-offset-4"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {loading && !data && (
          <div role="status" aria-label="Loading account" className="mt-6 space-y-4">
            <div className="rounded-[28px] border border-gold/40 bg-cream p-5">
              <div className="skeleton h-5 w-28" />
              <div className="skeleton mt-4 h-10 w-full rounded-2xl" />
              <div className="skeleton mt-3 h-10 w-full rounded-2xl" />
              <div className="skeleton mt-4 h-12 w-full rounded-full" />
            </div>
            <div className="rounded-[24px] border border-gold/40 bg-cream p-5">
              <div className="skeleton h-5 w-32" />
              <div className="skeleton mt-4 h-14 w-full rounded-2xl" />
              <div className="skeleton mt-3 h-14 w-full rounded-2xl" />
            </div>
          </div>
        )}

        {data && !profile && (
          <div className="mt-6">
            {deletedNotice && (
              <p
                role="status"
                className="mb-4 flex items-start gap-2 rounded-2xl border border-gold/50 bg-cream p-3.5 text-[13px] font-bold leading-relaxed text-navy"
              >
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy/85" />
                Your account, birthday, and order history have been removed.
              </p>
            )}
            {GUEST_AUTH_ENABLED ? (
              <section
                aria-labelledby="account-auth-heading"
                className="rise rounded-[28px] border border-navy/10 bg-cream p-5 shadow-card sm:p-6"
              >
                <div className="flex size-12 items-center justify-center rounded-full border border-gold/55 bg-cream text-navy">
                  <LockKeyhole aria-hidden="true" className="size-5" strokeWidth={1.9} />
                </div>
                <h2
                  id="account-auth-heading"
                  className="mt-4 font-display text-[28px] font-semibold leading-tight text-navy"
                >
                  Welcome back
                </h2>
                <p className="mt-2 text-[14px] leading-relaxed text-navy/85">
                  Sign in to see your orders, saved details, and birthday reward. You can always
                  order pickup as a guest without an account.
                </p>
                <Link to="/sign-in" className="btn-primary mt-5 min-h-13 w-full text-[15px]">
                  Sign in
                </Link>
                <Link to="/sign-up" className="btn-outline mt-2 min-h-12 w-full text-[14px]">
                  Create an account
                </Link>
                <Link to="/forgot-password" className="btn-quiet mt-1.5 w-full text-[13px]">
                  Forgot password?
                </Link>
              </section>
            ) : (
              <SignInPanel onSignedIn={handleSignedIn} />
            )}
            <p className="mt-4 text-center text-[12px] leading-relaxed text-navy/85">
              {GUEST_AUTH_ENABLED
                ? 'Ordering as a guest always works — no account needed.'
                : 'Pickup orders stay on this device even while you\u2019re signed out.'}
            </p>
          </div>
        )}

        {data && profile && (
          <div className="mt-6 space-y-5">
            {/* Profile */}
            <div className="rise rise-1">
              <ProfileForm key={profile.id} profile={profile} onSaved={handleProfileSaved} />
            </div>

            {/* Notification opt-in */}
            <section
              aria-labelledby="opt-in-heading"
              className="rise rise-1 rounded-[24px] border border-navy/10 bg-cream p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="eyebrow text-[10px]">Notifications</p>
                  <h2
                    id="opt-in-heading"
                    className="mt-0.5 font-display text-[20px] font-semibold leading-snug text-navy"
                  >
                    Offers &amp; birthday treats
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-navy/85">
                    Occasional texts and emails about specials, birthday rewards, and tavern news.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={profile.marketingOptIn}
                  aria-labelledby="opt-in-heading"
                  disabled={togglingOptIn}
                  onClick={handleToggleOptIn}
                  className={[
                    'relative mt-1 h-8 w-14 shrink-0 rounded-full border transition-colors duration-200 disabled:opacity-60',
                    profile.marketingOptIn
                      ? 'border-navy bg-navy'
                      : 'border-gold/60 bg-gold/20',
                  ].join(' ')}
                >
                  <span
                    aria-hidden="true"
                    className={[
                      'absolute top-1 left-1 block size-6 rounded-full border transition-transform duration-200',
                      profile.marketingOptIn
                        ? 'translate-x-6 border-gold bg-gold'
                        : 'translate-x-0 border-gold/70 bg-cream',
                    ].join(' ')}
                  />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2 text-[12px] font-bold text-navy/85">
                <Bell aria-hidden="true" className="size-3.5 shrink-0" />
                {profile.marketingOptIn ? 'Messages are turned on' : 'Messages are turned off'}
              </div>
              {optInError && (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-2xl border border-navy/45 bg-navy/[0.05] p-3 text-[13px] font-bold leading-relaxed text-navy"
                >
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy" />
                  {optInError}
                </p>
              )}
            </section>

            {/* Order history */}
            <section aria-labelledby="order-history-heading" className="rise rise-2">
              <div className="mb-3.5 flex items-end justify-between gap-3">
                <div>
                  <p className="eyebrow text-navy">Order history</p>
                  <h2
                    id="order-history-heading"
                    className="mt-0.5 font-display text-[24px] font-semibold leading-tight text-navy"
                  >
                    Past orders
                  </h2>
                </div>
                {orders.length > 0 && (
                  <span className="shrink-0 rounded-full bg-gold/20 px-2.5 py-1 text-[11px] font-black text-navy">
                    {orders.length} {pluralize(orders.length, 'order')}
                  </span>
                )}
              </div>

              {orders.length > 0 ? (
                <ul className="space-y-2.5">
                  {orders.map((order) => {
                    const count = orderItemCount(order);
                    const activeOrder = order.status !== 'picked_up';
                    return (
                      <li key={order.id}>
                        <Link
                          to={`/orders/${order.id}`}
                          className="block rounded-[24px] border border-navy/10 bg-cream px-4 py-3.5 shadow-card transition-[border-color,transform] duration-150 hover:border-navy/35 active:scale-[0.995]"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="font-display text-[17px] font-semibold text-navy">
                                  {order.id}
                                </span>
                                <span
                                  className={[
                                    'rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.1em]',
                                    activeOrder
                                      ? 'bg-gold text-navy'
                                      : 'bg-greige/30 text-navy',
                                  ].join(' ')}
                                >
                                  {statusLabel(order.status)}
                                </span>
                              </div>
                              <p className="mt-1 text-[12px] font-bold text-navy/65">
                                {formatOrderDate(order.createdAt)} · {count}{' '}
                                {pluralize(count, 'item')}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                              <span className="font-display text-[18px] font-semibold text-navy">
                                {formatMoney(order.total)}
                              </span>
                              <ChevronRight
                                aria-hidden="true"
                                className="size-4 text-navy/45"
                                strokeWidth={2.2}
                              />
                            </div>
                          </div>
                          <div className="mt-2.5 flex items-center gap-1.5 overflow-hidden">
                            {order.items.slice(0, 4).map((line, index) => (
                              <MenuImage
                                key={`${line.itemId}-${index}`}
                                src={line.imageUrl}
                                alt=""
                                name={line.name}
                                className="size-10 shrink-0 rounded-[11px] border border-navy/10"
                                fallbackTextClassName="text-[7px]"
                              />
                            ))}
                            {order.items.length > 4 && (
                              <span className="flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-gold/20 text-[11px] font-black text-navy">
                                +{order.items.length - 4}
                              </span>
                            )}
                            <span className="ml-1 min-w-0 flex-1 truncate text-[11.5px] leading-snug text-navy/55">
                              {order.items
                                .map((line) => {
                                  const summary = lineSummary(line);
                                  return `${line.quantity}× ${line.name}${summary ? ` (${summary})` : ''}`;
                                })
                                .join(' · ')}
                            </span>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="rounded-[24px] border border-navy/10 bg-cream p-5 text-center shadow-card">
                  <p className="font-display text-[20px] font-semibold text-navy">
                    No orders yet
                  </p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-navy/70">
                    Your first order is waiting on the menu.
                  </p>
                  <Link to="/menu" className="btn-outline mt-4 min-h-11 px-5 text-[13px]">
                    Browse the menu
                  </Link>
                </div>
              )}
            </section>

            {/* Sign out */}
            <div className="rise rise-2">
              <button
                type="button"
                onClick={() => navigate('/sign-out')}
                className="btn-outline min-h-12 w-full text-[14px]"
              >
                <LogOut aria-hidden="true" className="size-4" strokeWidth={2} />
                Sign out
              </button>
            </div>

            {/* Delete account */}
            <section
              aria-labelledby="delete-account-heading"
              className="rise rise-3 rounded-[24px] border border-navy/35 bg-navy/[0.035] p-5"
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-navy/85">
                Privacy
              </p>
              <h2
                id="delete-account-heading"
                className="mt-0.5 font-display text-[21px] font-semibold leading-snug text-navy"
              >
                Delete my account
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-navy/85">
                Remove your profile, saved birthday, notification preference, and order history
                from this app. This can&apos;t be undone.
              </p>
              {deleteError && (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-2xl border border-navy/45 bg-cream p-3 text-[13px] font-bold leading-relaxed text-navy"
                >
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy" />
                  {deleteError}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setConfirmOpen(true);
                }}
                className="mt-4 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full border border-navy bg-navy px-5 text-[19px] font-black text-cream transition-[filter,transform] duration-150 hover:brightness-[0.96] active:scale-[0.985]"
              >
                <Trash2 aria-hidden="true" className="size-4" strokeWidth={2.2} />
                Delete my account
              </button>
            </section>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete your account?"
        description="This removes your profile, saved birthday, notification preference, and order history from this app. It can't be undone."
        confirmLabel="Delete account"
        cancelLabel="Keep my account"
        busy={deleting}
        busyLabel="Deleting account…"
        tone="danger"
        onConfirm={handleDeleteAccount}
        onCancel={() => {
          if (!deleting) setConfirmOpen(false);
        }}
      />
    </div>
  );
}
