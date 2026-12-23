import { Check } from 'lucide-react';
import type { Item, ModifierGroup } from '../lib/api';
import {
  HALF_TOPPING_SAME_PRICE,
  PIZZA_EXTRA_CHEESE_CENTS,
  PIZZA_GLUTEN_FREE_CENTS,
  PIZZA_TOPPING_MAX_PER_HALF,
  PIZZA_TOPPING_PRICE_CENTS,
  PIZZA_TOPPINGS,
} from '../config/pizza';
import { formatPrice } from '../lib/format';
import {
  countPizzaHalves,
  findPizzaSizeModifier,
  formatPizzaSides,
  getDefaultPizzaPlacements,
  pizzaPlacementIssue,
  toppingsForHalf,
  type PizzaPlacement,
  type PizzaPlacements,
  type PizzaSize,
} from '../lib/pizza';

export interface PizzaBuilderState {
  size: PizzaSize | null;
  placements: PizzaPlacements;
  extraCheese: boolean;
  glutenFree: boolean;
}

export function createInitialPizzaState(item: Item): PizzaBuilderState {
  return {
    size: null,
    placements: getDefaultPizzaPlacements(item.pizza?.includedToppings ?? []),
    extraCheese: false,
    glutenFree: false,
  };
}

interface PizzaBuilderProps {
  item: Item;
  groups: ModifierGroup[];
  state: PizzaBuilderState;
  onChange: (next: PizzaBuilderState) => void;
  step: 1 | 2;
  onStepChange: (step: 1 | 2) => void;
}

const HALF_POSITIONS: Record<'left' | 'right', Array<{ x: number; y: number }>> = {
  left: [
    { x: -44, y: -44 },
    { x: -68, y: 0 },
    { x: -44, y: 44 },
    { x: -24, y: -24 },
    { x: -24, y: 24 },
    { x: -62, y: -26 },
  ],
  right: [
    { x: 44, y: -44 },
    { x: 68, y: 0 },
    { x: 44, y: 44 },
    { x: 24, y: -24 },
    { x: 24, y: 24 },
    { x: 62, y: -26 },
  ],
};

const TOPPING_COLORS = [
  'var(--color-navy)',
  'var(--color-taupe)',
  'var(--color-greige)',
  'var(--color-gold)',
];

function PizzaVisual({ placements }: { placements: PizzaPlacements }) {
  const leftIds = PIZZA_TOPPINGS.filter((topping) => {
    const placement = placements[topping.id];
    return placement === 'whole' || placement === 'left';
  });
  const rightIds = PIZZA_TOPPINGS.filter((topping) => {
    const placement = placements[topping.id];
    return placement === 'whole' || placement === 'right';
  });

  function dotsFor(half: 'left' | 'right', ids: typeof PIZZA_TOPPINGS) {
    const center = half === 'left' ? 120 : 120;
    return ids.slice(0, PIZZA_TOPPING_MAX_PER_HALF).map((topping, index) => {
      const offset = HALF_POSITIONS[half][index];
      const color = TOPPING_COLORS[index % TOPPING_COLORS.length];
      return (
        <g key={`${half}-${topping.id}`}>
          <circle
            cx={center + offset.x}
            cy={center + offset.y}
            r={8}
            fill={color}
            stroke="var(--color-cream)"
            strokeWidth={1.5}
          />
          <title>{topping.name}</title>
        </g>
      );
    });
  }

  return (
    <div className="flex flex-col items-center">
      <svg
        role="img"
        aria-label={`Pizza preview. ${formatPizzaSides(placements)}`}
        viewBox="0 0 240 240"
        className="size-[236px] shrink-0"
      >
        <circle cx="120" cy="120" r="112" fill="var(--color-gold)" />
        <circle cx="120" cy="120" r="98" fill="var(--color-cream)" stroke="var(--color-greige)" strokeWidth="2" />
        <circle cx="120" cy="120" r="92" fill="none" stroke="var(--color-greige)" strokeWidth="1" />
        <line x1="120" y1="22" x2="120" y2="218" stroke="var(--color-navy)" strokeWidth="2" opacity="0.35" />
        {dotsFor('left', leftIds)}
        {dotsFor('right', rightIds)}
        {leftIds.length === 0 && (
          <text
            x="72"
            y="124"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="var(--color-taupe)"
          >
            Cheese
          </text>
        )}
        {rightIds.length === 0 && (
          <text
            x="168"
            y="124"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="var(--color-taupe)"
          >
            Cheese
          </text>
        )}
      </svg>
      <div className="mt-3 w-full rounded-2xl border border-navy/10 bg-cream px-4 py-3 text-[12px] leading-relaxed text-navy">
        <p className="font-bold">Left: {toppingsForHalf(placements, 'left').join(', ') || 'Cheese'}</p>
        <p className="mt-0.5 font-bold">Right: {toppingsForHalf(placements, 'right').join(', ') || 'Cheese'}</p>
      </div>
    </div>
  );
}

