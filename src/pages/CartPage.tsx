import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { MAX_QUANTITY } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatMoney, formatPrice } from '../lib/format';
import { lineSummary } from '../lib/menu';
import { RESTAURANT } from '../lib/site';
import { BackHeader } from '../components/BackHeader';
import { MenuImage } from '../components/MenuImage';
import { QuantityStepper } from '../components/QuantityStepper';

export function CartPage() {
  const { lines, itemCount, subtotal, updateQuantity, removeLine } = useCart();
  const { showToast } = useToast();

  function handleRemove(lineId: string, name: string) {
    removeLine(lineId);
    showToast(`${name} removed`);
  }

  return (
    <div className="page-enter min-h-dvh pb-actionbar">
      <BackHeader
        title="Your order"
        eyebrow={`Pickup · ${RESTAURANT.city}`}
        fallbackTo="/menu"
        backLabel="Back to menu"
      />

      {lines.length === 0 ? (
        <div className="flex flex-col items-center px-5 pt-16 pb-16 text-center">
          <div className="flex size-20 items-center justify-center rounded-full border border-coral/30 bg-peach text-coral shadow-card">
            <ShoppingBag aria-hidden="true" className="size-8" strokeWidth={1.7} />
          </div>
          <h2 className="mt-6 font-display text-[28px] font-semibold leading-tight text-ink">
            Your order is empty
          </h2>
          <p className="mt-2 max-w-[280px] text-[14px] leading-relaxed text-ink/70">
            Start with a favorite from the menu — chowder, a lobster roll, or a pie from the oven.
          </p>
          <Link to="/menu" className="btn-primary mt-6 px-7">
            Browse the menu
            <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
          </Link>
        </div>
      ) : (
        <div className="px-5 pt-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] font-bold text-ink/70">
              {itemCount} {itemCount === 1 ? 'item' : 'items'} for pickup
            </p>
            <Link
              to="/menu"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-[12px] font-bold text-ink underline decoration-coral decoration-2 underline-offset-4 hover:text-ink/75"
            >
              <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.4} />
              Add more
            </Link>
          </div>

          <ul className="mt-4 space-y-3.5">
            {lines.map((line) => {
              const summary = lineSummary(line);
              return (
                <li
                  key={line.lineId}
                  className="rounded-[26px] border border-navy/10 bg-cream p-3 shadow-card"
                >
                  <div className="flex gap-3.5">
                    <MenuImage
                      src={line.imageUrl}
                      alt=""
                      name={line.name}
                      className="size-[82px] shrink-0 rounded-[20px] border-2 border-peach"
                      fallbackTextClassName="text-[12px]"
                    />
                    <div className="min-w-0 flex-1 py-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-display text-[18px] font-semibold leading-snug text-ink">
                          {line.name}
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleRemove(line.lineId, line.name)}
                          aria-label={`Remove ${line.name} from order`}
                          className="-mt-1 -mr-1 flex size-9 shrink-0 items-center justify-center rounded-full text-ink/55 transition-colors hover:bg-peach hover:text-coral active:bg-peach"
                        >
                          <Trash2 aria-hidden="true" className="size-[17px]" strokeWidth={1.9} />
                        </button>
                      </div>

                      {summary && (
                        <p className="mt-0.5 text-[12px] leading-relaxed text-ink/65">{summary}</p>
                      )}
                      {line.specialInstructions && (
                        <p className="mt-1 text-[12px] leading-relaxed text-ink/65">
                          <span className="font-bold text-ink">Note:</span>{' '}
                          {line.specialInstructions}
                        </p>
                      )}
                      {line.quantity > 1 && (
                        <p className="mt-1 text-[11px] font-bold text-ink/55">
                          {formatPrice(line.unitPrice)} each
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <QuantityStepper
                          tone="compact"
                          value={line.quantity}
                          onChange={(next) => updateQuantity(line.lineId, next)}
                          min={1}
                          max={MAX_QUANTITY}
                          label={line.name}
                        />
                        <span className="font-display text-[18px] font-semibold leading-none text-ink">
                          {formatPrice(line.lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <section className="brand-warm mt-6 rounded-[26px] border border-navy/10 p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[14px] font-bold text-ink">Subtotal</span>
              <span className="font-display text-[24px] font-semibold leading-none text-ink">
                {formatMoney(subtotal)}
              </span>
            </div>
            <div className="my-3.5 border-t border-dashed border-navy/20" />
            <div className="flex items-start gap-3">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-coral" />
              <div>
                <p className="text-[13px] font-bold text-ink">
                  Pickup at {RESTAURANT.name}, {RESTAURANT.city}
                </p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-ink/70">
                  {RESTAURANT.taxLabel} and tip are calculated at checkout.
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {lines.length > 0 && (
        <div className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-navy/10 bg-cream/95 px-5 pt-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-coral via-sun to-teal"
          />
          <Link
            to="/checkout"
            className="btn-pop btn-coral focus-visible:outline-gold"
          >
            Go to checkout
            <ArrowRight aria-hidden="true" className="size-[18px]" strokeWidth={2.2} />
          </Link>
        </div>
      )}
    </div>
  );
}
