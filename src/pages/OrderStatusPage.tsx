import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  ChefHat,
  CircleAlert,
  ClipboardCheck,
  Clock,
  ConciergeBell,
  Phone,
  RotateCcw,
} from 'lucide-react';
import { getOrder } from '../lib/api';
import type { Order, OrderStatus } from '../lib/api';
import { useCart } from '../context/CartContext';
import {
  formatMoney,
  formatPickupTime,
  formatPrice,
  pluralize,
} from '../lib/format';
import { lineSummary, orderItemCount } from '../lib/menu';
import { ORDER_STATUS_STEPS, RESTAURANT } from '../lib/site';
import { BackHeader } from '../components/BackHeader';
import { MenuImage } from '../components/MenuImage';

const STATUS_COPY: Record<OrderStatus, { title: string; body: string }> = {
  received: {
    title: 'Order received',
    body: "We've got it. The kitchen will start your order shortly.",
  },
  in_kitchen: {
    title: 'In the kitchen',
    body: "Your order is being made fresh. We'll let you know when it's ready.",
  },
  ready: {
    title: 'Ready for pickup',
    body: "Come on in — your order is waiting at the pickup counter.",
  },
  picked_up: {
    title: 'Picked up',
    body: 'Thanks for stopping by. We hope to see you again soon.',
  },
};

const STEP_ICONS = [ClipboardCheck, ChefHat, ConciergeBell, Check];
const POLL_INTERVAL_MS = 4000;

