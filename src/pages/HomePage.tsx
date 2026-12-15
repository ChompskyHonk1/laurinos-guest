import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CircleAlert, MapPin, Phone, UtensilsCrossed } from 'lucide-react';
import { getOffers, getOrderHistory, getProfile } from '../lib/api';
import type { Offer, Order, Profile } from '../lib/api';
import { useCart } from '../context/CartContext';
import { getGreeting } from '../lib/format';
import { RESTAURANT } from '../lib/site';
import { PrimaryHeader } from '../components/PrimaryHeader';
import { OrderTicket } from '../components/OrderTicket';
import { OfferCard } from '../components/OfferCard';

interface HomeData {
  profile: Profile | null;
  orders: Order[];
  offers: Offer[];
}

export function HomePage() {
  const navigate = useNavigate();
  const { replaceWithOrder } = useCart();
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    (async () => {
      try {
        const [profile, orders, offers] = await Promise.all([
          getProfile(),
          getOrderHistory(),
          getOffers(),
        ]);
        if (!active) return;
        setData({ profile, orders, offers });
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : 'We could not load the home screen.');
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const greeting = getGreeting();
  const timeWord =
    greeting === 'Good morning'
      ? 'this morning'
      : greeting === 'Good afternoon'
        ? 'this afternoon'
        : 'tonight';
  const firstName = data?.profile?.firstName?.trim();
  const heading = firstName
    ? `What sounds good ${timeWord}, ${firstName}?`
    : `What sounds good ${timeWord}?`;

  const lastOrder = data?.orders[0] ?? null;
  const now = Date.now();
  const currentOffers =
    data?.offers.filter((offer) => new Date(offer.expiresAt).getTime() > now).slice(0, 4) ?? [];

  function handleReorder() {
    if (!lastOrder) return;
    replaceWithOrder(lastOrder);
    navigate('/checkout');
  }

  return (
    <div className="page-enter pb-tabbar">
      <PrimaryHeader size="md" caption="Brewster, Massachusetts" />

      <div className="px-5">
        <section className="rise pt-4">
          <p className="eyebrow">{greeting}</p>
          <h1 className="mt-2 max-w-[370px] font-display text-[32px] font-medium leading-[1.15] tracking-[-0.01em] text-navy">
            {heading}
          </h1>
          <p className="mt-2.5 max-w-[345px] text-[14px] leading-relaxed text-navy/85">
            Cape Cod seafood, hand-tossed pizza, and tavern favorites — made to order for pickup.
          </p>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-[22px] border border-burnt/45 bg-burnt/[0.05] p-4"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-burnt" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-navy">We couldn&apos;t load your home screen.</p>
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

        {!data && !error && (
          <div className="mt-7" aria-label="Loading your usual" role="status">
            <div className="rounded-[28px] border border-gold/40 bg-cream p-6">
              <div className="skeleton h-3 w-24" />
              <div className="skeleton mt-3 h-8 w-40" />
              <div className="skeleton mt-6 h-4 w-full" />
              <div className="skeleton mt-3 h-4 w-4/5" />
              <div className="skeleton mt-3 h-4 w-3/5" />
              <div className="skeleton mt-6 h-13 w-full rounded-full" />
            </div>
          </div>
        )}

        {data && (
          <>
            {lastOrder ? (
              <section className="mt-7" aria-label="Order again">
                <OrderTicket order={lastOrder} onReorder={handleReorder} />
              </section>
            ) : (
              <section className="rise rise-1 mt-7 rounded-[28px] border border-gold/50 bg-cream p-6 shadow-card">
                <p className="eyebrow">Welcome in</p>
                <h2 className="mt-1 font-display text-[27px] font-semibold leading-tight text-navy">
                  Your first order is waiting
                </h2>
                <p className="mt-2 text-[14px] leading-relaxed text-navy/85">
                  Start with a bowl of chowder, a lobster roll, or a pie from the oven.
                </p>
              </section>
            )}

            <section className="rise rise-2 mt-8" aria-labelledby="home-offers-heading">
              <div className="mb-3.5 flex items-end justify-between gap-3">
                <div>
                  <p className="eyebrow">On right now</p>
                  <h2
                    id="home-offers-heading"
                    className="mt-0.5 font-display text-[24px] font-semibold leading-tight text-navy"
                  >
                    Current offers
                  </h2>
                </div>
                <Link
                  to="/offers"
                  className="shrink-0 rounded-lg pb-1 text-[13px] font-bold text-navy underline decoration-gold decoration-2 underline-offset-4 hover:text-navy/85"
                >
                  See all
                </Link>
              </div>

              {currentOffers.length > 0 ? (
                <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-5 pt-1 pb-4">
                  {currentOffers.map((offer) => (
                    <OfferCard key={offer.id} offer={offer} />
                  ))}
                  <span aria-hidden="true" className="w-1.5 shrink-0" />
                </div>
              ) : (
                <p className="rounded-[22px] border border-gold/40 bg-cream p-4 text-[14px] text-navy/85">
                  No offers right now. Check back soon for something good.
                </p>
              )}
            </section>

            <section className="rise rise-3 mt-6">
              <button
                type="button"
                onClick={() => navigate('/menu')}
                className="btn-gold min-h-14 w-full"
              >
                <UtensilsCrossed aria-hidden="true" className="size-[18px]" strokeWidth={2.1} />
                Start an order
                <ArrowRight aria-hidden="true" className="size-[18px]" strokeWidth={2.2} />
              </button>
            </section>

            <footer className="mt-8 flex flex-col items-center gap-2 pb-4 text-center">
              <p className="inline-flex items-center gap-1.5 text-[12px] font-bold text-navy/85">
                <MapPin aria-hidden="true" className="size-3.5 text-navy/85" />
                Pickup at {RESTAURANT.name}, {RESTAURANT.city}
              </p>
              <a
                href={RESTAURANT.phoneHref}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold text-navy/85 underline decoration-gold decoration-2 underline-offset-4 hover:text-navy"
              >
                <Phone aria-hidden="true" className="size-3.5 text-navy/85" />
                Questions? Call {RESTAURANT.phone}
              </a>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
