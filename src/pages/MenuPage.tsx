import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleAlert, Plus } from 'lucide-react';
import { getMenu } from '../lib/api';
import type { Item, MenuResponse, ModifierGroup } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatItemPrice, isItemOrderable, isMarketPrice } from '../lib/menu';
import { PrimaryHeader } from '../components/PrimaryHeader';
import { MenuImage } from '../components/MenuImage';

interface MenuCardProps {
  item: Item;
  groups: ModifierGroup[];
  onQuickAdd: (item: Item, groups: ModifierGroup[]) => void;
}

function MenuCard({ item, groups, onQuickAdd }: MenuCardProps) {
  const market = isMarketPrice(item);
  const orderable = isItemOrderable(item);
  const needsChoices = groups.some((group) => group.minRequired > 0);
  const priceLabel = formatItemPrice(item, groups);

  return (
    <article className="relative flex rounded-[24px] border border-gold/40 bg-cream p-3 shadow-card transition-[border-color,transform] duration-200 hover:border-gold/80 active:scale-[0.995]">
      <Link
        to={`/menu/${item.id}`}
        state={{ fromMenu: true }}
        className={`flex min-w-0 flex-1 items-stretch gap-3.5 rounded-[18px] ${
          orderable ? 'pr-9' : ''
        }`}
      >
        <MenuImage
          src={item.imageUrl}
          alt=""
          name={item.name}
          className="size-[102px] shrink-0 rounded-[18px] border border-gold/35"
          fallbackTextClassName="text-[14px]"
        />
        <div className="flex min-w-0 flex-1 flex-col py-0.5">
          <h3 className="font-display text-[19px] font-semibold leading-snug text-navy">
            {item.name}
          </h3>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-navy/85">
              {item.description}
            </p>
          )}
          <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-2.5">
            {market ? (
              <span className="inline-flex rounded-full border border-gold/60 px-2.5 py-1 text-[11px] font-bold leading-none text-navy">
                Market price — call to order
              </span>
            ) : (
              <span className="font-display text-[17px] font-semibold leading-none text-navy">
                {priceLabel}
              </span>
            )}
            {!item.available && (
              <span className="text-[11px] font-bold text-navy/85">Currently unavailable</span>
            )}
          </div>
        </div>
      </Link>

      {orderable &&
        (needsChoices ? (
          <Link
            to={`/menu/${item.id}`}
            state={{ fromMenu: true }}
            aria-label={`Choose options for ${item.name}`}
            className="absolute right-3 bottom-3 z-10 flex size-10 items-center justify-center rounded-full border border-gold/65 bg-cream text-navy transition-colors hover:border-navy hover:bg-navy/[0.04] active:scale-95"
          >
            <Plus aria-hidden="true" className="size-[18px]" strokeWidth={2.2} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onQuickAdd(item, groups)}
            aria-label={`Add ${item.name} to order`}
            className="absolute right-3 bottom-3 z-10 flex size-10 items-center justify-center rounded-full border border-navy bg-navy text-cream transition-[transform,background-color] hover:bg-navy/95 active:scale-95"
          >
            <Plus aria-hidden="true" className="size-[18px]" strokeWidth={2.4} />
          </button>
        ))}
    </article>
  );
}

