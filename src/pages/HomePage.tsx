import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  CircleAlert,
  CupSoda,
  Fish,
  Flame,
  IceCreamBowl,
  MapPin,
  Phone,
  Pizza,
  Salad,
  Sandwich,
  Soup,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { getMenu, getOffers, getOrderHistory, getProfile } from '../lib/api';
import type { Category, Offer, Order, Profile } from '../lib/api';
import { categoryAccent } from '../lib/brand';
import { useCart } from '../context/CartContext';
import { getGreeting } from '../lib/format';
import { RESTAURANT } from '../lib/site';
import { PrimaryHeader } from '../components/PrimaryHeader';
import { PastOrdersDeck } from '../components/PastOrdersDeck';
import { OfferCard } from '../components/OfferCard';

interface HomeData {
  profile: Profile | null;
  orders: Order[];
  offers: Offer[];
  categories: Category[];
}

const CATEGORY_ICONS: Record<string, typeof Flame> = {
  appetizers: Flame,
  'soups-salads': Soup,
  handhelds: Sandwich,
  'sandwiches-more': UtensilsCrossed,
  'fried-plates': Fish,
  entrees: UtensilsCrossed,
  pizzas: Pizza,
  sides: Salad,
  desserts: IceCreamBowl,
  drinks: CupSoda,
};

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
        const [profile, orders, offers, menu] = await Promise.all([
          getProfile(),
          getOrderHistory(),
          getOffers(),
          getMenu(),
        ]);
        if (!active) return;
        setData({ profile, orders, offers, categories: menu.categories });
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
  const heroEyebrow = firstName ? `${greeting}, ${firstName}` : greeting;
  const now = Date.now();
  const currentOffers =
    data?.offers.filter((offer) => new Date(offer.expiresAt).getTime() > now).slice(0, 4) ?? [];

  function handleReorder(order: Order) {
    replaceWithOrder(order);
    navigate('/checkout');
  }

  return (
    <div className="page-enter pb-tabbar">
      <PrimaryHeader size="md" caption="Brewster, Massachusetts" />

      <div className="px-5">
        <section className="brand-hero relative overflow-hidden rounded-[32px] p-6 text-cream shadow-float">
          <div className="relative z-10">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-cream/12 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-sunshine">
              <Sparkles aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
              {heroEyebrow}
            </p>
            <h1 className="mt-3 max-w-[320px] font-display text-[34px] font-semibold leading-[1.08] tracking-[-0.015em] text-cream">
              What sounds good {timeWord}?
            </h1>
            <p className="mt-2.5 max-w-[325px] text-[14px] leading-relaxed text-cream/85">
              Cape Cod seafood, hand-tossed pizza, and tavern favorites — made fresh for pickup.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/12 px-3 py-1.5 text-[11px] font-bold text-cream">
                <MapPin aria-hidden="true" className="size-3.5 text-sunshine" strokeWidth={2.2} />
                Pickup · {RESTAURANT.city}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sunshine px-3 py-1.5 text-[11px] font-black text-ink">
                Made fresh to order
              </span>
            </div>

            <button
              type="button"
              onClick={() => navigate('/menu')}
              className="btn-gold mt-5 min-h-14 w-full text-[17px]"
            >
              <UtensilsCrossed aria-hidden="true" className="size-[18px]" strokeWidth={2.2} />
              Start an order
              <ArrowRight aria-hidden="true" className="size-[18px]" strokeWidth={2.3} />
            </button>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-[22px] border border-burnt/45 bg-peach/70 p-4"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-coral" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-ink">We couldn&apos;t load your home screen.</p>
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
          <div className="mt-7 space-y-4" aria-label="Loading your usual" role="status">
            {[0, 1].map((placeholder) => (
              <div
                key={placeholder}
                className="rounded-[28px] border border-navy/10 bg-cream p-5 shadow-card"
              >
                <div className="skeleton h-5 w-24" />
                <div className="skeleton mt-3 h-8 w-2/3" />
                <div className="skeleton mt-5 h-16 w-full rounded-2xl" />
                <div className="skeleton mt-2.5 h-16 w-full rounded-2xl" />
                <div className="skeleton mt-5 h-14 w-full rounded-full" />
              </div>
            ))}
          </div>
        )}

        {data && (
          <>
            <section className="rise rise-1 mt-8" aria-labelledby="past-orders-heading">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <p className="eyebrow text-coral">One tap away</p>
                  <h2
                    id="past-orders-heading"
                    className="mt-0.5 font-display text-[26px] font-semibold leading-tight text-ink"
                  >
                    Past orders
                  </h2>
                </div>
                {data.orders.length > 0 && (
                  <span className="shrink-0 rounded-full bg-peach px-3 py-1 pb-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-coral">
                    Swipe the deck
                  </span>
                )}
              </div>

              {data.orders.length > 0 ? (
                <PastOrdersDeck orders={data.orders} onReorder={handleReorder} />
              ) : (
                <div className="brand-warm relative overflow-hidden rounded-[28px] border border-navy/10 p-6">
                  <p className="eyebrow text-coral">Welcome in</p>
                  <h2 className="mt-1 font-display text-[27px] font-semibold leading-tight text-ink">
                    Your first order is waiting
                  </h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink/75">
                    Start with a bowl of chowder, a lobster roll, or a pie from the oven.
                  </p>
                  <Link to="/menu" className="btn-primary mt-5 px-6">
                    Browse the menu
                    <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
                  </Link>
                </div>
              )}
            </section>

            {data.categories.length > 0 && (
              <section className="rise rise-2 mt-7" aria-labelledby="cravings-heading">
                <div className="mb-3 flex items-end justify-between gap-3">
                  <div>
                    <p className="eyebrow text-teal">Pick a craving</p>
                    <h2
                      id="cravings-heading"
                      className="mt-0.5 font-display text-[24px] font-semibold leading-tight text-ink"
                    >
                      Browse the menu
                    </h2>
                  </div>
                  <Link
                    to="/menu"
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-lg pb-1 text-[13px] font-bold text-ink underline decoration-teal decoration-2 underline-offset-4 hover:text-ink/80"
                  >
                    Full menu
                    <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2.3} />
                  </Link>
                </div>

                <div className="no-scrollbar -mx-5 flex snap-x gap-2.5 overflow-x-auto px-5 pt-1 pb-3">
                  {data.categories.map((category) => {
                    const accent = categoryAccent(category.id);
                    const Icon = CATEGORY_ICONS[category.id] ?? UtensilsCrossed;
                    return (
                      <Link
                        key={category.id}
                        to={`/menu?category=${category.id}`}
                        className={`flex w-[116px] shrink-0 snap-start flex-col gap-2 rounded-[22px] border ${accent.border} ${accent.soft} p-3 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]`}
                      >
                        <span
                          className={`flex size-9 items-center justify-center rounded-full bg-cream/85 ${accent.text}`}
                        >
                          <Icon aria-hidden="true" className="size-[18px]" strokeWidth={2} />
                        </span>
                        <span className="text-[12.5px] font-bold leading-tight text-ink">
                          {category.name}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="rise rise-3 mt-6" aria-labelledby="home-offers-heading">
              <div className="mb-3.5 flex items-end justify-between gap-3">
                <div>
                  <p className="eyebrow text-berry">On right now</p>
                  <h2
                    id="home-offers-heading"
                    className="mt-0.5 font-display text-[24px] font-semibold leading-tight text-ink"
                  >
                    Current offers
                  </h2>
                </div>
                <Link
                  to="/offers"
                  className="shrink-0 rounded-lg pb-1 text-[13px] font-bold text-ink underline decoration-berry decoration-2 underline-offset-4 hover:text-ink/80"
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
                <p className="rounded-[22px] border border-navy/10 bg-cream p-4 text-[14px] text-ink/75">
                  No offers right now. Check back soon for something good.
                </p>
              )}
            </section>

            <footer className="mt-6 flex flex-col items-center gap-2 rounded-[26px] bg-navy p-5 text-center">
              <p className="inline-flex items-center gap-1.5 text-[12px] font-bold text-cream/90">
                <MapPin aria-hidden="true" className="size-3.5 text-sunshine" />
                Pickup at {RESTAURANT.name}, {RESTAURANT.city}
              </p>
              <a
                href={RESTAURANT.phoneHref}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold text-cream underline decoration-sunshine decoration-2 underline-offset-4 hover:text-sunshine"
              >
                <Phone aria-hidden="true" className="size-3.5 text-sunshine" />
                Questions? Call {RESTAURANT.phone}
              </a>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
