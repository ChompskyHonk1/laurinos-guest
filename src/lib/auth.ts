import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Profile, ProfileUpdate } from './api';

/**
 * Guest auth is opt-in so the deployed demo keeps the sample account and
 * never touches Supabase Auth until explicitly enabled.
 */
export const GUEST_AUTH_ENABLED = import.meta.env.VITE_GUEST_AUTH_ENABLED === 'true';
export const AUTH_DISABLED_MESSAGE =
  "Accounts aren't enabled yet. You can keep ordering as a guest.";

export interface SignUpInput {
  firstName: string;
  email: string;
  phone: string;
  birthday: string;
  password: string;
  marketingOptIn: boolean;
}

export class GuestAuthError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'GuestAuthError';
    this.code = code;
  }
}

let client: SupabaseClient | null = null;

function supabaseConfig(): { url: string; anonKey: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  return url && anonKey ? { url, anonKey } : null;
}

export function getAuthConfigIssue(): string | null {
  if (!GUEST_AUTH_ENABLED) return null;
  if (!supabaseConfig()) {
    return 'Account sign-in is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.';
  }
  return null;
}

/**
 * Returns null whenever auth is disabled. No Supabase client is created and
 * no Supabase Auth requests are made while VITE_GUEST_AUTH_ENABLED is false.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!GUEST_AUTH_ENABLED) return null;
  if (client) return client;
  const config = supabaseConfig();
  if (!config) {
    throw new GuestAuthError(
      'not_configured',
      'Account sign-in is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }
  client = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

function requireClient(): SupabaseClient {
  if (!GUEST_AUTH_ENABLED) {
    throw new GuestAuthError('disabled', AUTH_DISABLED_MESSAGE);
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new GuestAuthError('not_configured', 'Account sign-in is not configured yet.');
  }
  return supabase;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_PASSWORD_LENGTH = 8;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function assertValidEmail(email: string): void {
  if (!EMAIL_RE.test(normalizeEmail(email))) {
    throw new GuestAuthError('invalid_input', 'Enter a valid email address.');
  }
}

function assertValidPhone(phone: string): void {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    throw new GuestAuthError('invalid_input', 'Enter a valid phone number.');
  }
}

function assertValidBirthday(birthday: string): void {
  if (birthday === '') return;
  if (!ISO_DATE_RE.test(birthday)) {
    throw new GuestAuthError('invalid_input', 'Enter your birthday as a valid date.');
  }
  const [year, month, day] = birthday.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!valid || year < 1900 || date.getTime() > Date.now()) {
    throw new GuestAuthError('invalid_input', 'Enter your birthday as a valid date.');
  }
}

function assertValidPassword(password: string): void {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new GuestAuthError(
      'invalid_input',
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    );
  }
}

function metadataString(metadata: Record<string, unknown>, key: string): string {
  const value = metadata[key];
  return typeof value === 'string' ? value : '';
}

export function mapSupabaseUserToProfile(user: User): Profile {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const firstName =
    metadataString(metadata, 'first_name').trim() ||
    metadataString(metadata, 'name').trim() ||
    user.email?.split('@')[0] ||
    'Friend';
  const phone = metadataString(metadata, 'phone').trim() || user.phone || '';
  const email = user.email ?? metadataString(metadata, 'email');
  const birthday = metadataString(metadata, 'birthday');
  const marketingOptIn = metadata.marketing_opt_in === true;
  return {
    id: user.id,
    firstName,
    phone,
    email,
    birthday,
    marketingOptIn,
  };
}

function mapAuthErrorMessage(error: { message?: string } | null | undefined): string {
  const message = String(error?.message ?? '').toLowerCase();
  if (message.includes('invalid login credentials')) {
    return 'Email or password is incorrect.';
  }
  if (message.includes('email not confirmed')) {
    return 'Confirm your email first — check your inbox for the confirmation link.';
  }
  if (message.includes('user already registered') || message.includes('already been registered')) {
    return 'An account with that email already exists. Try signing in instead.';
  }
  if (message.includes('password should be at least')) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (message.includes('invalid email')) {
    return 'Enter a valid email address.';
  }
  if (message.includes('rate limit') || message.includes('too many')) {
    return 'Too many attempts. Wait a moment and try again.';
  }
  if (message.includes('signups not allowed') || message.includes('signup is disabled')) {
    return 'New accounts are not enabled right now.';
  }
  if (message.includes('link is invalid') || message.includes('expired')) {
    return 'That link is invalid or expired. Request a new one.';
  }
  if (message.includes('session missing')) {
    return 'Open the latest link from your email, then try again.';
  }
  return 'We could not complete that request. Please try again.';
}

function authError(error: { message?: string } | null | undefined, fallback: string): GuestAuthError {
  return new GuestAuthError('auth', error?.message ? mapAuthErrorMessage(error) : fallback);
}

/** Returns the signed-in Supabase profile, or null when guest/disabled. */
export async function getAuthProfile(): Promise<Profile | null> {
  if (!GUEST_AUTH_ENABLED) return null;
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) return null;
  return mapSupabaseUserToProfile(data.session.user);
}

