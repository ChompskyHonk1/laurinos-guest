import { useId, useState, type ReactNode } from 'react';
import { CircleAlert, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { BackHeader } from './BackHeader';

interface AuthPageFrameProps {
  title: string;
  eyebrow?: string;
  children: ReactNode;
}

/** Task-flow shell for sign-in / sign-up / password pages. */
export function AuthPageFrame({ title, eyebrow = 'Account', children }: AuthPageFrameProps) {
  return (
    <div className="page-enter pb-14">
      <BackHeader title={title} eyebrow={eyebrow} fallbackTo="/account" />
      <div className="px-5 pt-5">{children}</div>
    </div>
  );
}

interface AuthCardProps {
  icon: ReactNode;
  heading: string;
  description?: ReactNode;
  headingId?: string;
  children: ReactNode;
}

export function AuthCard({ icon, heading, description, headingId, children }: AuthCardProps) {
  const generatedId = useId();
  const id = headingId ?? generatedId;
  return (
    <section
      aria-labelledby={id}
      className="rise rounded-[28px] border border-navy/10 bg-cream p-5 shadow-card sm:p-6"
    >
      <div className="flex size-12 items-center justify-center rounded-full border border-gold/55 bg-cream text-navy">
        {icon}
      </div>
      <h2
        id={id}
        className="mt-4 font-display text-[28px] font-semibold leading-tight text-navy"
      >
        {heading}
      </h2>
      {description && (
        <p className="mt-2 text-[14px] leading-relaxed text-navy/85">{description}</p>
      )}
      {children}
    </section>
  );
}

export function AuthError({ id, message }: { id?: string; message: string | null }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-3 flex items-start gap-2 rounded-2xl border border-navy/45 bg-navy/[0.05] p-3 text-[13px] font-bold leading-relaxed text-navy"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy" />
      {message}
    </p>
  );
}

export function AuthNotice({
  children,
  tone = 'info',
}: {
  children: ReactNode;
  tone?: 'info' | 'disabled';
}) {
  return (
    <div
      className={[
        'flex items-start gap-2.5 rounded-2xl border p-3.5 text-[13px] leading-relaxed',
        tone === 'disabled'
          ? 'border-navy/30 bg-navy/[0.045] text-navy/85'
          : 'border-gold/50 bg-cream text-navy/85',
      ].join(' ')}
    >
      <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy/85" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  placeholder?: string;
  error?: boolean;
  describedBy?: string;
  disabled?: boolean;
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  error = false,
  describedBy,
  disabled = false,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error}
          aria-describedby={describedBy}
          className="field-input pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          disabled={disabled}
          className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-navy/70 transition-colors hover:bg-gold/15 hover:text-navy disabled:opacity-40"
        >
          {visible ? (
            <EyeOff aria-hidden="true" className="size-[18px]" strokeWidth={1.9} />
          ) : (
            <Eye aria-hidden="true" className="size-[18px]" strokeWidth={1.9} />
          )}
        </button>
      </div>
    </div>
  );
}
