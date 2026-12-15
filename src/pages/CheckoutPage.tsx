import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CircleAlert,
  Clock,
  CreditCard,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import { quoteOrder, submitOrder } from '../lib/api';
import type { OrderQuote } from '../lib/api';
import { useCart } from '../context/CartContext';
import {
  formatMoney,
  formatPrice,
  parseDollarsToCents,
  pluralize,
} from '../lib/format';
import { lineSummary } from '../lib/menu';
import { buildPickupOptions } from '../lib/pickup';
import type { PickupSlot } from '../lib/pickup';
import { RESTAURANT } from '../lib/site';
import { BackHeader } from '../components/BackHeader';
import { MenuImage } from '../components/MenuImage';

type TipMode = 'none' | '15' | '20' | '25' | 'custom';

const TIP_OPTIONS: Array<{ id: TipMode; label: string }> = [
  { id: 'none', label: 'No tip' },
  { id: '15', label: '15%' },
  { id: '20', label: '20%' },
  { id: '25', label: '25%' },
  { id: 'custom', label: 'Custom' },
];

// In production this comes from the mounted Clover card form in #payment-form.
const DEMO_PAYMENT_TOKEN = 'mock_payment_token';
const MAX_CUSTOM_TIP_CENTS = 100_000; // $1,000

