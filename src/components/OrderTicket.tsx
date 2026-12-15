import { ArrowRight, RotateCcw } from 'lucide-react';
import type { Order } from '../lib/api';
import { formatMoney, formatOrderDate, formatPrice } from '../lib/format';
import { lineSummary, orderItemCount } from '../lib/menu';

interface OrderTicketProps {
  order: Order;
  onReorder: () => void;
}

/** The "Order again" ticket on Home. Reorder replaces the cart and opens checkout. */
export function OrderTicket({ order, onReorder }: OrderTicketProps) {
  const visibleLines = order.items.slice(0, 3);
  const extraLines = order.items.length - visibleLines.length;
  const count = orderItemCount(order);

  return (
    <article className="ticket-card [--notch-top:66%] rise rise-1 rounded-[28px] border border-gold/55 bg-cream p-6 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Your last order</p>
          <h2 className="mt-1 font-display text-[29px] font-semibold leading-tight text-navy">
            Order again
          </h2>
        </div>
        <span className="mt-1 shrink-0 rounded-full border border-gold/50 px-3 py-1 text-[11px] font-bold text-navy/85">
          {order.id}
        </span>
      </div>

      <div className="mt-5 space-y-3">
        {visibleLines.map((line, index) => {
          const summary = lineSummary(line);
          return (
            <div key={`${line.itemId}-${index}`}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-[14px] font-bold leading-snug text-navy">
                  <span className="mr-1.5 inline-block min-w-5 font-display text-[15px] font-semibold text-navy/85">
                    {line.quantity}×
                  </span>
                  {line.name}
                </p>
                <span className="shrink-0 font-display text-[15px] font-semibold text-navy">
                  {formatPrice(line.lineTotal)}
                </span>
              </div>
              {(summary || line.specialInstructions) && (
                <p className="mt-0.5 pl-[26px] text-[12px] leading-relaxed text-navy/85">
                  {[summary, line.specialInstructions].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          );
        })}
        {extraLines > 0 && (
          <p className="pl-[26px] text-[12px] font-bold text-navy/85">
            + {extraLines} more {extraLines === 1 ? 'item' : 'items'}
          </p>
        )}
      </div>

      <div className="my-4 border-t border-dashed border-gold/65" />

      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold text-navy/85">
            {formatOrderDate(order.createdAt)} · {count} {count === 1 ? 'item' : 'items'} · Pickup
          </p>
          <p className="mt-0.5 text-[13px] text-navy/85">One tap sends it straight to checkout.</p>
        </div>
        <p className="shrink-0 font-display text-[27px] font-semibold leading-none text-navy">
          {formatMoney(order.total)}
        </p>
      </div>

      <button
        type="button"
        onClick={onReorder}
        className="btn-primary mt-5 min-h-14 w-full text-[16px] focus-visible:outline-gold"
      >
        <RotateCcw aria-hidden="true" className="size-4 text-gold" strokeWidth={2.2} />
        Reorder · Go to checkout
        <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
      </button>
    </article>
  );
}
