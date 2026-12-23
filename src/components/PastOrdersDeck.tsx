import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import type { Order } from '../lib/api';
import { DECK_ACCENTS, DECK_BARS } from '../lib/brand';
import { formatMoney, formatOrderDate, formatPrice, pluralize } from '../lib/format';
import { lineSummary, orderItemCount } from '../lib/menu';
import { MenuImage } from './MenuImage';

interface PastOrdersDeckProps {
  orders: Order[];
  onReorder: (order: Order) => void;
}

/** Swipeable stack of past orders. Each dish keeps its photo so it is easy to spot. */
export function PastOrdersDeck({ orders, onReorder }: PastOrdersDeckProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const multiple = orders.length > 1;

  function scrollToOrder(index: number) {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(orders.length - 1, index));
    const card = track.children[clamped] as HTMLElement | undefined;
    if (!card) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({
      left: card.offsetLeft - 20,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }

  function handleScroll() {
    const track = trackRef.current;
    if (!track) return;
    const trackLeft = track.getBoundingClientRect().left + 20;
    let closest = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < track.children.length; index += 1) {
      const child = track.children[index] as HTMLElement;
      const distance = Math.abs(child.getBoundingClientRect().left - trackLeft);
      if (distance < closestDistance) {
        closestDistance = distance;
        closest = index;
      }
    }
    setActiveIndex((current) => (current === closest ? current : closest));
  }

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Past orders"
      className="relative"
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="no-scrollbar relative -mx-5 flex snap-x snap-mandatory scroll-pl-5 gap-3.5 overflow-x-auto px-5 pt-1 pb-3"
      >
        {orders.map((order, index) => {
          const accent = DECK_ACCENTS[index % DECK_ACCENTS.length];
          const bar = DECK_BARS[index % DECK_BARS.length];
          const visibleLines = order.items.slice(0, 4);
          const extraLines = order.items.length - visibleLines.length;
          const count = orderItemCount(order);
          const headline = order.items[0]?.name
            ? order.items.length > 1
              ? `${order.items[0].name} & more`
              : order.items[0].name
            : `Order ${order.id}`;

          return (
            <article
              key={order.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`Order ${order.id}`}
              className="relative w-[86%] max-w-[384px] shrink-0 snap-start overflow-hidden rounded-[30px] border border-navy/10 bg-cream p-4 shadow-card"
            >
              <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-2 ${bar}`} />

              <div className="flex items-center justify-between gap-2 pt-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full ${accent.soft} ${accent.text} px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em]`}
                >
                  <RotateCcw aria-hidden="true" className="size-3.5" strokeWidth={2.3} />
                  Order again
                </span>
                <Link
                  to={`/orders/${order.id}`}
                  className="inline-flex min-h-8 shrink-0 items-center gap-0.5 rounded-full px-2 text-[11px] font-bold text-navy/60 transition-colors hover:bg-navy/[0.05] hover:text-navy"
                >
                  {order.id}
                  <ChevronRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
                </Link>
              </div>

              <div className="mt-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-navy/55">
                    {formatOrderDate(order.createdAt)} · Pickup
                  </p>
                  <h3 className="mt-1 font-display text-[23px] font-semibold leading-tight text-navy">
                    {headline}
                  </h3>
                </div>
                <span
                  className={`mt-0.5 shrink-0 rounded-full ${accent.soft} ${accent.text} px-2.5 py-1 text-[11px] font-black`}
                >
                  {count} {pluralize(count, 'item')}
                </span>
              </div>

              <ul className="mt-3.5 space-y-2">
                {visibleLines.map((line, lineIndex) => {
                  const summary = lineSummary(line);
                  const detail = [summary, line.specialInstructions].filter(Boolean).join(' · ');
                  return (
                    <li key={`${line.itemId}-${lineIndex}`}>
                      <Link
                        to={`/menu/${line.itemId}`}
                        state={{ fromMenu: false }}
                        className="group flex items-center gap-3 rounded-2xl border border-navy/[0.08] bg-cream p-2 pr-3 transition-[border-color,background-color,transform] duration-150 hover:border-navy/20 hover:bg-cream active:scale-[0.99]"
                      >
                        <span className="relative shrink-0">
                          <MenuImage
                            src={line.imageUrl}
                            alt=""
                            name={line.name}
                            className="size-[54px] rounded-[14px] border border-navy/10"
                            fallbackTextClassName="text-[10px]"
                          />
                          {line.quantity > 1 && (
                            <span
                              className={`absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full ${accent.solid} ${accent.onSolid} px-1 text-[10px] font-black leading-5 ring-2 ring-cream`}
                            >
                              {line.quantity}×
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-bold leading-snug text-navy">
                            {line.name}
                          </span>
                          <span className="mt-0.5 block truncate text-[11.5px] leading-snug text-navy/60">
                            {detail || 'Tap to customize'}
                          </span>
                        </span>
                        <span className="shrink-0 font-display text-[14px] font-semibold text-navy">
                          {formatPrice(line.lineTotal)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {extraLines > 0 && (
                <p className="mt-2 pl-1 text-[11.5px] font-bold text-navy/60">
                  + {extraLines} more {pluralize(extraLines, 'item')}
                </p>
              )}

              <div className="mt-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-navy/55">
                    Order total
                  </p>
                  <p className="mt-0.5 font-display text-[27px] font-semibold leading-none text-navy">
                    {formatMoney(order.total)}
                  </p>
                </div>
                <p className="max-w-[150px] pb-0.5 text-right text-[11px] leading-snug text-navy/55">
                  Tap a dish to tweak it, or reorder the whole ticket.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onReorder(order)}
                aria-label={`Reorder order ${order.id} and go to checkout`}
                className={`btn-pop mt-4 whitespace-nowrap text-[15px] ${accent.solid} ${accent.onSolid}`}
              >
                <RotateCcw aria-hidden="true" className="size-4" strokeWidth={2.3} />
                Reorder · Checkout
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.3} />
              </button>
            </article>
          );
        })}
      </div>

      {multiple && (
        <div className="mt-1.5 flex items-center justify-between gap-3 px-0.5">
          <div className="flex items-center gap-1.5" role="group" aria-label="Choose past order">
            {orders.map((order, index) => {
              const accent = DECK_ACCENTS[index % DECK_ACCENTS.length];
              const isActive = index === activeIndex;
              return (
                <button
                  key={order.id}
                  type="button"
                  aria-current={isActive ? 'true' : undefined}
                  aria-label={`Show order ${order.id}`}
                  onClick={() => scrollToOrder(index)}
                  className={[
                    'h-10 rounded-full p-0 transition-[width] duration-200',
                    'min-w-6',
                  ].join(' ')}
                >
                  <span
                    aria-hidden="true"
                    className={`block h-2 rounded-full transition-all duration-200 ${
                      isActive ? `w-7 ${accent.solid}` : 'w-2 bg-navy/20'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.14em] text-navy/55">
              Swipe
            </span>
            <button
              type="button"
              onClick={() => scrollToOrder(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Previous order"
              className="flex size-9 items-center justify-center rounded-full border border-navy/15 bg-cream text-navy transition-colors hover:bg-gold/15 disabled:opacity-35"
            >
              <ChevronLeft aria-hidden="true" className="size-4" strokeWidth={2.3} />
            </button>
            <button
              type="button"
              onClick={() => scrollToOrder(activeIndex + 1)}
              disabled={activeIndex === orders.length - 1}
              aria-label="Next order"
              className="flex size-9 items-center justify-center rounded-full border border-navy/15 bg-cream text-navy transition-colors hover:bg-gold/15 disabled:opacity-35"
            >
              <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2.3} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