export function CheckoutPage() {
  const navigate = useNavigate();
  const { lines, itemCount, subtotal, clearCart, getCartRequest } = useCart();

  const pickupOptions = useMemo(() => buildPickupOptions(), []);
  const allPickups = useMemo<PickupSlot[]>(
    () => [pickupOptions.asap, ...pickupOptions.slots],
    [pickupOptions],
  );
  const [selectedPickupId, setSelectedPickupId] = useState<string>(pickupOptions.asap.id);
  const selectedPickup =
    allPickups.find((option) => option.id === selectedPickupId) ?? pickupOptions.asap;

  const [tipMode, setTipMode] = useState<TipMode>('20');
  const [customTipInput, setCustomTipInput] = useState('');

  const customParsed = tipMode === 'custom' ? parseDollarsToCents(customTipInput) : 0;
  const customTipError =
    tipMode !== 'custom'
      ? null
      : customParsed === null
        ? 'Enter a valid dollar amount.'
        : customParsed > MAX_CUSTOM_TIP_CENTS
          ? 'Tip must be $1,000 or less.'
          : null;

  const tipCents = useMemo(() => {
    if (tipMode === 'none') return 0;
    if (tipMode === 'custom') {
      return customParsed !== null && customParsed <= MAX_CUSTOM_TIP_CENTS ? customParsed : 0;
    }
    return Math.round((subtotal * Number(tipMode)) / 100);
  }, [tipMode, customParsed, subtotal]);

  const [quote, setQuote] = useState<OrderQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (lines.length === 0) {
      setQuote(null);
      setQuoting(false);
      setQuoteError(null);
      return;
    }

    let cancelled = false;
    setQuoting(true);
    setQuoteError(null);
    setSubmitError(null);

    const timer = window.setTimeout(async () => {
      try {
        const nextQuote = await quoteOrder(getCartRequest(), tipCents);
        if (cancelled) return;
        setQuote(nextQuote);
        setQuoteError(null);
      } catch (caught) {
        if (cancelled) return;
        setQuote(null);
        setQuoteError(
          caught instanceof Error ? caught.message : 'We could not price your order.',
        );
      } finally {
        if (!cancelled) setQuoting(false);
      }
    }, 160);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [lines, tipCents, getCartRequest]);

  function handleCustomTipChange(value: string) {
    // Digits plus an optional decimal and up to two cents.
    if (!value.startsWith('.') && /^\d{0,5}(\.\d{0,2})?$/.test(value)) {
      setCustomTipInput(value);
    }
  }

  async function handlePlaceOrder() {
    if (submitting || quoting || !quote || quoteError || customTipError || lines.length === 0) {
      return;
    }
    const now = new Date();
    const pickupIso = selectedPickup.isAsap
      ? new Date(now.getTime() + 20 * 60_000).toISOString()
      : selectedPickup.iso;
    if (!selectedPickup.isAsap && new Date(selectedPickup.iso).getTime() < now.getTime() - 30_000) {
      setSubmitError('That pickup time has passed. Choose a new time.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await submitOrder(
        getCartRequest(),
        pickupIso,
        tipCents,
        DEMO_PAYMENT_TOKEN,
      );
      clearCart();
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (caught) {
      setSubmitError(
        caught instanceof Error
          ? caught.message
          : 'We could not place your order. Please try again.',
      );
      setSubmitting(false);
    }
  }

  const canPlaceOrder =
    !submitting &&
    !quoting &&
    Boolean(quote) &&
    !quoteError &&
    !customTipError &&
    lines.length > 0;

  const buttonDisabled = submitting || quoting || !canPlaceOrder;

  return (
    <div className="page-enter min-h-dvh pb-actionbar">
      <BackHeader
        title="Checkout"
        eyebrow={`Pickup · ${RESTAURANT.city}`}
        backTo="/cart"
        backLabel="Back to cart"
      />

      {lines.length === 0 ? (
        <div className="flex flex-col items-center px-5 pt-16 pb-16 text-center">
          <div className="flex size-20 items-center justify-center rounded-full border border-gold/55 bg-cream text-navy shadow-card">
            <LockKeyhole aria-hidden="true" className="size-7" strokeWidth={1.7} />
          </div>
          <h2 className="mt-6 font-display text-[28px] font-semibold leading-tight text-navy">
            Nothing to check out yet
          </h2>
          <p className="mt-2 max-w-[280px] text-[14px] leading-relaxed text-navy/85">
            Add a few tavern favorites to your order and we&apos;ll have them ready for pickup.
          </p>
          <Link to="/menu" className="btn-primary mt-6 px-7">
            Browse the menu
          </Link>
        </div>
      ) : (
        <div className="px-5 pt-5">
          {/* Order review */}
          <section
            aria-labelledby="checkout-order-heading"
            className="rounded-[26px] border border-navy/10 bg-cream p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow text-[10px]">Order review</p>
                <h2
                  id="checkout-order-heading"
                  className="mt-0.5 font-display text-[22px] font-semibold leading-tight text-ink"
                >
                  Your order
                </h2>
              </div>
              <Link
                to="/cart"
                className="inline-flex min-h-9 items-center rounded-full px-2 text-[12px] font-bold text-ink underline decoration-coral decoration-2 underline-offset-4 hover:text-ink/75"
              >
                Edit
              </Link>
            </div>

            <ul className="mt-4 space-y-2.5">
              {lines.map((line) => {
                const summary = lineSummary(line);
                return (
                  <li
                    key={line.lineId}
                    className="flex items-center gap-3 rounded-2xl border border-navy/[0.08] bg-white/70 p-2 pr-3"
                  >
                    <span className="relative shrink-0">
                      <MenuImage
                        src={line.imageUrl}
                        alt=""
                        name={line.name}
                        className="size-[50px] rounded-[14px] border border-ink/10"
                        fallbackTextClassName="text-[9px]"
                      />
                      {line.quantity > 1 && (
                        <span className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-black leading-5 text-cream ring-2 ring-cream">
                          {line.quantity}×
                        </span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold leading-snug text-ink">{line.name}</p>
                      {summary && (
                        <p className="mt-0.5 text-[11.5px] leading-snug text-ink/60">{summary}</p>
                      )}
                      {line.specialInstructions && (
                        <p className="mt-0.5 text-[11.5px] leading-snug text-ink/60">
                          Note: {line.specialInstructions}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-display text-[15px] font-semibold leading-snug text-ink">
                      {formatPrice(line.lineTotal)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Pickup time */}
          <section aria-labelledby="pickup-heading" className="mt-7">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Pickup time</p>
                <h2
                  id="pickup-heading"
                  className="mt-0.5 font-display text-[23px] font-semibold leading-tight text-navy"
                >
                  When should we have it ready?
                </h2>
              </div>
            </div>

            <button
              type="button"
              aria-pressed={selectedPickup.isAsap}
              onClick={() => setSelectedPickupId(pickupOptions.asap.id)}
              className={[
                'mt-4 flex min-h-16 w-full items-center gap-3.5 rounded-2xl border px-4 py-3 text-left transition-[border-color,background-color] duration-150',
                selectedPickup.isAsap
                  ? 'border-navy bg-navy/[0.055]'
                  : 'border-gold/45 bg-cream hover:border-gold',
              ].join(' ')}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold/55 bg-cream text-navy">
                <Clock aria-hidden="true" className="size-[18px]" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[18px] font-semibold leading-tight text-navy">
                  ASAP
                </span>
                <span className="mt-0.5 block text-[12px] leading-relaxed text-navy/85">
                  Ready in about 20 minutes
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-navy/85">
                  Around
                </span>
                <span className="block font-display text-[15px] font-semibold text-navy">
                  {pickupOptions.asap.dayLabel}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`size-4 shrink-0 rounded-full border-2 ${
                  selectedPickup.isAsap ? 'border-navy bg-navy' : 'border-gold/70 bg-cream'
                }`}
              />
            </button>

            <div className="mt-4 flex items-baseline justify-between gap-3">
              <p className="text-[12px] font-bold text-navy/85">Or choose a 15-minute slot</p>
              {!selectedPickup.isAsap && (
                <p className="text-[12px] font-bold text-navy">
                  {selectedPickup.dayLabel} at {selectedPickup.label}
                </p>
              )}
            </div>
            <div
              role="group"
              aria-label="Scheduled pickup times"
              className="no-scrollbar -mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5 pb-2"
            >
              {pickupOptions.slots.map((slot) => {
                const selected = slot.id === selectedPickupId;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedPickupId(slot.id)}
                    className={[
                      'min-h-14 min-w-[84px] shrink-0 rounded-2xl border px-3 py-2 text-center transition-[border-color,background-color] duration-150',
                      selected
                        ? 'border-navy bg-navy text-cream'
                        : 'border-gold/45 bg-cream text-navy hover:border-gold',
                    ].join(' ')}
                  >
                    <span
                      className={`block text-[10px] font-bold uppercase tracking-[0.12em] ${
                        selected ? 'text-cream/90' : 'text-navy/85'
                      }`}
                    >
                      {slot.dayLabel}
                    </span>
                    <span className="mt-0.5 block font-display text-[16px] font-semibold leading-tight whitespace-nowrap">
                      {slot.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Tip */}
          <section aria-labelledby="tip-heading" className="mt-7">
            <p className="eyebrow">Tip</p>
            <h2
              id="tip-heading"
              className="mt-0.5 font-display text-[23px] font-semibold leading-tight text-navy"
            >
              Add a tip for the crew
            </h2>

            <div className="mt-4 grid grid-cols-5 gap-2" role="group" aria-labelledby="tip-heading">
              {TIP_OPTIONS.map((option) => {
                const selected = tipMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTipMode(option.id)}
                    className={[
                      'min-h-11 rounded-full border px-1 text-[11px] font-bold transition-colors duration-150 sm:text-[12px]',
                      selected
                        ? 'border-navy bg-navy text-cream'
                        : 'border-gold/45 bg-cream text-navy/85 hover:border-gold hover:text-navy',
                    ].join(' ')}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            {tipMode === 'custom' ? (
              <div className="mt-4">
                <label htmlFor="custom-tip" className="field-label">
                  Custom tip amount
                </label>
                <div className="relative max-w-[200px]">
                  <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-display text-[16px] font-semibold text-navy/85">
                    $
                  </span>
                  <input
                    id="custom-tip"
                    name="custom-tip"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0.00"
                    value={customTipInput}
                    onChange={(event) => handleCustomTipChange(event.target.value)}
                    aria-invalid={Boolean(customTipError)}
                    aria-describedby={customTipError ? 'custom-tip-error' : undefined}
                    className="field-input pl-8 font-display text-[17px] font-semibold"
                  />
                </div>
                {customTipError && (
                  <p
                    id="custom-tip-error"
                    role="alert"
                    className="mt-2 flex items-center gap-1.5 text-[12px] font-bold text-navy/85"
                  >
                    <CircleAlert aria-hidden="true" className="size-3.5 shrink-0 text-burnt" />
                    {customTipError}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2.5 text-[12px] font-bold text-navy/85">
                {tipMode === 'none'
                  ? 'No tip added.'
                  : `${tipMode}% of subtotal · ${formatMoney(tipCents)}`}
              </p>
            )}
          </section>

          {/* Payment placeholder */}
          <section aria-labelledby="payment-heading" className="mt-7">
            <p className="eyebrow">Payment</p>
            <h2
              id="payment-heading"
              className="mt-0.5 font-display text-[23px] font-semibold leading-tight text-navy"
            >
              Card details
            </h2>

            <div className="mt-4 rounded-[24px] border border-gold/45 bg-cream p-4 shadow-card">
              {/* Clover's card form mounts into this empty node later. */}
              <div
                id="payment-form"
                className="min-h-14 rounded-2xl border border-dashed border-gold/60"
                aria-label="Payment form placeholder"
              />
              <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-navy/85">
                <CreditCard aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy/85" />
                <span>
                  Secure card entry mounts here. Demo checkout places your order with a test
                  payment token.
                </span>
              </p>
            </div>
          </section>

          {/* Totals */}
          <section
            aria-labelledby="totals-heading"
            className="brand-warm mt-7 rounded-[26px] border border-navy/10 p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="totals-heading"
                className="font-display text-[21px] font-semibold leading-tight text-ink"
              >
                Totals
              </h2>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink/65">
                <ShieldCheck aria-hidden="true" className="size-3.5 text-teal" />
                {itemCount} {pluralize(itemCount, 'item')}
              </span>
            </div>

            <div
              aria-busy={quoting}
              className={`mt-4 space-y-2.5 transition-opacity duration-150 ${
                quoting ? 'opacity-55' : 'opacity-100'
              }`}
            >
              {quote ? (
                <>
                  <div className="flex items-center justify-between gap-3 text-[14px]">
                    <span className="text-ink/70">Subtotal</span>
                    <span className="font-bold text-ink">{formatMoney(quote.subtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-[14px]">
                    <span className="text-ink/70">
                      Tax <span className="text-[12px] text-ink/60">({RESTAURANT.taxLabel})</span>
                    </span>
                    <span className="font-bold text-ink">{formatMoney(quote.tax)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-[14px]">
                    <span className="text-ink/70">
                      Tip
                      {tipMode !== 'none' && tipMode !== 'custom' ? ` (${tipMode}%)` : ''}
                    </span>
                    <span className="font-bold text-ink">{formatMoney(quote.tip)}</span>
                  </div>
                  <div className="border-t border-dashed border-navy/20 pt-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-display text-[21px] font-semibold text-ink">Total</span>
                      <span className="font-display text-[26px] font-semibold leading-none text-ink">
                        {formatMoney(quote.total)}
                      </span>
                    </div>
                  </div>
                </>
              ) : quoteError ? null : (
                <>
                  <div className="skeleton h-4 w-full" />
                  <div className="skeleton h-4 w-full" />
                  <div className="skeleton h-4 w-4/5" />
                  <div className="skeleton mt-4 h-7 w-1/2" />
                </>
              )}
            </div>

            {quoteError && (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-2xl border border-burnt/45 bg-burnt/[0.05] p-3 text-[13px] font-bold leading-relaxed text-navy"
              >
                <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-burnt" />
                {quoteError}
              </p>
            )}
          </section>

          {submitError && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-[20px] border border-burnt/45 bg-burnt/[0.05] p-4 text-[13px] font-bold leading-relaxed text-navy"
            >
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-burnt" />
              {submitError}
            </p>
          )}

          <p className="mt-4 flex items-center justify-center gap-2 text-center text-[12px] text-navy/85">
            <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" />
            Pickup only · {RESTAURANT.name}, {RESTAURANT.city}
          </p>
        </div>
      )}

      {lines.length > 0 && (
        <div className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-navy/10 bg-cream/95 px-5 pt-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-coral via-sun to-teal"
          />
          <button
            type="button"
            onClick={handlePlaceOrder}
            disabled={buttonDisabled}
            className="btn-pop btn-coral focus-visible:outline-gold"
          >
            {submitting ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="size-[18px] animate-spin text-cream"
                  strokeWidth={2.2}
                />
                Placing order…
              </>
            ) : quote && !quoting ? (
              <>
                <span>Place order</span>
                <span aria-hidden="true" className="mx-1 h-4 w-px bg-cream/25" />
                <span className="font-display text-[18px] font-semibold">
                  {formatMoney(quote.total)}
                </span>
              </>
            ) : (
              'Calculating total…'
            )}
          </button>
        </div>
      )}
    </div>
  );
}
