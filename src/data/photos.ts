/**
 * Single source of truth for food photography.
 *
 * Swap any photo by changing its URL here (a `/menu/...` or `/offers/...`
 * file in `public/`, or a remote CDN URL). `src/lib/api.ts` reads item and
 * offer images from this file so no menu/seed edits are needed.
 */
export const MENU_PHOTOS: Record<string, string> = {
  'cod-bites': '/menu/cod-bites.jpg',
  oysters: '/menu/oysters.jpg',
  quahog: '/menu/quahog.jpg',
  'chicken-wings': '/menu/chicken-wings.jpg',
  'garlic-bread': '/menu/garlic-bread.jpg',
  fries: '/menu/fries.jpg',
  'sandbar-skins': '/menu/sandbar-skins.jpg',
  'house-salad': '/menu/house-salad.jpg',
  'caesar-salad': '/menu/caesar-salad.jpg',
  'brewster-salad': '/menu/brewster-salad.jpg',
  'greek-salad': '/menu/greek-salad.jpg',
  'wedge-salad': '/menu/wedge-salad.jpg',
  'homemade-clam-chowder': '/menu/homemade-clam-chowder.jpg',
  'french-onion-soup': '/menu/french-onion-soup.jpg',
  'lobster-roll': '/menu/lobster-roll.jpg',
  'fish-sandwich': '/menu/fish-sandwich.jpg',
  'mimi-burger': '/menu/mimi-burger.jpg',
  'fish-tacos': '/menu/fish-tacos.jpg',
  'nashville-chicken-sandwich': '/menu/nashville-chicken-sandwich.jpg',
  'italian-ground-sausage': '/menu/italian-ground-sausage.jpg',
  'sliced-meatball': '/menu/sliced-meatball.jpg',
  'chicken-parmesan': '/menu/chicken-parmesan.jpg',
  'eggplant-parmesan': '/menu/eggplant-parmesan.jpg',
  'philly-cheese-sub': '/menu/philly-cheese-sub.jpg',
  'italian-cold-cut': '/menu/italian-cold-cut.jpg',
  blt: '/menu/blt.jpg',
  'roast-beef-grinder': '/menu/roast-beef-grinder.jpg',
  'fried-shrimp': '/menu/fried-shrimp.jpg',
  'fried-scallop-platter': '/menu/fried-scallop-platter.jpg',
  'fish-and-chips': '/menu/fish-and-chips.jpg',
  'chicken-finger-platter': '/menu/chicken-finger-platter.jpg',
  'lobster-mac-and-cheese': '/menu/lobster-mac-and-cheese.jpg',
  'grilled-bourbon-steak-tips': '/menu/grilled-bourbon-steak-tips.jpg',
  'eggplant-or-chicken-parmesan': '/menu/eggplant-or-chicken-parmesan.jpg',
  'chicken-carbonara': '/menu/chicken-carbonara.jpg',
  'chicken-piccata': '/menu/chicken-piccata.jpg',
  ribeye: '/menu/ribeye.jpg',
  'shrimp-scampi': '/menu/shrimp-scampi.jpg',
  'pan-seared-scallops': '/menu/pan-seared-scallops.jpg',
  'baked-cod': '/menu/baked-cod.jpg',
  'mussels-over-pasta': '/menu/mussels-over-pasta.jpg',
  'grilled-salmon': '/menu/grilled-salmon.jpg',
  'cheese-pizza': '/menu/cheese-pizza.jpg',
  'pesto-lovers-pizza': '/menu/pesto-lovers-pizza.jpg',
  'meat-lovers-pizza': '/menu/meat-lovers-pizza.jpg',
  'big-mac-pizza': '/menu/big-mac-pizza.jpg',
  'greek-pizza': '/menu/greek-pizza.jpg',
  'vegetarian-pizza': '/menu/vegetarian-pizza.jpg',
  'buffalo-chicken-pizza': '/menu/buffalo-chicken-pizza.jpg',
  'kitchen-sink-pizza': '/menu/kitchen-sink-pizza.jpg',
  'tubbys-pie': '/menu/tubbys-pie.jpg',
  'side-salad': '/menu/side-salad.jpg',
  'onion-rings': '/menu/onion-rings.jpg',
  'vegetable-of-the-day': '/menu/vegetable-of-the-day.jpg',
  'lava-cake': '/menu/lava-cake.jpg',
  cheesecake: '/menu/cheesecake.jpg',
  'cookie-skillet': '/menu/cookie-skillet.jpg',
  'fountain-soda': '/menu/fountain-soda.jpg',
  'fresh-lemonade': '/menu/fresh-lemonade.jpg',
  'iced-tea': '/menu/iced-tea.jpg',
  coffee: '/menu/coffee.jpg',
  'hot-tea': '/menu/hot-tea.jpg',
  'bottled-water': '/menu/bottled-water.jpg',
};

export const OFFER_PHOTOS: Record<string, string> = {
  'pizza-night': '/offers/pizza-night.jpg',
  'chowder-lunch': '/offers/chowder-lunch.jpg',
  'sweet-finish': '/offers/sweet-finish.jpg',
};

/** Fallback so an unmapped item still shows the branded cream card. */
export function menuPhoto(itemId: string): string {
  return MENU_PHOTOS[itemId] ?? '';
}

export function offerPhoto(offerId: string): string {
  return OFFER_PHOTOS[offerId] ?? '';
}
