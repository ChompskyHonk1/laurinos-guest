// AUTO-GENERATED from src/data/seed.json + src/data/photos.ts.
// Keep this in sync when the guest menu seed changes; edge functions bundle
// their own copy because they cannot read files from src/ at runtime.
// Do not hand-edit prices/items unless the seed was intentionally changed.

export interface GuestCategory {
  id: string;
  name: string;
  sortOrder: number;
}

export interface GuestModifier {
  id: string;
  name: string;
  /** Price delta in cents. */
  price: number;
}

export interface GuestModifierGroup {
  id: string;
  name: string;
  minRequired: number;
  maxAllowed: number;
  modifiers: GuestModifier[];
}

export interface GuestPizzaConfig {
  includedToppings: string[];
}

export interface GuestItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  /** Base price in cents; null means market price and is never orderable. */
  price: number | null;
  imageUrl: string;
  available: boolean;
  modifierGroupIds: string[];
  pizza?: GuestPizzaConfig;
}

export interface GuestCatalog {
  categories: GuestCategory[];
  items: GuestItem[];
  modifierGroups: GuestModifierGroup[];
}

export const GUEST_CATALOG: GuestCatalog = {
  "categories": [
    {
      "id": "appetizers",
      "name": "Appetizers",
      "sortOrder": 1
    },
    {
      "id": "soups-salads",
      "name": "Soups & Salads",
      "sortOrder": 2
    },
    {
      "id": "handhelds",
      "name": "Handhelds",
      "sortOrder": 3
    },
    {
      "id": "sandwiches-more",
      "name": "Sandwiches & More",
      "sortOrder": 4
    },
    {
      "id": "fried-plates",
      "name": "Fried Plates",
      "sortOrder": 5
    },
    {
      "id": "entrees",
      "name": "Entrees",
      "sortOrder": 6
    },
    {
      "id": "pizzas",
      "name": "Pizzas",
      "sortOrder": 7
    },
    {
      "id": "sides",
      "name": "Sides",
      "sortOrder": 8
    },
    {
      "id": "desserts",
      "name": "Desserts",
      "sortOrder": 9
    },
    {
      "id": "drinks",
      "name": "Drinks",
      "sortOrder": 10
    }
  ],
  "items": [
    {
      "id": "cod-bites",
      "categoryId": "appetizers",
      "name": "Cod Bites",
      "description": "Cod cut into bite-sized pieces, fried. Served with tartar sauce and lemon.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/cod-bites.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "oysters",
      "categoryId": "appetizers",
      "name": "Oysters",
      "description": "Ice-cold Brewster oysters on the half shell with house cocktail sauce and lemon.",
      "price": null,
      "available": true,
      "imageUrl": "/menu/oysters.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "quahog",
      "categoryId": "appetizers",
      "name": "Quahog",
      "description": "A classic \"stuffie\"; chopped quahog, bell pepper, onion & linguica in a toasted shell crowned with Old Bay-butter crumbs.",
      "price": 1000,
      "available": true,
      "imageUrl": "/menu/quahog.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "chicken-wings",
      "categoryId": "appetizers",
      "name": "Chicken Wings",
      "description": "Crispy wings, served with chilled blue-cheese dip and celery.",
      "price": 1500,
      "available": true,
      "imageUrl": "/menu/chicken-wings.jpg",
      "modifierGroupIds": [
        "wings-sauce"
      ]
    },
    {
      "id": "garlic-bread",
      "categoryId": "appetizers",
      "name": "Garlic Bread",
      "description": "Thick-cut homemade bread dressed with garlic butter.",
      "price": 900,
      "available": true,
      "imageUrl": "/menu/garlic-bread.jpg",
      "modifierGroupIds": [
        "garlic-bread-style"
      ]
    },
    {
      "id": "fries",
      "categoryId": "appetizers",
      "name": "Fries",
      "description": "Parmesan truffle option available.",
      "price": 650,
      "available": true,
      "imageUrl": "/menu/fries.jpg",
      "modifierGroupIds": [
        "fries-size-app"
      ]
    },
    {
      "id": "sandbar-skins",
      "categoryId": "appetizers",
      "name": "Sandbar Skins",
      "description": "Crispy potato halves loaded with sharp cheddar, bacon and a dollop of sour cream.",
      "price": 1300,
      "available": true,
      "imageUrl": "/menu/sandbar-skins.jpg",
      "modifierGroupIds": [
        "sandbar-lobster"
      ]
    },
    {
      "id": "house-salad",
      "categoryId": "soups-salads",
      "name": "House Salad",
      "description": "Mixed greens, red cabbage, carrots, cucumber, and a cherry tomato.",
      "price": 1300,
      "available": true,
      "imageUrl": "/menu/house-salad.jpg",
      "modifierGroupIds": [
        "salad-protein"
      ]
    },
    {
      "id": "caesar-salad",
      "categoryId": "soups-salads",
      "name": "Caesar Salad",
      "description": "Classic Caesar served with cheese and homemade croutons.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/caesar-salad.jpg",
      "modifierGroupIds": [
        "salad-protein"
      ]
    },
    {
      "id": "brewster-salad",
      "categoryId": "soups-salads",
      "name": "Brewster Salad",
      "description": "Greens, craisins, blue cheese, cucumbers and candied pecans tossed in balsamic.",
      "price": 1900,
      "available": true,
      "imageUrl": "/menu/brewster-salad.jpg",
      "modifierGroupIds": [
        "salad-protein"
      ]
    },
    {
      "id": "greek-salad",
      "categoryId": "soups-salads",
      "name": "Greek Salad",
      "description": "Greens, pepperoncini, roasted red onions, tomatoes and feta.",
      "price": 1800,
      "available": true,
      "imageUrl": "/menu/greek-salad.jpg",
      "modifierGroupIds": [
        "salad-protein"
      ]
    },
    {
      "id": "wedge-salad",
      "categoryId": "soups-salads",
      "name": "Wedge Salad",
      "description": "Iceberg sliced in thirds, sliced boiled egg, blue cheese, dressing, bacon, tomatoes and balsamic.",
      "price": 1900,
      "available": true,
      "imageUrl": "/menu/wedge-salad.jpg",
      "modifierGroupIds": [
        "salad-protein"
      ]
    },
    {
      "id": "homemade-clam-chowder",
      "categoryId": "soups-salads",
      "name": "Homemade Clam Chowder",
      "description": "New England style.",
      "price": 800,
      "available": true,
      "imageUrl": "/menu/homemade-clam-chowder.jpg",
      "modifierGroupIds": [
        "chowder-size"
      ]
    },
    {
      "id": "french-onion-soup",
      "categoryId": "soups-salads",
      "name": "French Onion Soup",
      "description": "",
      "price": 1000,
      "available": true,
      "imageUrl": "/menu/french-onion-soup.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "lobster-roll",
      "categoryId": "handhelds",
      "name": "Lobster Roll",
      "description": "Chilled knuckle-and-claw lobster lightly dressed in lemon-mayo with celery, piled into a butter-toasted split-top brioche.",
      "price": 2400,
      "available": true,
      "imageUrl": "/menu/lobster-roll.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "fish-sandwich",
      "categoryId": "handhelds",
      "name": "Fish Sandwich",
      "description": "Crispy cod fillet, lettuce, onion & tomato with tangy tartar on a toasted brioche.",
      "price": 1900,
      "available": true,
      "imageUrl": "/menu/fish-sandwich.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "mimi-burger",
      "categoryId": "handhelds",
      "name": "Mimi Burger",
      "description": "8 oz flame-grilled burger with lettuce, onion & tomato; choice of cheese and bacon; on a brioche.",
      "price": 1700,
      "available": true,
      "imageUrl": "/menu/mimi-burger.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "fish-tacos",
      "categoryId": "handhelds",
      "name": "Fish Tacos",
      "description": "Fried cod, shredded lettuce, pico de gallo, topped with lemon mayo sauce.",
      "price": 1800,
      "available": true,
      "imageUrl": "/menu/fish-tacos.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "nashville-chicken-sandwich",
      "categoryId": "handhelds",
      "name": "Nashville Chicken Sandwich",
      "description": "Buttermilk-fried chicken, pickles, lettuce, onion & tomato, provolone, bacon and coleslaw on brioche. Hot sauce on the side.",
      "price": 1800,
      "available": true,
      "imageUrl": "/menu/nashville-chicken-sandwich.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "italian-ground-sausage",
      "categoryId": "sandwiches-more",
      "name": "Italian Ground Sausage",
      "description": "Sizzling crumbled Italian sausage in our homemade marinara, finished under a blanket of cheese.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/italian-ground-sausage.jpg",
      "modifierGroupIds": [
        "sandwich-side"
      ]
    },
    {
      "id": "sliced-meatball",
      "categoryId": "sandwiches-more",
      "name": "Sliced Meatball",
      "description": "House meatballs sliced thick, simmered in rich marinara, layered with cheese, and baked in a crusty roll.",
      "price": 1700,
      "available": true,
      "imageUrl": "/menu/sliced-meatball.jpg",
      "modifierGroupIds": [
        "sandwich-side"
      ]
    },
    {
      "id": "chicken-parmesan",
      "categoryId": "sandwiches-more",
      "name": "Chicken Parmesan",
      "description": "Crispy chicken cutlet, hearty marinara and golden melted cheese in a warm grinder roll.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/chicken-parmesan.jpg",
      "modifierGroupIds": [
        "sandwich-side"
      ]
    },
    {
      "id": "eggplant-parmesan",
      "categoryId": "sandwiches-more",
      "name": "Eggplant Parmesan",
      "description": "Lightly breaded eggplant slices with marinara and melted cheese.",
      "price": 1500,
      "available": true,
      "imageUrl": "/menu/eggplant-parmesan.jpg",
      "modifierGroupIds": [
        "sandwich-side"
      ]
    },
    {
      "id": "philly-cheese-sub",
      "categoryId": "sandwiches-more",
      "name": "Philly Cheese Sub",
      "description": "Sautéed onions, peppers & mushrooms with melty cheese on a soft hoagie.",
      "price": 1700,
      "available": true,
      "imageUrl": "/menu/philly-cheese-sub.jpg",
      "modifierGroupIds": [
        "philly-protein",
        "sandwich-side"
      ]
    },
    {
      "id": "italian-cold-cut",
      "categoryId": "sandwiches-more",
      "name": "Italian Cold Cut",
      "description": "Salami, Genoa & Mortadella with provolone, shredded lettuce, ripe tomato, onion, and an oil-and-vinegar drizzle.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/italian-cold-cut.jpg",
      "modifierGroupIds": [
        "sandwich-side"
      ]
    },
    {
      "id": "blt",
      "categoryId": "sandwiches-more",
      "name": "BLT",
      "description": "Crispy bacon, fresh lettuce, tomato and melted cheese on a toasted sub roll.",
      "price": 1500,
      "available": true,
      "imageUrl": "/menu/blt.jpg",
      "modifierGroupIds": [
        "sandwich-side"
      ]
    },
    {
      "id": "roast-beef-grinder",
      "categoryId": "sandwiches-more",
      "name": "Roast Beef Grinder",
      "description": "House roasted, sliced in-house with provolone.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/roast-beef-grinder.jpg",
      "modifierGroupIds": [
        "sandwich-side"
      ]
    },
    {
      "id": "fried-shrimp",
      "categoryId": "fried-plates",
      "name": "Fried Shrimp",
      "description": "",
      "price": 2300,
      "available": true,
      "imageUrl": "/menu/fried-shrimp.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "fried-scallop-platter",
      "categoryId": "fried-plates",
      "name": "Fried Scallop Platter",
      "description": "",
      "price": null,
      "available": true,
      "imageUrl": "/menu/fried-scallop-platter.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "fish-and-chips",
      "categoryId": "fried-plates",
      "name": "Fish & Chips",
      "description": "",
      "price": 2200,
      "available": true,
      "imageUrl": "/menu/fish-and-chips.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "chicken-finger-platter",
      "categoryId": "fried-plates",
      "name": "Chicken Finger Platter",
      "description": "",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/chicken-finger-platter.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "lobster-mac-and-cheese",
      "categoryId": "entrees",
      "name": "Lobster Mac and Cheese",
      "description": "Famous New England lobster with ziti, cheddar-cream and Ritz baked.",
      "price": 2600,
      "available": true,
      "imageUrl": "/menu/lobster-mac-and-cheese.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "grilled-bourbon-steak-tips",
      "categoryId": "entrees",
      "name": "Grilled Bourbon on Steak Tips",
      "description": "Marinated tips char-grilled; served with garlic mashed potatoes and seasonal vegetables.",
      "price": 3100,
      "available": true,
      "imageUrl": "/menu/grilled-bourbon-steak-tips.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "eggplant-or-chicken-parmesan",
      "categoryId": "entrees",
      "name": "Eggplant or Chicken Parmesan",
      "description": "Crispy panko-breaded, baked with mozzarella & house marinara; over linguine.",
      "price": 2400,
      "available": true,
      "imageUrl": "/menu/eggplant-or-chicken-parmesan.jpg",
      "modifierGroupIds": [
        "entree-parm-protein"
      ]
    },
    {
      "id": "chicken-carbonara",
      "categoryId": "entrees",
      "name": "Chicken Carbonara",
      "description": "Pan-seared chicken over tortellini tossed in bacon, peas & Parmesan cream.",
      "price": 2600,
      "available": true,
      "imageUrl": "/menu/chicken-carbonara.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "chicken-piccata",
      "categoryId": "entrees",
      "name": "Chicken Piccata",
      "description": "Lemon-caper white-wine butter sauce over chicken, rice and seasonal vegetables.",
      "price": 2700,
      "available": true,
      "imageUrl": "/menu/chicken-piccata.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "ribeye",
      "categoryId": "entrees",
      "name": "Ribeye",
      "description": "Ribeye finished with garlic butter; served with mashed potatoes and vegetables of the day.",
      "price": 3800,
      "available": true,
      "imageUrl": "/menu/ribeye.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "shrimp-scampi",
      "categoryId": "entrees",
      "name": "Shrimp Scampi",
      "description": "Jumbo shrimp sautéed with garlic, wine, butter, tomatoes & linguine, finished with lemon & basil.",
      "price": 2600,
      "available": true,
      "imageUrl": "/menu/shrimp-scampi.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "pan-seared-scallops",
      "categoryId": "entrees",
      "name": "Pan Seared Scallops",
      "description": "Day boat scallop with homemade garlic butter crust; served with asparagus and mashed potato.",
      "price": null,
      "available": true,
      "imageUrl": "/menu/pan-seared-scallops.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "baked-cod",
      "categoryId": "entrees",
      "name": "Baked Cod",
      "description": "Tender cod topped with a Ritz-cracker & roasted-garlic butter crust, baked until golden; served with rice and seasonal vegetables.",
      "price": 2700,
      "available": true,
      "imageUrl": "/menu/baked-cod.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "mussels-over-pasta",
      "categoryId": "entrees",
      "name": "Mussels over Pasta",
      "description": "Mussels served with pesto cream, marinara, or creamy garlic sauce.",
      "price": null,
      "available": true,
      "imageUrl": "/menu/mussels-over-pasta.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "grilled-salmon",
      "categoryId": "entrees",
      "name": "Grilled Salmon",
      "description": "Flaky salmon in a creamy lemon-ginger sauce with rice and seasonal vegetables.",
      "price": 2800,
      "available": true,
      "imageUrl": "/menu/grilled-salmon.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "cheese-pizza",
      "categoryId": "pizzas",
      "name": "Cheese",
      "description": "Laurinos classic pizza sauce, cheddar blend.",
      "price": 1400,
      "available": true,
      "imageUrl": "/menu/cheese-pizza.jpg",
      "modifierGroupIds": [
        "pizza-size-700"
      ],
      "pizza": {
        "includedToppings": []
      }
    },
    {
      "id": "pesto-lovers-pizza",
      "categoryId": "pizzas",
      "name": "Pesto Lovers",
      "description": "Fresh basil pesto base with diced tomatoes, onions, crumbled feta & melted cheddar.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/pesto-lovers-pizza.jpg",
      "modifierGroupIds": [
        "pizza-size-1200"
      ],
      "pizza": {
        "includedToppings": [
          "pesto",
          "diced-tomatoes",
          "onions",
          "feta"
        ]
      }
    },
    {
      "id": "meat-lovers-pizza",
      "categoryId": "pizzas",
      "name": "Meat Lovers",
      "description": "Sausage, pepperoni, bacon, house meatballs, linguica & sliced ham and ground beef.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/meat-lovers-pizza.jpg",
      "modifierGroupIds": [
        "pizza-size-1300"
      ],
      "pizza": {
        "includedToppings": [
          "sausage",
          "pepperoni",
          "bacon",
          "meatball",
          "linguica",
          "ham"
        ]
      }
    },
    {
      "id": "big-mac-pizza",
      "categoryId": "pizzas",
      "name": "The Big Mac",
      "description": "Seasoned ground beef, house big mac sauce, shredded lettuce, dill pickles & diced onion on a sesame-seed crust.",
      "price": 1700,
      "available": true,
      "imageUrl": "/menu/big-mac-pizza.jpg",
      "modifierGroupIds": [
        "pizza-size-1300"
      ],
      "pizza": {
        "includedToppings": [
          "onions"
        ]
      }
    },
    {
      "id": "greek-pizza",
      "categoryId": "pizzas",
      "name": "The Greek",
      "description": "Garlic layered with baby spinach, roasted red peppers, briny black olives & tangy feta.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/greek-pizza.jpg",
      "modifierGroupIds": [
        "pizza-size-1300"
      ],
      "pizza": {
        "includedToppings": [
          "garlic",
          "spinach",
          "roasted-red-peppers",
          "olives",
          "feta"
        ]
      }
    },
    {
      "id": "vegetarian-pizza",
      "categoryId": "pizzas",
      "name": "Vegetarian",
      "description": "A garden medley of our freshest veggies piled high.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/vegetarian-pizza.jpg",
      "modifierGroupIds": [
        "pizza-size-1200"
      ],
      "pizza": {
        "includedToppings": [
          "mushrooms",
          "green-peppers",
          "onions",
          "olives",
          "diced-tomatoes",
          "broccoli"
        ]
      }
    },
    {
      "id": "buffalo-chicken-pizza",
      "categoryId": "pizzas",
      "name": "Buffalo Chicken",
      "description": "Spicy buffalo-tossed chicken with sharp cheddar.",
      "price": 1700,
      "available": true,
      "imageUrl": "/menu/buffalo-chicken-pizza.jpg",
      "modifierGroupIds": [
        "pizza-size-1200"
      ],
      "pizza": {
        "includedToppings": [
          "chicken"
        ]
      }
    },
    {
      "id": "kitchen-sink-pizza",
      "categoryId": "pizzas",
      "name": "Kitchen Sink",
      "description": "An over-the-top mash-up of meats, veggies & cheeses—everything but the kitchen sink.",
      "price": 1700,
      "available": true,
      "imageUrl": "/menu/kitchen-sink-pizza.jpg",
      "modifierGroupIds": [
        "pizza-size-1200"
      ],
      "pizza": {
        "includedToppings": [
          "pepperoni",
          "sausage",
          "bacon",
          "mushrooms",
          "onions",
          "green-peppers"
        ]
      }
    },
    {
      "id": "tubbys-pie",
      "categoryId": "pizzas",
      "name": "Tubby's Pie",
      "description": "Tangy ranch base topped with roasted chicken, smoky bacon, melty cheddar & crumbled bleu cheese.",
      "price": 1600,
      "available": true,
      "imageUrl": "/menu/tubbys-pie.jpg",
      "modifierGroupIds": [
        "pizza-size-1300"
      ],
      "pizza": {
        "includedToppings": [
          "chicken",
          "bacon"
        ]
      }
    },
    {
      "id": "side-salad",
      "categoryId": "sides",
      "name": "Side Salad",
      "description": "Mixed greens, tomatoes, cucumbers, shredded carrots and red cabbage.",
      "price": 800,
      "available": true,
      "imageUrl": "/menu/side-salad.jpg",
      "modifierGroupIds": [
        "salad-protein"
      ]
    },
    {
      "id": "onion-rings",
      "categoryId": "sides",
      "name": "Onion Rings",
      "description": "",
      "price": 900,
      "available": true,
      "imageUrl": "/menu/onion-rings.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "vegetable-of-the-day",
      "categoryId": "sides",
      "name": "Vegetable of the Day",
      "description": "",
      "price": 700,
      "available": true,
      "imageUrl": "/menu/vegetable-of-the-day.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "lava-cake",
      "categoryId": "desserts",
      "name": "Lava Cake",
      "description": "Warm chocolate cake with a molten center.",
      "price": 1000,
      "available": true,
      "imageUrl": "/menu/lava-cake.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "cheesecake",
      "categoryId": "desserts",
      "name": "Cheesecake",
      "description": "Classic creamy cheesecake on a graham cracker crust.",
      "price": 900,
      "available": true,
      "imageUrl": "/menu/cheesecake.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "cookie-skillet",
      "categoryId": "desserts",
      "name": "Cookie Skillet",
      "description": "Warm chocolate chip cookie baked in a skillet, ready to share.",
      "price": 1100,
      "available": true,
      "imageUrl": "/menu/cookie-skillet.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "fountain-soda",
      "categoryId": "drinks",
      "name": "Fountain Soda",
      "description": "Cola, diet cola, lemon-lime, or ginger ale.",
      "price": 350,
      "available": true,
      "imageUrl": "/menu/fountain-soda.jpg",
      "modifierGroupIds": [
        "fountain-soda-flavor"
      ]
    },
    {
      "id": "fresh-lemonade",
      "categoryId": "drinks",
      "name": "Fresh Lemonade",
      "description": "Fresh-squeezed lemonade served over ice.",
      "price": 400,
      "available": true,
      "imageUrl": "/menu/fresh-lemonade.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "iced-tea",
      "categoryId": "drinks",
      "name": "Iced Tea",
      "description": "Fresh-brewed black iced tea.",
      "price": 350,
      "available": true,
      "imageUrl": "/menu/iced-tea.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "coffee",
      "categoryId": "drinks",
      "name": "Coffee",
      "description": "Freshly brewed hot coffee.",
      "price": 300,
      "available": true,
      "imageUrl": "/menu/coffee.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "hot-tea",
      "categoryId": "drinks",
      "name": "Hot Tea",
      "description": "Assorted hot teas.",
      "price": 300,
      "available": true,
      "imageUrl": "/menu/hot-tea.jpg",
      "modifierGroupIds": []
    },
    {
      "id": "bottled-water",
      "categoryId": "drinks",
      "name": "Bottled Water",
      "description": "Still bottled water.",
      "price": 250,
      "available": true,
      "imageUrl": "/menu/bottled-water.jpg",
      "modifierGroupIds": []
    }
  ],
  "modifierGroups": [
    {
      "id": "wings-sauce",
      "name": "Choose your sauce",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "wings-bbq",
          "name": "BBQ",
          "price": 0
        },
        {
          "id": "wings-buffalo",
          "name": "Buffalo",
          "price": 0
        },
        {
          "id": "wings-sriracha",
          "name": "Sriracha",
          "price": 0
        }
      ]
    },
    {
      "id": "garlic-bread-style",
      "name": "Garlic bread",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "garlic-bread-classic",
          "name": "Garlic Bread",
          "price": 0
        },
        {
          "id": "garlic-bread-cheese",
          "name": "With Cheese",
          "price": 200
        }
      ]
    },
    {
      "id": "fries-size-app",
      "name": "Size",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "fries-app-small",
          "name": "Small",
          "price": 0
        },
        {
          "id": "fries-app-large",
          "name": "Large",
          "price": 400
        }
      ]
    },
    {
      "id": "sandbar-lobster",
      "name": "Add a little surf",
      "minRequired": 0,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "sandbar-add-lobster",
          "name": "Add lobster",
          "price": 1200
        }
      ]
    },
    {
      "id": "salad-protein",
      "name": "Add protein",
      "minRequired": 0,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "protein-chicken",
          "name": "Chicken",
          "price": 800
        },
        {
          "id": "protein-salmon",
          "name": "Salmon",
          "price": 1400
        },
        {
          "id": "protein-steak-tips",
          "name": "Steak Tips",
          "price": 1500
        },
        {
          "id": "protein-lobster",
          "name": "Lobster",
          "price": 1800
        }
      ]
    },
    {
      "id": "chowder-size",
      "name": "Size",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "chowder-cup",
          "name": "Cup",
          "price": 0
        },
        {
          "id": "chowder-bowl",
          "name": "Bowl",
          "price": 250
        }
      ]
    },
    {
      "id": "sandwich-side",
      "name": "Choose a side",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "side-coleslaw",
          "name": "Cole Slaw",
          "price": 0
        },
        {
          "id": "side-potato-salad",
          "name": "Potato Salad",
          "price": 0
        }
      ]
    },
    {
      "id": "philly-protein",
      "name": "Choose your protein",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "philly-steak",
          "name": "Sliced Steak",
          "price": 0
        },
        {
          "id": "philly-chicken",
          "name": "Grilled Chicken",
          "price": 0
        }
      ]
    },
    {
      "id": "entree-parm-protein",
      "name": "Choose your parmesan",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "parm-eggplant",
          "name": "Eggplant",
          "price": 0
        },
        {
          "id": "parm-chicken",
          "name": "Chicken",
          "price": 200
        }
      ]
    },
    {
      "id": "pizza-size-700",
      "name": "Size",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "pizza-small-700",
          "name": "Small",
          "price": 0
        },
        {
          "id": "pizza-large-700",
          "name": "Large",
          "price": 700
        }
      ]
    },
    {
      "id": "pizza-size-1200",
      "name": "Size",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "pizza-small-1200",
          "name": "Small",
          "price": 0
        },
        {
          "id": "pizza-large-1200",
          "name": "Large",
          "price": 1200
        }
      ]
    },
    {
      "id": "pizza-size-1300",
      "name": "Size",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "pizza-small-1300",
          "name": "Small",
          "price": 0
        },
        {
          "id": "pizza-large-1300",
          "name": "Large",
          "price": 1300
        }
      ]
    },
    {
      "id": "fountain-soda-flavor",
      "name": "Choose your flavor",
      "minRequired": 1,
      "maxAllowed": 1,
      "modifiers": [
        {
          "id": "soda-cola",
          "name": "Cola",
          "price": 0
        },
        {
          "id": "soda-diet-cola",
          "name": "Diet Cola",
          "price": 0
        },
        {
          "id": "soda-lemonade",
          "name": "Lemonade",
          "price": 0
        },
        {
          "id": "soda-lemon-lime",
          "name": "Lemon-Lime",
          "price": 0
        },
        {
          "id": "soda-ginger-ale",
          "name": "Ginger Ale",
          "price": 0
        }
      ]
    }
  ]
};

