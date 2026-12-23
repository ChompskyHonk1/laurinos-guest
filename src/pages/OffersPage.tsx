import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CakeSlice, CircleAlert, Gift } from 'lucide-react';
import { getBirthdayReward, getOffers, getProfile } from '../lib/api';
import type { BirthdayReward, Offer, Profile } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { PrimaryHeader } from '../components/PrimaryHeader';
import { OfferCard } from '../components/OfferCard';

interface OffersData {
  offers: Offer[];
  profile: Profile | null;
  reward: BirthdayReward | null;
}

function BirthdayRewardCard({
  profile,
  reward,
}: {
  profile: Profile | null;
  reward: BirthdayReward | null;
}) {
  const hasBirthday = Boolean(profile?.birthday);
  const monthName = reward?.monthName ?? '';

  return (
    <section
      aria-labelledby="birthday-reward-heading"
      className="rise relative overflow-hidden rounded-[30px] border border-gold/50 bg-navy p-5 text-cream shadow-card"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-gold">
            Laurino&apos;s rewards
          </p>
          <h2
            id="birthday-reward-heading"
            className="mt-1.5 font-display text-[27px] font-semibold leading-tight text-cream"
          >
            Birthday reward
          </h2>
        </div>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-gold/60 bg-cream/10 text-gold">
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
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gold px-5 text-[14px] font-black text-navy transition-[filter,transform] hover:brightness-105 active:scale-[0.985] focus-visible:outline-gold"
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
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gold px-5 text-[14px] font-black text-navy transition-[filter,transform] hover:brightness-105 active:scale-[0.985] focus-visible:outline-gold"
          >
            Add birthday in Account
          </Link>
        </>
      ) : reward?.redeemed ? (
        <>
          <p className="mt-3 text-[14px] leading-relaxed text-cream">
            {profile.firstName}, your birthday reward has already been used this year. We&apos;ll
            see you again in {monthName || 'your birthday month'} next year.
          </p>
          <p className="mt-3 text-[12px] leading-relaxed text-cream/80">
            Birthday rewards are tied to your signed-in account and limited to once per year.
          </p>
        </>
      ) : reward?.active ? (
        <>
          <p className="mt-3 text-[14px] leading-relaxed text-cream">
            Happy birthday month, {profile.firstName}! Enjoy a complimentary dessert on us during{' '}
            {monthName}. It&apos;s tied to your account — add a dessert to your order and apply it
            at checkout.
          </p>
          <Link
            to="/menu?category=desserts"
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gold px-5 text-[14px] font-black text-navy transition-[filter,transform] hover:brightness-105 active:scale-[0.985] focus-visible:outline-gold"
          >
            Pick a dessert
          </Link>
          <p className="mt-3 text-[12px] leading-relaxed text-cream/80">
            No code needed. The reward is account-bound, applied in checkout, and valid once this
            year.
          </p>
        </>
      ) : (
        <>
          <p className="mt-3 text-[14px] leading-relaxed text-cream">
            {profile.firstName}, your complimentary birthday dessert is waiting for you in{' '}
            {monthName}. It stays tied to your signed-in account.
          </p>
          <p className="mt-3 text-[12px] leading-relaxed text-cream/80">
            No code needed. During your birthday month, add a dessert to your order and apply the
            reward at checkout. Valid once per year.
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
        const [offers, profile, reward] = await Promise.all([
          getOffers(),
          getProfile(),
          getBirthdayReward(),
        ]);
        if (!active) return;
        setData({ offers, profile, reward });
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
        <section className="relative mx-[-0.25rem] mt-3 overflow-hidden rounded-[28px] border border-navy/10 bg-gold/15 p-5">
          <div className="relative">
            <p className="eyebrow text-navy/80">A little something extra</p>
            <h1 className="mt-1.5 font-display text-[32px] font-semibold leading-tight tracking-[-0.015em] text-navy">
              Offers &amp; Rewards
            </h1>
            <p className="mt-2 max-w-[340px] text-[14px] leading-relaxed text-navy/75">
              Current specials and your birthday treat, gathered in one place.
            </p>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-[22px] border border-navy/20 bg-cream p-4"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-navy" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-navy">We couldn&apos;t load offers.</p>
              <p className="mt-0.5 text-[13px] text-navy/75">{error}</p>
              <button
                type="button"
                onClick={() => setReloadKey((value) => value + 1)}
                className="btn-quiet mt-1 -ml-2 min-h-9 px-2 text-[13px] text-navy underline decoration-navy decoration-2 underline-offset-4"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {!data && !error && (
          <div role="status" aria-label="Loading offers" className="mt-6 space-y-4">
            <div className="rounded-[30px] border border-navy/15 bg-navy p-5">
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
              <BirthdayRewardCard profile={data.profile} reward={data.reward} />
            </div>

            <section className="rise rise-1 mt-8" aria-labelledby="offers-list-heading">
              <div className="mb-4">
                <p className="eyebrow text-navy/80">On right now</p>
                <h2
                  id="offers-list-heading"
                  className="mt-0.5 font-display text-[24px] font-semibold leading-tight text-navy"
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
                  <p className="font-display text-[21px] font-semibold text-navy">
                    No offers right now
                  </p>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-navy/70">
                    Check back soon — good things are always coming out of the kitchen.
                  </p>
                </div>
              )}
            </section>

            <p className="mt-6 pb-4 text-center text-[12px] leading-relaxed text-navy/60">
              Apply promo codes in the promo box at checkout. Deal days, times, and required items
              are checked automatically.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