/** Email + password sign-in through Supabase Auth. Disabled = throws before any call. */
export async function authSignIn(email: string, password: string): Promise<Profile> {
  assertValidEmail(email);
  if (!password) {
    throw new GuestAuthError('invalid_input', 'Enter your password.');
  }
  const supabase = requireClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizeEmail(email),
    password,
  });
  if (error) throw authError(error, 'We could not sign you in.');
  if (!data.user) throw new GuestAuthError('auth', 'We could not sign you in.');
  return mapSupabaseUserToProfile(data.user);
}

/** Email + password sign-up with profile metadata. Disabled = throws before any call. */
export async function authSignUp(
  input: SignUpInput,
): Promise<{ profile: Profile | null; needsEmailConfirmation: boolean }> {
  const firstName = input.firstName.trim();
  if (firstName.length < 1 || firstName.length > 60) {
    throw new GuestAuthError('invalid_input', 'Enter your name.');
  }
  assertValidEmail(input.email);
  assertValidPhone(input.phone);
  assertValidBirthday(input.birthday.trim());
  assertValidPassword(input.password);

  const supabase = requireClient();
  const { data, error } = await supabase.auth.signUp({
    email: normalizeEmail(input.email),
    password: input.password,
    options: {
      emailRedirectTo: `${window.location.origin}/sign-in`,
      data: {
        first_name: firstName,
        phone: input.phone.trim(),
        birthday: input.birthday.trim(),
        marketing_opt_in: Boolean(input.marketingOptIn),
      },
    },
  });
  if (error) throw authError(error, 'We could not create your account.');
  if (!data.user) throw new GuestAuthError('auth', 'We could not create your account.');
  if (!data.session) {
    return { profile: null, needsEmailConfirmation: true };
  }
  return {
    profile: mapSupabaseUserToProfile(data.user),
    needsEmailConfirmation: false,
  };
}

export async function authRequestPasswordReset(email: string): Promise<void> {
  assertValidEmail(email);
  const supabase = requireClient();
  const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw authError(error, 'We could not send the reset email.');
}

export async function authUpdatePassword(password: string): Promise<void> {
  assertValidPassword(password);
  const supabase = requireClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw authError(error, 'We could not update your password.');
}

/** Updates Supabase user metadata for the signed-in account (email change uses Auth). */
export async function authUpdateProfile(patch: ProfileUpdate): Promise<Profile> {
  const supabase = requireClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session?.user) {
    throw new GuestAuthError('unauthorized', 'Sign in to update your profile.');
  }
  const user = sessionData.session.user;
  const current = mapSupabaseUserToProfile(user);
  const next: Profile = { ...current };

  if (patch.firstName !== undefined) {
    const firstName = patch.firstName.trim();
    if (firstName.length < 1 || firstName.length > 60) {
      throw new GuestAuthError('invalid_input', 'Enter your first name.');
    }
    next.firstName = firstName;
  }
  if (patch.email !== undefined) {
    assertValidEmail(patch.email);
    next.email = patch.email.trim();
  }
  if (patch.phone !== undefined) {
    assertValidPhone(patch.phone);
    next.phone = patch.phone.trim();
  }
  if (patch.birthday !== undefined) {
    assertValidBirthday(patch.birthday.trim());
    next.birthday = patch.birthday.trim();
  }
  if (patch.marketingOptIn !== undefined) {
    if (typeof patch.marketingOptIn !== 'boolean') {
      throw new GuestAuthError('invalid_input', 'Notification preference must be on or off.');
    }
    next.marketingOptIn = patch.marketingOptIn;
  }

  const metadata = {
    ...(user.user_metadata ?? {}),
    first_name: next.firstName,
    phone: next.phone,
    birthday: next.birthday,
    marketing_opt_in: next.marketingOptIn,
  };
  const attributes: {
    email?: string;
    data: Record<string, unknown>;
  } = { data: metadata };
  if (next.email && normalizeEmail(next.email) !== normalizeEmail(current.email)) {
    attributes.email = next.email;
  }

  const { data, error } = await supabase.auth.updateUser(attributes, {
    emailRedirectTo: `${window.location.origin}/account`,
  });
  if (error) throw authError(error, 'We could not save your profile.');
  const mapped = data.user ? mapSupabaseUserToProfile(data.user) : current;
  return {
    ...mapped,
    firstName: next.firstName,
    email: next.email,
    phone: next.phone,
    birthday: next.birthday,
    marketingOptIn: next.marketingOptIn,
  };
}

export async function authSignOut(): Promise<void> {
  if (!GUEST_AUTH_ENABLED) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw authError(error, 'We could not sign you out.');
}