/** Keep these in sync with src/config/tax.ts and src/config/pizza.ts. */
export const TAX_RATE = 0.0625;
export const MAX_QUANTITY = 20;
export const MAX_SPECIAL_INSTRUCTIONS = 240;

export const PIZZA_TOPPING_MAX_PER_HALF = 6;
export const HALF_TOPPING_SAME_PRICE = true;
export const PIZZA_TOPPING_PRICE_CENTS = { small: 100, large: 200 } as const;
export const PIZZA_EXTRA_CHEESE_CENTS = { small: 500, large: 800 } as const;
export const PIZZA_GLUTEN_FREE_CENTS = 700;

export const PIZZA_TOPPINGS = [
  { id: "artichoke", name: "Artichoke" },
  { id: "anchovy", name: "Anchovy" },
  { id: "bacon", name: "Bacon" },
  { id: "basil", name: "Basil" },
  { id: "broccoli", name: "Broccoli" },
  { id: "chicken", name: "Chicken" },
  { id: "eggplant", name: "Eggplant" },
  { id: "diced-tomatoes", name: "Diced Tomatoes" },
  { id: "feta", name: "Feta" },
  { id: "garlic", name: "Garlic" },
  { id: "green-peppers", name: "Green Peppers" },
  { id: "ham", name: "Ham" },
  { id: "jalapenos", name: "Jalapeños" },
  { id: "linguica", name: "Linguica" },
  { id: "meatball", name: "Meatball" },
  { id: "mushrooms", name: "Mushrooms" },
  { id: "olives", name: "Olives" },
  { id: "onions", name: "Onions" },
  { id: "pepperoni", name: "Pepperoni" },
  { id: "pesto", name: "Pesto" },
  { id: "pineapple", name: "Pineapple" },
  { id: "ricotta", name: "Ricotta" },
  { id: "salami", name: "Salami" },
  { id: "spinach", name: "Spinach" },
  { id: "sausage", name: "Sausage" },
  { id: "roasted-red-peppers", name: "Roasted Red Peppers" },
] as const;

export const PIZZA_TOPPING_NAMES: Record<string, string> = Object.fromEntries(
  PIZZA_TOPPINGS.map((topping) => [topping.id, topping.name]),
);
