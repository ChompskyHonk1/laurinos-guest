/**
 * Colour language for menu categories and past-order cards.
 * Uses only the five brand colours and full literal classes so Tailwind sees them.
 */
export interface AccentTheme {
  /** Soft tint behind icons, badges, and active chips. */
  soft: string;
  /** Accent text/icon colour that reads on `soft`. */
  text: string;
  /** Solid fill for buttons and selected chips. */
  solid: string;
  /** Text colour placed on `solid`. */
  onSolid: string;
  /** Subtle border tint. */
  border: string;
}

const NAVY: AccentTheme = {
  soft: 'bg-gold/20',
  text: 'text-navy',
  solid: 'bg-navy',
  onSolid: 'text-cream',
  border: 'border-navy/20',
};

const GOLD: AccentTheme = {
  soft: 'bg-gold/25',
  text: 'text-navy',
  solid: 'bg-gold',
  onSolid: 'text-navy',
  border: 'border-gold/50',
};

const GREIGE: AccentTheme = {
  soft: 'bg-greige/30',
  text: 'text-navy',
  solid: 'bg-greige',
  onSolid: 'text-navy',
  border: 'border-greige/60',
};

const TAUPE: AccentTheme = {
  soft: 'bg-taupe/20',
  text: 'text-navy',
  solid: 'bg-taupe',
  onSolid: 'text-cream',
  border: 'border-taupe/40',
};

const FALLBACK_ACCENT: AccentTheme = NAVY;

export const CATEGORY_ACCENTS: Record<string, AccentTheme> = {
  appetizers: GOLD,
  'soups-salads': GREIGE,
  handhelds: TAUPE,
  'sandwiches-more': NAVY,
  'fried-plates': GOLD,
  entrees: GREIGE,
  pizzas: NAVY,
  sides: TAUPE,
  desserts: GOLD,
  drinks: GREIGE,
};

export function categoryAccent(categoryId: string): AccentTheme {
  return CATEGORY_ACCENTS[categoryId] ?? FALLBACK_ACCENT;
}

export const DECK_ACCENTS: AccentTheme[] = [NAVY, GOLD, GREIGE, TAUPE];

export const DECK_BARS = ['bg-navy', 'bg-gold', 'bg-greige', 'bg-taupe'];
