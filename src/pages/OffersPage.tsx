import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CakeSlice, Check, CircleAlert, Copy, Gift } from 'lucide-react';
import { getOffers, getProfile } from '../lib/api';
import type { Offer, Profile } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { copyToClipboard } from '../lib/clipboard';
import {
  birthdayRewardCode,
  formatBirthday,
  getBirthdayMonthName,
  isBirthdayMonth,
} from '../lib/format';
import { PrimaryHeader } from '../components/PrimaryHeader';
import { OfferCard } from '../components/OfferCard';

interface OffersData {
  offers: Offer[];
  profile: Profile | null;
}

function BirthdayRewardCard({ profile }: { profile: Profile | null }) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const now = new Date();
  const hasBirthday = Boolean(profile?.birthday);
  const active = Boolean(profile?.birthday && isBirthdayMonth(profile.birthday, now));
  const monthName = profile?.birthday ? getBirthdayMonthName(profile.birthday) : '';
  const code = profile?.birthday ? birthdayRewardCode(profile.birthday) : '';

  async function handleCopy() {
    if (!code) return;
    const ok = await copyToClipboard(code);
    if (!ok) {
      showToast('Could not copy the code. Long-press to copy it instead.', 'alert');
      return;
    }
    setCopied(true);
    showToast('Birthday reward code copied');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section
      aria-labelledby="birthday-reward-heading"
      className="rise relative overflow-hidden rounded-[30px] border border-berry/30 bg-gradient-to-br from-coral via-berry to-navy p-5 text-cream shadow-card"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-sunshine/30 blur-2xl"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-sunshine">
            Laurino&apos;s rewards
          </p>
          <h2
            id="birthday-reward-heading"
            className="mt-1.5 font-display text-[27px] font-semibold leading-tight text-cream"
          >
            Birthday reward
          </h2>
        </div>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-sunshine/50 bg-cream/10 text-sunshine">
          {hasBirthday ? (
            <CakeSlice aria-hidden="true" className="size-5" strokeWidth={1.9} />
          ) : (
            <Gift aria-hidden="true" className="size-5" strokeWidth={1.9} />
          )}
        </span>
      </div>

      {!profile ? (
        <>
          <p className="mt-3 text-[14px] leading-relaxed text-cream">
            Sign in and add your birthday to unlock a complimentary dessert during your birthday
            month.
          </p>
          <Link
            to="/account"
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-sunshine px-5 text-[14px] font-black text-ink transition-[filter,transform] hover:brightness-105 active:scale-[0.985] focus-visible:outline-gold"
          >
            Sign in to add your birthday
          </Link>
        </>
      ) : !profile.birthday ? (
        <>
          <p className="mt-3 text-[14px] leading-relaxed text-cream">
            Tell us when to celebrate and we&apos;ll save you a complimentary dessert during your
            birthday month.
          </p>
          <Link
            to="/account"
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-sunshine px-5 text-[14px] font-black text-ink transition-[filter,transform] hover:brightness-105 active:scale-[0.985] focus-visible:outline-gold"
          >
            Add birthday in Account
          </Link>
        </>
      ) : (
        <>
          <p className="mt-3 text-[14px] leading-relaxed text-cream">
            {active
              ? `Happy birthday month, ${profile.firstName}! Enjoy a complimentary dessert on us during ${monthName}.`
              : `${profile.firstName}, your complimentary birthday dessert is waiting for you in ${monthName}.`}
          </p>

          <div className="mt-4 rounded-2xl border border-dashed border-cream/35 bg-cream/10 px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cream">
              {active ? 'Your reward code' : 'Your birthday code'}
            </p>
            <div className="mt-1 flex items-center justify-between gap-3">
              <span className="font-display text-[20px] font-bold tracking-[0.05em] text-cream">
                {code}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-sunshine/70 bg-cream/10 px-3 text-[12px] font-bold text-cream transition-colors hover:bg-cream/20 focus-visible:outline-gold"
              >
                {copied ? (
                  <>
                    <Check aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy aria-hidden="true" className="size-3.5" strokeWidth={2} />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="mt-3 text-[12px] leading-relaxed text-cream">
            {active
              ? 'Show this code at the tavern during your birthday month.'
              : `Birthday saved: ${formatBirthday(profile.birthday)}. Show your code at the tavern during your birthday month.`}
          </p>
        </>
      )}
    </section>
  );
}

export function OffersPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<OffersData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    (async () => {
      try {
        const [offers, profile] = await Promise.all([getOffers(), getProfile()]);
        if (!active) return;
        setData({ offers, profile });
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : 'We could not load offers.');
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const now = Date.now();
  const currentOffers =
    data?.offers.filter((offer) => new Date(offer.expiresAt).getTime() > now) ?? [];

  return (
    <div className="page-enter pb-tabbar">
      <PrimaryHeader size="sm" />

      <div className="px-5">
        <section className="brand-warm relative mx-[-0.25rem] mt-3 overflow-hidden rounded-[28px] border border-navy/10 p-5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-coral/20 blur-2xl"
          />
          <div className="relative">
            <p className="eyebrow text-berry">A little something extra</p>
            <h1 className="mt-1.5 font-display text-[32px] font-semibold leading-tight tracking-[-0.015em] text-ink">
              Offers &amp; Rewards
            </h1>
            <p className="mt-2 max-w-[340px] text-[14px] leading-relaxed text-ink/75">
              Current specials and your birthday treat, gathered in one place.
            </p>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-[22px] border border-coral/40 bg-peach/70 p-4"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-coral" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-ink">We couldn&apos;t load offers.</p>
              <p className="mt-0.5 text-[13px] text-ink/75">{error}</p>
              <button
                type="button"
                onClick={() => setReloadKey((value) => value + 1)}
                className="btn-quiet mt-1 -ml-2 min-h-9 px-2 text-[13px] text-ink underline decoration-coral decoration-2 underline-offset-4"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {!data && !error && (
          <div role="status" aria-label="Loading offers" className="mt-6 space-y-4">
            <div className="rounded-[30px] border border-navy/15 bg-gradient-to-br from-navy to-teal p-5">
              <div className="h-3 w-28 rounded-full bg-cream/20" />
              <div className="mt-3 h-8 w-48 rounded-full bg-cream/20" />
              <div className="mt-4 h-4 w-full rounded-full bg-cream/15" />
              <div className="mt-3 h-4 w-4/5 rounded-full bg-cream/15" />
              <div className="mt-5 h-14 w-full rounded-2xl bg-cream/15" />
            </div>
            <div className="rounded-[26px] border border-navy/10 bg-cream p-4">
              <div className="skeleton h-40 w-full rounded-[20px]" />
              <div className="skeleton mt-4 h-6 w-1/2" />
              <div className="skeleton mt-2.5 h-4 w-full" />
              <div className="skeleton mt-2 h-4 w-3/4" />
            </div>
          </div>
        )}

        {data && (
          <>
            <div className="mt-6">
              <BirthdayRewardCard profile={data.profile} />
            </div>

            <section className="rise rise-1 mt-8" aria-labelledby="offers-list-heading">
              <div className="mb-4">
                <p className="eyebrow text-coral">On right now</p>
                <h2
                  id="offers-list-heading"
                  className="mt-0.5 font-display text-[24px] font-semibold leading-tight text-ink"
                >
                  Current offers
                </h2>
              </div>

              {currentOffers.length > 0 ? (
                <div className="space-y-4">
                  {currentOffers.map((offer) => (
                    <OfferCard
                      key={offer.id}
                      offer={offer}
                      variant="full"
                      onCodeCopied={(copied) =>
                        showToast(
                          copied ? `Code ${offer.code} copied` : "Couldn't copy — long-press the code",
                          copied ? 'default' : 'alert',
                        )
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-[26px] border border-navy/10 bg-cream p-6 text-center">
                  <p className="font-display text-[21px] font-semibold text-ink">
                    No offers right now
                  </p>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink/70">
                    Check back soon — good things are always coming out of the kitchen.
                  </p>
                </div>
              )}
            </section>

            <p className="mt-6 pb-4 text-center text-[12px] leading-relaxed text-ink/60">
              Offers are for pickup orders at {`Laurino's Tavern`}. Show the code at the counter
              when you pick up.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
