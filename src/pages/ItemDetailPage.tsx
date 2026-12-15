import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, CircleAlert, Phone } from 'lucide-react';
import { getItem, MAX_QUANTITY, MAX_SPECIAL_INSTRUCTIONS } from '../lib/api';
import type { ItemDetail, ModifierGroup } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatMoney, formatPrice } from '../lib/format';
import {
  describeGroupRule,
  findQuoteIssue,
  formatItemPrice,
  getSelectedCount,
  getUnitPrice,
  isGroupSatisfied,
  isMarketPrice,
} from '../lib/menu';
import { RESTAURANT } from '../lib/site';
import { MenuImage } from '../components/MenuImage';
import { QuantityStepper } from '../components/QuantityStepper';

interface ModifierGroupSectionProps {
  group: ModifierGroup;
  selected: string[];
  onToggle: (group: ModifierGroup, modifierId: string) => void;
}

function ModifierGroupSection({ group, selected, onToggle }: ModifierGroupSectionProps) {
  const count = getSelectedCount(group, selected);
  const headingId = `modifier-group-${group.id}`;
  const missingMin = group.minRequired > 0 && count < group.minRequired;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="font-display text-[20px] font-semibold leading-snug text-navy">
          {group.name}
        </h2>
        <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-navy/85">
          {describeGroupRule(group)}
        </span>
      </div>

      {missingMin && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] font-bold text-navy/85">
          <CircleAlert aria-hidden="true" className="size-3.5 shrink-0 text-burnt" strokeWidth={2.1} />
          Choose {group.minRequired === 1 ? '1 option' : `${group.minRequired} options`} to continue
        </p>
      )}

      <div className="mt-3 space-y-2.5">
        {group.modifiers.map((modifier) => {
          const checked = selected.includes(modifier.id);
          const atMax = count >= group.maxAllowed;
          const disabled = !checked && atMax && group.maxAllowed > 1;
          const isSingle = group.maxAllowed === 1;

          return (
            <button
              key={modifier.id}
              type="button"
              aria-pressed={checked}
              disabled={disabled}
              onClick={() => onToggle(group, modifier.id)}
              className={[
                'flex min-h-13 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-[border-color,background-color] duration-150',
                checked
                  ? 'border-navy bg-navy/[0.055]'
                  : 'border-gold/45 bg-cream hover:border-gold',
                disabled ? 'cursor-not-allowed opacity-45' : '',
              ].join(' ')}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={[
                    'flex size-5 shrink-0 items-center justify-center border transition-colors',
                    isSingle ? 'rounded-full' : 'rounded-md',
                    checked ? 'border-navy bg-navy text-cream' : 'border-gold/75 bg-cream',
                  ].join(' ')}
                >
                  {checked && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span
                  className={[
                    'text-[14px] leading-snug text-navy',
                    checked ? 'font-bold' : 'font-normal',
                  ].join(' ')}
                >
                  {modifier.name}
                </span>
              </span>
              <span
                className={[
                  'shrink-0 font-display text-[14px] font-semibold',
                  checked ? 'text-navy' : 'text-navy/85',
                ].join(' ')}
              >
                {modifier.price > 0 ? `+${formatPrice(modifier.price)}` : 'Included'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function ItemDetailPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const fromMenu = Boolean((location.state as { fromMenu?: boolean } | null)?.fromMenu);
  const { addItem } = useCart();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setDetail(null);
    setSelected([]);
    setQuantity(1);
    setInstructions('');

    (async () => {
      try {
        const response = await getItem(itemId ?? '');
        if (!active) return;
        setDetail(response);
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "We couldn't load that item.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [itemId]);

  function goBack() {
    if (fromMenu) {
      navigate(-1);
    } else {
      navigate(detail ? `/menu?category=${detail.category.id}` : '/menu');
    }
  }

  function toggleModifier(group: ModifierGroup, modifierId: string) {
    setSelected((previous) => {
      const isSelected = previous.includes(modifierId);
      const count = getSelectedCount(group, previous);

      if (isSelected) {
        if (count <= group.minRequired) return previous;
        return previous.filter((id) => id !== modifierId);
      }

      if (count >= group.maxAllowed) {
        if (group.maxAllowed === 1) {
          const groupIds = new Set(group.modifiers.map((modifier) => modifier.id));
          return [...previous.filter((id) => !groupIds.has(id)), modifierId];
        }
        return previous;
      }

      return [...previous, modifierId];
    });
  }

  const item = detail?.item ?? null;
  const groups = detail?.modifierGroups ?? [];
  const market = item ? isMarketPrice(item) : false;
  const priceLabel = item ? formatItemPrice(item, groups) : '';
  const unitPrice = item ? getUnitPrice(item, groups, selected) : null;
  const totalPrice = unitPrice !== null ? unitPrice * quantity : null;
  const issue = item ? findQuoteIssue(item, groups, selected) : 'Unavailable';
  const canAdd = Boolean(detail && item && item.available && unitPrice !== null && issue === null);
  const hasMissingRequired =
    item !== null &&
    groups.some(
      (group) => group.minRequired > 0 && !isGroupSatisfied(group, selected),
    );

  function handleAdd() {
    if (!detail || !item || !canAdd) return;
    addItem({
      item,
      modifierGroups: groups,
      selectedModifierIds: selected,
      quantity,
      specialInstructions: instructions,
    });
    showToast(
      quantity === 1
        ? `${item.name} added to order`
        : `${quantity} × ${item.name} added to order`,
    );
    goBack();
  }

  if (loading) {
    return (
      <div className="relative min-h-dvh">
        <div className="skeleton aspect-[4/3] w-full rounded-none" />
        <button
          type="button"
          onClick={() => navigate('/menu')}
          aria-label="Back to menu"
          className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] flex size-11 items-center justify-center rounded-full border border-gold/50 bg-cream text-navy shadow-card"
        >
          <ArrowLeft aria-hidden="true" className="size-[18px]" strokeWidth={2.1} />
        </button>
        <div className="px-5 pt-6" role="status" aria-label="Loading item">
          <div className="skeleton h-3 w-20" />
          <div className="skeleton mt-3 h-8 w-3/4" />
          <div className="skeleton mt-4 h-4 w-full" />
          <div className="skeleton mt-2 h-4 w-5/6" />
          <div className="skeleton mt-8 h-24 w-full rounded-2xl" />
          <div className="skeleton mt-3 h-12 w-full rounded-2xl" />
          <div className="skeleton mt-3 h-12 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !detail || !item) {
    return (
      <div className="page-enter flex min-h-dvh flex-col px-5">
        <div className="flex items-center pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={() => navigate('/menu')}
            aria-label="Back to menu"
            className="flex size-10 items-center justify-center rounded-full border border-gold/50 bg-cream text-navy"
          >
            <ArrowLeft aria-hidden="true" className="size-[18px]" strokeWidth={2.1} />
          </button>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center pb-24 text-center">
          <div className="flex size-16 items-center justify-center rounded-full border border-gold/50 bg-cream text-burnt">
            <CircleAlert aria-hidden="true" className="size-7" strokeWidth={1.8} />
          </div>
          <h1 className="mt-5 font-display text-[27px] font-semibold text-navy">
            We couldn&apos;t find that dish
          </h1>
          <p className="mt-2 max-w-[290px] text-[14px] leading-relaxed text-navy/85">
            {error ?? 'It may have been taken off the menu. Take a look at what else is cooking.'}
          </p>
          <button type="button" onClick={() => navigate('/menu')} className="btn-primary mt-6 px-7">
            Back to menu
          </button>
        </div>
      </div>
    );
  }

  const unavailable = !item.available;

  return (
    <div className="page-enter pb-actionbar">
      <div className="relative">
        <MenuImage
          src={item.imageUrl}
          alt={item.name}
          name={item.name}
          className="aspect-[4/3] w-full border-b border-gold/35"
          fallbackTextClassName="text-[30px]"
          eager
        />
        <button
          type="button"
          onClick={goBack}
          aria-label="Back to menu"
          className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] z-10 flex size-11 items-center justify-center rounded-full border border-gold/50 bg-cream/95 text-navy shadow-card backdrop-blur-sm transition-colors hover:bg-cream"
        >
          <ArrowLeft aria-hidden="true" className="size-[18px]" strokeWidth={2.1} />
        </button>
      </div>

      <div className="px-5 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">{detail.category.name}</p>
            <h1 className="mt-1.5 font-display text-[30px] font-semibold leading-[1.12] tracking-[-0.01em] text-navy">
              {item.name}
            </h1>
          </div>
          <p className="shrink-0 pt-5 font-display text-[21px] font-semibold leading-none text-navy">
            {priceLabel}
          </p>
        </div>

        {item.description && (
          <p className="mt-3 text-[15px] leading-relaxed text-navy/85">{item.description}</p>
        )}

        <div className="hairline my-6" />

        {market ? (
          <div className="rounded-[24px] border border-gold/55 bg-cream p-5 shadow-card">
            <p className="eyebrow text-[10px]">Priced daily</p>
            <h2 className="mt-1 font-display text-[23px] font-semibold leading-tight text-navy">
              Market price — call to order
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-navy/85">
              This dish is priced by the day&apos;s catch. Give the tavern a call and we&apos;ll be
              glad to get it started for you.
            </p>
            <a href={RESTAURANT.phoneHref} className="btn-outline mt-4 min-h-12 w-full text-[14px]">
              <Phone aria-hidden="true" className="size-4" strokeWidth={2} />
              Call {RESTAURANT.phone}
            </a>
            <p className="mt-3 text-center text-[12px] text-navy/85">
              Market price items can&apos;t be added to online orders.
            </p>
          </div>
        ) : unavailable ? (
          <div className="rounded-[24px] border border-burnt/45 bg-burnt/[0.05] p-5">
            <h2 className="font-display text-[22px] font-semibold text-navy">
              Currently unavailable
            </h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-navy/85">
              This dish is off the menu for now. Check back soon, or pick another favorite.
            </p>
          </div>
        ) : (
          <>
            {groups.length > 0 && (
              <div className="space-y-7">
                {groups.map((group) => (
                  <ModifierGroupSection
                    key={group.id}
                    group={group}
                    selected={selected}
                    onToggle={toggleModifier}
                  />
                ))}
              </div>
            )}

            {groups.length > 0 && <div className="hairline my-7" />}

            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[20px] font-semibold leading-snug text-navy">
                  Quantity
                </h2>
                <p className="mt-0.5 text-[12px] text-navy/85">Up to {MAX_QUANTITY} per item</p>
              </div>
              <QuantityStepper
                value={quantity}
                onChange={setQuantity}
                min={1}
                max={MAX_QUANTITY}
                label={item.name}
              />
            </div>

            <div className="hairline my-6" />

            <div>
              <label
                htmlFor="special-instructions"
                className="font-display text-[20px] font-semibold leading-snug text-navy"
              >
                Special instructions
              </label>
              <p className="mt-0.5 text-[12px] text-navy/85">
                Optional · allergies, no onions, etc.
              </p>
              <textarea
                id="special-instructions"
                value={instructions}
                onChange={(event) =>
                  setInstructions(event.target.value.slice(0, MAX_SPECIAL_INSTRUCTIONS))
                }
                rows={3}
                maxLength={MAX_SPECIAL_INSTRUCTIONS}
                placeholder="Anything the kitchen should know?"
                className="mt-2.5 w-full resize-none rounded-[20px] border border-gold/55 bg-cream px-4 py-3 text-[15px] leading-relaxed text-navy placeholder:text-navy/45 transition-colors focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15"
              />
              <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] font-bold text-navy/85">
                <span>Please let us know about any allergies.</span>
                <span className="shrink-0 tabular-nums">
                  {instructions.length}/{MAX_SPECIAL_INSTRUCTIONS}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {!market && !unavailable && (
        <div className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-gold/40 bg-cream/95 px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
          <button
            type="button"
            onClick={handleAdd}
            disabled={!canAdd}
            className="btn-primary min-h-14 w-full text-[16px] focus-visible:outline-gold"
          >
            {canAdd && totalPrice !== null ? (
              <>
                <span>Add to order</span>
                <span aria-hidden="true" className="mx-1 h-4 w-px bg-cream/25" />
                <span className="font-display text-[18px] font-semibold">
                  {formatMoney(totalPrice)}
                </span>
              </>
            ) : (
              <span>{hasMissingRequired ? 'Choose required options' : 'Add to order'}</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