export function MenuPage() {
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const { addItem } = useCart();
  const { showToast } = useToast();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    let active = true;
    setError(null);
    (async () => {
      try {
        const response = await getMenu();
        if (active) setMenu(response);
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'We could not load the menu.');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const categories = menu?.categories ?? [];
  const categoryParam = searchParams.get('category');
  const activeCategoryId =
    categories.find((category) => category.id === categoryParam)?.id ?? categories[0]?.id ?? '';
  const activeCategory = categories.find((category) => category.id === activeCategoryId) ?? null;

  const groupsById = useMemo(() => {
    const map = new Map<string, ModifierGroup>();
    for (const group of menu?.modifierGroups ?? []) map.set(group.id, group);
    return map;
  }, [menu]);

  const activeItems = useMemo(
    () => (menu?.items ?? []).filter((item) => item.categoryId === activeCategoryId),
    [menu, activeCategoryId],
  );

  useEffect(() => {
    if (!activeCategoryId) return;
    tabRefs.current[activeCategoryId]?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeCategoryId]);

  function selectCategory(categoryId: string) {
    if (categoryId === activeCategoryId) return;
    setSearchParams({ category: categoryId }, { replace: true });
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % categories.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + categories.length) % categories.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = categories.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextCategory = categories[nextIndex];
    if (!nextCategory) return;
    selectCategory(nextCategory.id);
    tabRefs.current[nextCategory.id]?.focus();
  }

  function handleQuickAdd(item: Item, groups: ModifierGroup[]) {
    addItem({
      item,
      modifierGroups: groups,
      selectedModifierIds: [],
      quantity: 1,
      specialInstructions: '',
    });
    showToast(`${item.name} added to order`);
  }

  return (
    <div className="page-enter pb-tabbar">
      <PrimaryHeader size="sm" />

      <section className="rise px-5 pt-3">
        <p className="eyebrow">Pickup menu</p>
        <h1 className="mt-1 font-display text-[32px] font-medium leading-tight tracking-[-0.01em] text-navy">
          The Menu
        </h1>
        <p className="mt-2 max-w-[350px] text-[14px] leading-relaxed text-navy/85">
          Cape Cod seafood, hand-tossed pizza, and tavern favorites. Tap a dish to make it yours.
        </p>
      </section>

      {menu && categories.length > 0 && (
        <div className="sticky top-0 z-30 mt-5 border-y border-gold/35 bg-cream/95 backdrop-blur-sm">
          <div
            role="tablist"
            aria-label="Menu categories"
            className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3"
          >
            {categories.map((category, index) => {
              const active = category.id === activeCategoryId;
              return (
                <button
                  key={category.id}
                  ref={(node) => {
                    tabRefs.current[category.id] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`category-tab-${category.id}`}
                  aria-selected={active}
                  aria-controls="menu-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => selectCategory(category.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={[
                    'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition-colors duration-150',
                    active
                      ? 'border-navy bg-navy text-cream'
                      : 'border-gold/45 bg-cream text-navy/85 hover:border-gold hover:text-navy',
                  ].join(' ')}
                >
                  {active && <span aria-hidden="true" className="size-1.5 rounded-full bg-gold" />}
                  {category.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="px-5 pt-5">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-[22px] border border-burnt/45 bg-burnt/[0.05] p-4"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-burnt" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-navy">We couldn&apos;t load the menu.</p>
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

        {!menu && !error && (
          <div role="status" aria-label="Loading menu" className="space-y-3.5">
            {[0, 1, 2, 3].map((placeholder) => (
              <div
                key={placeholder}
                className="flex gap-3.5 rounded-[24px] border border-gold/35 bg-cream p-3"
              >
                <div className="skeleton size-[102px] shrink-0 rounded-[18px]" />
                <div className="flex-1 py-1">
                  <div className="skeleton h-5 w-2/3" />
                  <div className="skeleton mt-2.5 h-3 w-full" />
                  <div className="skeleton mt-2 h-3 w-4/5" />
                  <div className="skeleton mt-3 h-4 w-16" />
                </div>
              </div>
            ))}
          </div>
        )}

        {menu && activeCategory && (
          <section
            id="menu-panel"
            role="tabpanel"
            aria-labelledby={`category-tab-${activeCategory.id}`}
            className="pb-4"
          >
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[25px] font-semibold leading-tight text-navy">
                {activeCategory.name}
              </h2>
              <span className="shrink-0 text-[12px] font-bold text-navy/85">
                {activeItems.length} {activeItems.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {activeItems.length > 0 ? (
              <div className="space-y-3.5">
                {activeItems.map((item) => {
                  const groups = item.modifierGroupIds
                    .map((groupId) => groupsById.get(groupId))
                    .filter((group): group is ModifierGroup => Boolean(group));
                  return (
                    <MenuCard
                      key={item.id}
                      item={item}
                      groups={groups}
                      onQuickAdd={handleQuickAdd}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="rounded-[22px] border border-gold/40 p-5 text-center text-[14px] text-navy/85">
                Nothing in this section right now. Try another category.
              </p>
            )}

            <p className="mt-6 text-center text-[12px] leading-relaxed text-navy/85">
              Market price items are ordered by phone at{' '}
              <a
                href="tel:+15088966135"
                className="font-bold text-navy underline decoration-gold decoration-2 underline-offset-4"
              >
                (508) 896-6135
              </a>
              .
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
