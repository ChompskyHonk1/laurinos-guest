/**
 * Colour language for menu categories and past-order cards.
 * Every class is a full literal so Tailwind can see it.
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

const FALLBACK_ACCENT: AccentTheme = {
  soft: 'bg-sky',
  text: 'text-navy',
  solid: 'bg-navy',
  onSolid: 'text-cream',
  border: 'border-navy/20',
};

export const CATEGORY_ACCENTS: Record<string, AccentTheme> = {
  appetizers: {
    soft: 'bg-peach',
    text: 'text-coral',
    solid: 'bg-coral',
    onSolid: 'text-cream',
    border: 'border-coral/25',
  },
  'soups-salads': {
    soft: 'bg-seafoam',
    text: 'text-teal',
    solid: 'bg-teal',
    onSolid: 'text-cream',
    border: 'border-teal/25',
  },
  handhelds: {
    soft: 'bg-sunshine/40',
    text: 'text-ink',
    solid: 'bg-sunshine',
    onSolid: 'text-ink',
    border: 'border-ink/15',
  },
  'sandwiches-more': {
    soft: 'bg-sky',
    text: 'text-navy',
    solid: 'bg-navy',
    onSolid: 'text-cream',
    border: 'border-navy/20',
  },
  'fried-plates': {
    soft: 'bg-peach',
    text: 'text-coral',
    solid: 'bg-coral',
    onSolid: 'text-cream',
    border: 'border-coral/25',
  },
  entrees: {
    soft: 'bg-seafoam',
    text: 'text-teal',
    solid: 'bg-teal',
    onSolid: 'text-cream',
    border: 'border-teal/25',
  },
  pizzas: {
    soft: 'bg-peach',
    text: 'text-coral',
    solid: 'bg-coral',
    onSolid: 'text-cream',
    border: 'border-coral/25',
  },
  sides: {
    soft: 'bg-sky',
    text: 'text-navy',
    solid: 'bg-navy',
    onSolid: 'text-cream',
    border: 'border-navy/20',
  },
  desserts: {
    soft: 'bg-blush',
    text: 'text-berry',
    solid: 'bg-berry',
    onSolid: 'text-cream',
    border: 'border-berry/25',
  },
  drinks: {
    soft: 'bg-seafoam',
    text: 'text-teal',
    solid: 'bg-teal',
    onSolid: 'text-cream',
    border: 'border-teal/25',
  },
};

export function categoryAccent(categoryId: string): AccentTheme {
  return CATEGORY_ACCENTS[categoryId] ?? FALLBACK_ACCENT;
}

export const DECK_ACCENTS: AccentTheme[] = [
  {
    soft: 'bg-peach',
    text: 'text-coral',
    solid: 'bg-coral',
    onSolid: 'text-cream',
    border: 'border-coral/25',
  },
  {
    soft: 'bg-seafoam',
    text: 'text-teal',
    solid: 'bg-teal',
    onSolid: 'text-cream',
    border: 'border-teal/25',
  },
  {
    soft: 'bg-blush',
    text: 'text-berry',
    solid: 'bg-berry',
    onSolid: 'text-cream',
    border: 'border-berry/25',
  },
  {
    soft: 'bg-sky',
    text: 'text-navy',
    solid: 'bg-navy',
    onSolid: 'text-cream',
    border: 'border-navy/20',
  },
];

export const DECK_BARS = ['bg-coral', 'bg-teal', 'bg-berry', 'bg-navy'];