export function PizzaBuilder({
  item,
  groups,
  state,
  onChange,
  step,
  onStepChange,
}: PizzaBuilderProps) {
  const includedToppings = item.pizza?.includedToppings ?? [];
  const includedSet = new Set(includedToppings);
  const smallModifier = findPizzaSizeModifier(groups, 'small');
  const largeModifier = findPizzaSizeModifier(groups, 'large');
  const basePrice = item.price ?? 0;
  const smallPrice = basePrice + (smallModifier?.price ?? 0);
  const largePrice = basePrice + (largeModifier?.price ?? 0);
  const size = state.size ?? 'small';
  const counts = countPizzaHalves(state.placements);
  const perTopping = PIZZA_TOPPING_PRICE_CENTS[size];
  const extraCheesePrice = PIZZA_EXTRA_CHEESE_CENTS[size];

  function chooseSize(nextSize: PizzaSize) {
    onChange({ ...state, size: nextSize });
    onStepChange(2);
  }

  function setPlacement(toppingId: string, placement: PizzaPlacement) {
    const current = state.placements[toppingId];
    const nextPlacements: PizzaPlacements = { ...state.placements };
    if (current === placement) {
      delete nextPlacements[toppingId];
    } else {
      nextPlacements[toppingId] = placement;
    }
    if (pizzaPlacementIssue(nextPlacements)) return;
    onChange({ ...state, placements: nextPlacements });
  }

  function canPlace(toppingId: string, placement: PizzaPlacement): boolean {
    if (state.placements[toppingId] === placement) return true;
    const nextPlacements: PizzaPlacements = { ...state.placements, [toppingId]: placement };
    return pizzaPlacementIssue(nextPlacements) === null;
  }

  return (
    <section aria-labelledby="pizza-builder-heading" className="space-y-5">
      {/* Step indicator */}
      <ol className="grid grid-cols-2 gap-2" aria-label="Pizza builder steps">
        <li>
          <button
            type="button"
            onClick={() => onStepChange(1)}
            aria-current={step === 1 ? 'step' : undefined}
            className={[
              'flex min-h-12 w-full items-center gap-2 rounded-2xl border px-3 text-left text-[13px] font-bold transition-colors',
              step === 1
                ? 'border-navy bg-navy text-cream'
                : 'border-navy/15 bg-cream text-navy hover:border-navy/35',
            ].join(' ')}
          >
            <span
              aria-hidden="true"
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                step === 1 ? 'bg-cream text-navy' : 'bg-gold/25 text-navy'
              }`}
            >
              1
            </span>
            Choose size
          </button>
        </li>
        <li>
          <button
            type="button"
            onClick={() => state.size && onStepChange(2)}
            disabled={!state.size}
            aria-current={step === 2 ? 'step' : undefined}
            className={[
              'flex min-h-12 w-full items-center gap-2 rounded-2xl border px-3 text-left text-[13px] font-bold transition-colors',
              step === 2
                ? 'border-navy bg-navy text-cream'
                : 'border-navy/15 bg-cream text-navy hover:border-navy/35',
              !state.size ? 'cursor-not-allowed opacity-50' : '',
            ].join(' ')}
          >
            <span
              aria-hidden="true"
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                step === 2 ? 'bg-cream text-navy' : 'bg-gold/25 text-navy'
              }`}
            >
              2
            </span>
            Choose toppings
          </button>
        </li>
      </ol>

      {step === 1 && (
        <div>
          <h2
            id="pizza-builder-heading"
            className="font-display text-[22px] font-semibold leading-snug text-navy"
          >
            Step 1: choose a size
          </h2>
          <p className="mt-1 text-[13px] text-navy/70">Pick the size for your pizza.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {(
              [
                { id: 'small' as const, label: 'Small', price: smallPrice },
                { id: 'large' as const, label: 'Large', price: largePrice },
              ]
            ).map((option) => {
              const selected = state.size === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => chooseSize(option.id)}
                  className={[
                    'flex min-h-24 flex-col items-center justify-center gap-1 rounded-[22px] border-2 px-4 py-4 transition-colors',
                    selected
                      ? 'border-navy bg-navy text-cream'
                      : 'border-gold/50 bg-cream text-navy hover:border-navy/40',
                  ].join(' ')}
                >
                  <span className="text-[15px] font-bold">{option.label}</span>
                  <span className="font-display text-[24px] font-semibold leading-none">
                    {formatPrice(option.price)}
                  </span>
                  {selected && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold">
                      <Check aria-hidden="true" className="size-3.5" strokeWidth={2.6} />
                      Selected
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[12px] text-navy/65">
            Extra cheese and gluten-free options appear in Step 2.
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="pizza-builder-heading"
                className="font-display text-[22px] font-semibold leading-snug text-navy"
              >
                Step 2: choose toppings
              </h2>
              <p className="mt-1 text-[13px] text-navy/70">
                {size === 'small' ? 'Small' : 'Large'} · {formatPrice(perTopping)} per topping ·{' '}
                {HALF_TOPPING_SAME_PRICE
                  ? 'half costs the same as whole'
                  : 'half is half price'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStepChange(1)}
              className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-navy/20 bg-cream px-3 text-[12px] font-bold text-navy"
            >
              Change size
            </button>
          </div>

          <div className="rounded-[24px] border border-navy/10 bg-cream p-4 shadow-card">
            <PizzaVisual placements={state.placements} />
            <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-gold/15 px-3 py-2.5 text-[12px] font-bold text-navy">
              <span>Left half: {counts.left}/{PIZZA_TOPPING_MAX_PER_HALF}</span>
              <span>Right half: {counts.right}/{PIZZA_TOPPING_MAX_PER_HALF}</span>
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-navy/65">
              A whole topping counts toward both halves. Tap the selected option again to remove
              a topping.
            </p>
          </div>

          {includedToppings.length > 0 && (
            <p className="rounded-2xl border border-gold/50 bg-gold/10 px-4 py-3 text-[12.5px] leading-relaxed text-navy">
              This specialty pizza comes with{' '}
              <span className="font-bold">
                {includedToppings
                  .map((id) => PIZZA_TOPPINGS.find((topping) => topping.id === id)?.name ?? id)
                  .join(', ')}
              </span>
              . You can remove any of them (no refund) or move them to a half.
            </p>
          )}

          <div className="space-y-3">
            <button
              type="button"
              aria-pressed={state.extraCheese}
              onClick={() => onChange({ ...state, extraCheese: !state.extraCheese })}
              className={[
                'flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors',
                state.extraCheese
                  ? 'border-navy bg-navy/[0.06]'
                  : 'border-navy/12 bg-cream hover:border-navy/30',
              ].join(' ')}
            >
              <span>
                <span className="block text-[14px] font-bold text-navy">Extra cheese</span>
                <span className="mt-0.5 block text-[12px] text-navy/65">
                  {size === 'small' ? 'Small' : 'Large'} portion
                </span>
              </span>
              <span className="flex items-center gap-2">
                <span className="font-display text-[15px] font-semibold text-navy">
                  +{formatPrice(extraCheesePrice)}
                </span>
                <span
                  aria-hidden="true"
                  className={`flex size-5 items-center justify-center rounded-md border ${
                    state.extraCheese ? 'border-navy bg-navy text-cream' : 'border-navy/25 bg-cream'
                  }`}
                >
                  {state.extraCheese && <Check className="size-3" strokeWidth={3} />}
                </span>
              </span>
            </button>

            <button
              type="button"
              aria-pressed={state.glutenFree}
              onClick={() => onChange({ ...state, glutenFree: !state.glutenFree })}
              className={[
                'flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors',
                state.glutenFree
                  ? 'border-navy bg-navy/[0.06]'
                  : 'border-navy/12 bg-cream hover:border-navy/30',
              ].join(' ')}
            >
              <span>
                <span className="block text-[14px] font-bold text-navy">Gluten free</span>
                <span className="mt-0.5 block text-[12px] text-navy/65">Gluten-free crust</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="font-display text-[15px] font-semibold text-navy">
                  +{formatPrice(PIZZA_GLUTEN_FREE_CENTS)}
                </span>
                <span
                  aria-hidden="true"
                  className={`flex size-5 items-center justify-center rounded-md border ${
                    state.glutenFree ? 'border-navy bg-navy text-cream' : 'border-navy/25 bg-cream'
                  }`}
                >
                  {state.glutenFree && <Check className="size-3" strokeWidth={3} />}
                </span>
              </span>
            </button>
          </div>

          <div>
            <h3 className="font-display text-[19px] font-semibold text-navy">Toppings</h3>
            <ul className="mt-3 space-y-2.5">
              {PIZZA_TOPPINGS.map((topping) => {
                const active = state.placements[topping.id];
                const included = includedSet.has(topping.id);
                const options: Array<{ id: PizzaPlacement; label: string }> = [
                  { id: 'whole', label: 'Whole' },
                  { id: 'left', label: 'Left half' },
                  { id: 'right', label: 'Right half' },
                ];
                return (
                  <li
                    key={topping.id}
                    className={[
                      'rounded-2xl border p-3 transition-colors',
                      active ? 'border-navy/40 bg-gold/10' : 'border-navy/10 bg-cream',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[14px] font-bold text-navy">
                        {topping.name}
                        {included && (
                          <span className="ml-2 rounded-full bg-gold/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.08em] text-navy">
                            Included
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-display text-[13.5px] font-semibold text-navy/80">
                        {included ? 'No extra charge' : `+${formatPrice(perTopping)}`}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={`${topping.name} placement`}>
                      {options.map((option) => {
                        const selected = active === option.id;
                        const disabled = !canPlace(topping.id, option.id);
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={selected}
                            disabled={disabled}
                            onClick={() => setPlacement(topping.id, option.id)}
                            className={[
                              'min-h-10 rounded-xl border px-2 text-[12px] font-bold transition-colors',
                              selected
                                ? 'border-navy bg-navy text-cream'
                                : 'border-navy/15 bg-cream text-navy hover:border-navy/35',
                              disabled ? 'cursor-not-allowed opacity-40' : '',
                            ].join(' ')}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