function OrderProgress({ status }: { status: OrderStatus }) {
  const statusIndex = ORDER_STATUS_STEPS.findIndex((step) => step.status === status);
  const currentIndex = Math.max(0, statusIndex);

  return (
    <ol aria-label="Order progress" className="flex items-start">
      {ORDER_STATUS_STEPS.map((step, index) => {
        const isPickedUp = status === 'picked_up';
        const done = index < currentIndex || isPickedUp;
        const current = index === currentIndex && !isPickedUp;
        const connectorDone = index <= currentIndex;
        const Icon = done ? Check : STEP_ICONS[index];

        return (
          <li
            key={step.status}
            aria-current={current ? 'step' : undefined}
            className="relative flex flex-1 flex-col items-center text-center"
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-[19px] right-1/2 h-[2px] w-full ${
                  connectorDone ? 'bg-coral' : 'bg-navy/10'
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className={[
                'relative z-10 flex size-10 items-center justify-center rounded-full border-2 transition-colors duration-300',
                done
                  ? 'border-coral bg-coral text-cream'
                  : current
                    ? 'step-pulse border-navy bg-navy text-sunshine'
                    : 'border-navy/20 bg-cream text-ink/50',
              ].join(' ')}
            >
              <Icon className="size-[17px]" strokeWidth={done || current ? 2.4 : 1.8} />
            </span>
            <span
              className={[
                'mt-2 text-[11px] leading-tight sm:text-[12px]',
                current
                  ? 'font-black text-ink'
                  : done
                    ? 'font-bold text-ink'
                    : 'font-bold text-ink/55',
              ].join(' ')}
            >
              {step.label}
            </span>
            <span className="sr-only">
              {done ? 'completed' : current ? 'current step' : 'upcoming'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderStatusPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { replaceWithOrder } = useCart();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setOrder(null);

    (async () => {
      try {
        const response = await getOrder(orderId ?? '');
        if (!active) return;
        setOrder(response);
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "We couldn't find that order.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [orderId, reloadKey]);

  const liveOrderId = order?.id;
  const liveStatus = order?.status;

  useEffect(() => {
    if (!liveOrderId || !liveStatus || liveStatus === 'picked_up') return;
    let active = true;
    const interval = window.setInterval(async () => {
      try {
        const next = await getOrder(liveOrderId);
        if (active) setOrder(next);
      } catch {
        // Keep showing the last known status; the next poll will try again.
      }
    }, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [liveOrderId, liveStatus]);

  function handleReorder() {
    if (!order) return;
    replaceWithOrder(order);
    navigate('/checkout');
  }

  if (loading) {
    return (
      <div className="page-enter min-h-dvh">
        <BackHeader title="Order status" eyebrow="Pickup" backTo="/" backLabel="Back to home" />
        <div className="px-5 pt-5" role="status" aria-label="Loading order">
          <div className="rounded-[30px] border border-navy/10 bg-cream p-5">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton mt-3 h-8 w-3/5" />
            <div className="skeleton mt-3 h-4 w-full" />
            <div className="skeleton mt-6 h-12 w-full rounded-2xl" />
            <div className="skeleton mt-4 h-16 w-full rounded-2xl" />
          </div>
          <div className="mt-5 rounded-[26px] border border-navy/10 bg-cream p-5">
            <div className="skeleton h-5 w-32" />
            <div className="skeleton mt-4 h-4 w-full" />
            <div className="skeleton mt-3 h-4 w-5/6" />
            <div className="skeleton mt-3 h-4 w-3/4" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="page-enter min-h-dvh">
        <BackHeader title="Order status" eyebrow="Pickup" backTo="/" backLabel="Back to home" />
        <div className="flex flex-col items-center px-5 pt-16 text-center">
          <div className="flex size-16 items-center justify-center rounded-full border border-coral/35 bg-peach text-coral">
            <CircleAlert aria-hidden="true" className="size-7" strokeWidth={1.8} />
          </div>
          <h2 className="mt-5 font-display text-[27px] font-semibold text-ink">
            We couldn&apos;t find that order
          </h2>
          <p className="mt-2 max-w-[290px] text-[14px] leading-relaxed text-ink/75">
            {error ?? 'Check your order history in Account, or start a new order.'}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="btn-outline mt-5 px-6"
          >
            Try again
          </button>
          <Link to="/" className="btn-primary mt-2.5 px-7">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  const copy = STATUS_COPY[order.status];
  const count = orderItemCount(order);

  return (
    <div className="page-enter min-h-dvh pb-10">
      <BackHeader
        title={`Order ${order.id}`}
        eyebrow="Order status"
        backTo="/"
        backLabel="Back to home"
      />

      <div className="px-5 pt-5">
        <section
          aria-live="polite"
          className="relative overflow-hidden rounded-[30px] border border-navy/10 bg-cream p-5 shadow-card"
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-coral via-sun to-teal"
          />
          <p className="mt-1 inline-flex rounded-full bg-sunshine/60 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-ink">
            Order {order.id}
          </p>
          <h2 className="mt-2 font-display text-[29px] font-semibold leading-tight text-ink">
            {copy.title}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink/75">{copy.body}</p>

          <div className="my-5 h-px w-full bg-navy/10" />

          <OrderProgress status={order.status} />

          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-navy/10 bg-sky px-4 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cream text-teal shadow-sm">
              <Clock aria-hidden="true" className="size-4" strokeWidth={2.1} />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-ink/60">
                Pickup
              </p>
              <p className="mt-0.5 font-display text-[17px] font-semibold leading-snug text-ink">
                {formatPickupTime(order.pickupTime)}
              </p>
              <p className="mt-0.5 text-[12px] text-ink/65">
                {RESTAURANT.name} · {RESTAURANT.city}
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="order-details-heading"
          className="mt-5 rounded-[26px] border border-navy/10 bg-cream p-5 shadow-card"
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              id="order-details-heading"
              className="font-display text-[21px] font-semibold leading-tight text-ink"
            >
              Order details
            </h2>
            <span className="rounded-full bg-peach px-2.5 py-1 text-[11px] font-black text-coral">
              {count} {pluralize(count, 'item')}
            </span>
          </div>

          <ul className="mt-4 space-y-2.5">
            {order.items.map((line, index) => {
              const summary = lineSummary(line);
              return (
                <li
                  key={`${line.itemId}-${index}`}
                  className="flex items-center gap-3 rounded-2xl border border-navy/[0.08] bg-white/70 p-2 pr-3"
                >
                  <span className="relative shrink-0">
                    <MenuImage
                      src={line.imageUrl}
                      alt=""
                      name={line.name}
                      className="size-[52px] rounded-[14px] border border-ink/10"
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

          <div className="my-4 border-t border-dashed border-navy/15" />

          <div className="space-y-2 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-ink/60">Subtotal</span>
              <span className="font-bold text-ink">{formatMoney(order.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-ink/60">Tax</span>
              <span className="font-bold text-ink">{formatMoney(order.tax)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-ink/60">Tip</span>
              <span className="font-bold text-ink">{formatMoney(order.tip)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-dashed border-navy/15 pt-3">
              <span className="font-display text-[20px] font-semibold text-ink">Total</span>
              <span className="font-display text-[24px] font-semibold leading-none text-ink">
                {formatMoney(order.total)}
              </span>
            </div>
          </div>
        </section>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleReorder}
            className="btn-pop btn-coral focus-visible:outline-gold"
          >
            <RotateCcw aria-hidden="true" className="size-4 text-cream" strokeWidth={2.3} />
            Reorder for pickup
          </button>
          <Link to="/" className="btn-outline w-full">
            Back to home
          </Link>
        </div>

        <p className="mt-5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-[12px] text-ink/60">
          <span>Need to change something?</span>
          <a
            href={RESTAURANT.phoneHref}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 font-bold text-ink underline decoration-coral decoration-2 underline-offset-4"
          >
            <Phone aria-hidden="true" className="size-3.5" />
            Call {RESTAURANT.phone}
          </a>
        </p>
      </div>
    </div>
  );
}
