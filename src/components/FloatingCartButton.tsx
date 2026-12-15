import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { pluralize } from '../lib/format';

/** Floating cart pill shown on the primary tab screens whenever the cart has items. */
export function FloatingCartButton() {
  const { itemCount } = useCart();
  if (itemCount === 0) return null;

  const itemLabel = pluralize(itemCount, 'item');

  return (
    <div className="pointer-events-none fixed bottom-[calc(78px+env(safe-area-inset-bottom))] left-1/2 z-40 flex w-full max-w-[480px] -translate-x-1/2 justify-end px-5">
      <Link
        to="/cart"
        className="cart-pop pointer-events-auto inline-flex min-h-13 items-center gap-2.5 rounded-full border border-gold/60 bg-navy pl-4 pr-2.5 text-cream shadow-float transition-transform active:scale-[0.985] focus-visible:outline-gold"
      >
        <ShoppingBag aria-hidden="true" className="size-[18px] text-gold" strokeWidth={2.1} />
        <span className="text-[14px] font-bold">View order</span>
        <span className="flex min-w-7 items-center justify-center rounded-full bg-gold px-2 py-1 font-display text-[15px] font-bold leading-none text-navy">
          {itemCount}
          <span className="sr-only"> {itemLabel}</span>
        </span>
      </Link>
    </div>
  );
}
