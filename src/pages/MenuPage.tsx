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
import { categoryAccent } from '../lib/brand';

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
  const accent = categoryAccent(item.categoryId);

  return (
    <article
      className={`relative flex rounded-[26px] border ${accent.border} bg-cream p-3 shadow-card transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 active:scale-[0.995]`}
    >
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
          className={`size-[102px] shrink-0 rounded-[20px] border-2 ${accent.border}`}
          fallbackTextClassName="text-[14px]"
        />
        <div className="flex min-w-0 flex-1 flex-col py-0.5">
          <h3 className="font-display text-[19px] font-semibold leading-snug text-navy">
            {item.name}
          </h3>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-navy/70">
              {item.description}
            </p>
          )}
          <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-2.5">
            {market ? (
              <span
                className={`inline-flex rounded-full ${accent.soft} ${accent.text} px-2.5 py-1 text-[11px] font-bold leading-none`}
              >
                Market price — call to order
              </span>
            ) : (
              <span className="font-display text-[17px] font-semibold leading-none text-navy">
                {priceLabel}
              </span>
            )}
            {!item.available && (
              <span className="text-[11px] font-bold text-navy/60">Currently unavailable</span>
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
            className="absolute right-3 bottom-3 z-10 flex size-10 items-center justify-center rounded-full border border-navy/15 bg-cream text-navy shadow-[0_8px_16px_-10px_rgba(58,86,102,0.5)] transition-[background-color,transform] duration-150 hover:bg-gold/15 active:scale-95"
          >
            <Plus aria-hidden="true" className="size-[18px]" strokeWidth={2.3} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onQuickAdd(item, groups)}
            aria-label={`Add ${item.name} to order`}
            className={`absolute right-3 bottom-3 z-10 flex size-10 items-center justify-center rounded-full ${accent.solid} ${accent.onSolid} shadow-[0_8px_16px_-10px_rgba(58,86,102,0.7)] transition-[transform,filter] duration-150 hover:brightness-105 active:scale-95`}
          >
            <Plus aria-hidden="true" className="size-[18px]" strokeWidth={2.5} />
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

      <section className="brand-warm relative mx-5 mt-3 overflow-hidden rounded-[28px] border border-navy/10 p-5">
        <div className="relative">
          <p className="eyebrow text-navy">Pickup menu</p>
          <h1 className="mt-1.5 font-display text-[32px] font-semibold leading-tight tracking-[-0.015em] text-navy">
            The Menu
          </h1>
          <p className="mt-2 max-w-[340px] text-[14px] leading-relaxed text-navy/75">
            Cape Cod seafood, hand-tossed pizza, and tavern favorites. Tap a dish to make it yours.
          </p>
        </div>
      </section>

      {menu && categories.length > 0 && (
        <div className="sticky top-0 z-30 mt-4 border-y border-navy/10 bg-cream/95 backdrop-blur-md">
          <div
            role="tablist"
            aria-label="Menu categories"
            className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3"
          >
            {categories.map((category, index) => {
              const active = category.id === activeCategoryId;
              const accent = categoryAccent(category.id);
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
                    'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.97]',
                    active
                      ? `${accent.solid} ${accent.onSolid} border-transparent shadow-[0_8px_16px_-10px_rgba(58,86,102,0.7)]`
                      : `${accent.soft} ${accent.text} ${accent.border} hover:brightness-[0.98]`,
                  ].join(' ')}
                >
                  {active && <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-75" />}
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
            className="flex items-start gap-3 rounded-[22px] border border-navy/40 bg-gold/15 p-4"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-navy" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-navy">We couldn&apos;t load the menu.</p>
              <p className="mt-0.5 text-[13px] text-navy/75">{error}</p>
              <button
                type="button"
                onClick={() => setReloadKey((value) => value + 1)}
                className="btn-quiet mt-1 -ml-2 min-h-9 px-2 text-[13px] text-navy underline decoration-navy decoration-2 underline-offset-4"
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
                className="flex gap-3.5 rounded-[26px] border border-navy/10 bg-cream p-3"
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
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`h-6 w-1.5 rounded-full ${categoryAccent(activeCategory.id).solid}`}
                />
                <h2 className="font-display text-[26px] font-semibold leading-tight text-navy">
                  {activeCategory.name}
                </h2>
              </div>
              <span
                className={`shrink-0 rounded-full ${categoryAccent(activeCategory.id).soft} ${categoryAccent(activeCategory.id).text} px-3 py-1 text-[11px] font-black`}
              >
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
              <p className="rounded-[22px] border border-navy/10 bg-cream p-5 text-center text-[14px] text-navy/70">
                Nothing in this section right now. Try another category.
              </p>
            )}

            <p className="mt-5 text-center text-[11.5px] leading-relaxed text-navy/55">
              Photos are for illustration. Our own are coming soon.
            </p>
            <p className="mt-3 text-center text-[12px] leading-relaxed text-navy/60">
              Market price items are ordered by phone at{' '}
              <a
                href="tel:+15088966135"
                className="font-bold text-navy underline decoration-navy decoration-2 underline-offset-4"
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
