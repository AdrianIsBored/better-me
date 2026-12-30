/**
 * Everyday foods bundled with the app (not rows in the user's table).
 *
 * Protein and calories per 100 g come from USDA FoodData Central, SR Legacy
 * (nutrients 203 and 208), https://fdc.nal.usda.gov, looked up by the `fdcId`
 * on each row. Serving weights are typical household portions, so every value
 * shown is approximate. Never change or reuse an `id`: favourites refer to it.
 */
import type { FoodOption } from './logic';

export const FOOD_CATEGORIES = [
  'Eggs & dairy',
  'Meat & fish',
  'Beans, tofu & nuts',
  'Grains & bread',
  'Fruit',
  'Veg & potatoes',
  'Extras',
] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export interface CommonFood extends FoodOption {
  ref: string;
  category: FoodCategory;
  serving: string;
  grams: number;
  fdcId: number;
}

// id, name, search keywords, serving, grams, servings step, protein /100 g, kcal /100 g, fdcId
type Row = [string, string, string, string, number, number, number, number, number];

const ROWS: Record<FoodCategory, Row[]> = {
  'Eggs & dairy': [
    ['egg', 'Egg', 'eggs whole raw', '1 large egg', 50, 1, 12.6, 143, 171287],
    ['egg-boiled', 'Boiled egg', 'eggs hard boiled', '1 large egg', 50, 1, 12.6, 155, 173424],
    ['egg-fried', 'Fried egg', 'eggs', '1 large egg', 46, 1, 13.6, 196, 173423],
    ['egg-scrambled', 'Scrambled egg', 'eggs omelette', '1 large egg', 61, 1, 9.99, 149, 172187],
    ['egg-white', 'Egg white', 'eggs whites', '1 large white (raw)', 33, 1, 10.9, 52, 172183],
    ['milk-whole', 'Whole milk', 'full fat', '1 glass (250 ml)', 258, 0.5, 3.15, 61, 171265],
    ['milk-semi', 'Semi-skimmed milk', '2% reduced fat', '1 glass (250 ml)', 258, 0.5, 3.3, 50, 171267],
    ['milk-skim', 'Skimmed milk', 'skim nonfat fat free', '1 glass (250 ml)', 258, 0.5, 3.37, 34, 171269],
    ['soy-milk', 'Soy milk', 'soya', '1 glass (250 ml)', 255, 0.5, 2.86, 33, 175215],
    ['almond-milk', 'Almond milk', '', '1 glass (250 ml)', 250, 0.5, 0.4, 15, 174832],
    ['greek-yogurt-0', 'Greek yoghurt 0%', 'yogurt nonfat fat free', '170 g pot', 170, 0.5, 10.2, 59, 170894],
    ['greek-yogurt', 'Greek yoghurt', 'yogurt full fat', '170 g pot', 170, 0.5, 9, 97, 171304],
    ['yogurt', 'Plain yoghurt', 'yogurt natural whole', '170 g pot', 170, 0.5, 3.47, 61, 171284],
    ['yogurt-lowfat', 'Low-fat yoghurt', 'yogurt natural', '170 g pot', 170, 0.5, 5.25, 63, 170886],
    ['cottage-cheese', 'Cottage cheese', 'low fat', '100 g', 100, 0.5, 10.4, 81, 172182],
    ['cheddar', 'Cheddar', 'cheese', '30 g', 30, 0.5, 22.9, 403, 173414],
    ['mozzarella', 'Mozzarella', 'cheese', '30 g', 30, 0.5, 22.2, 299, 170845],
    ['feta', 'Feta', 'cheese', '30 g', 30, 0.5, 14.2, 265, 173420],
    ['parmesan', 'Parmesan', 'cheese', '10 g grated', 10, 1, 35.8, 392, 170848],
    ['cream-cheese', 'Cream cheese', 'spread', '30 g', 30, 0.5, 6.15, 350, 173418],
    ['whey', 'Whey protein', 'powder shake isolate', '1 scoop (30 g)', 30, 0.5, 78.1, 352, 173180],
  ],
  'Meat & fish': [
    ['chicken-breast', 'Chicken breast', 'roasted grilled', '100 g cooked', 100, 0.25, 31, 165, 171477],
    ['chicken-breast-raw', 'Chicken breast, raw', 'uncooked', '100 g raw', 100, 0.25, 22.5, 120, 171077],
    ['chicken-thigh', 'Chicken thigh', 'roasted', '100 g cooked', 100, 0.25, 24.8, 179, 172388],
    ['turkey-breast', 'Turkey breast', 'roasted', '100 g cooked', 100, 0.25, 30.1, 147, 171496],
    ['turkey-mince', 'Turkey mince', 'ground', '100 g cooked', 100, 0.25, 27.4, 203, 171506],
    ['beef-mince-15', 'Beef mince 15%', 'ground burger', '100 g cooked', 100, 0.25, 25.9, 250, 174032],
    ['beef-mince-20', 'Beef mince 20%', 'ground burger', '100 g cooked', 100, 0.25, 25.8, 270, 171797],
    ['beef-mince-lean-raw', 'Beef mince 7%, raw', 'ground lean uncooked', '100 g raw', 100, 0.25, 20.8, 152, 173110],
    ['sirloin', 'Sirloin steak', 'beef grilled', '100 g cooked', 100, 0.25, 29, 219, 169458],
    ['pork-chop', 'Pork chop', 'loin fried', '100 g cooked', 100, 0.25, 26.8, 256, 168293],
    ['bacon', 'Bacon', 'pork rasher', '1 cooked slice', 8, 1, 33.9, 468, 168322],
    ['ham', 'Ham', 'pork sliced deli', '1 slice (28 g)', 28, 1, 16.6, 164, 173864],
    ['sausage', 'Pork sausage', 'link banger', '1 cooked sausage (50 g)', 50, 1, 18.5, 325, 174578],
    ['salmon', 'Salmon', 'fish', '100 g cooked', 100, 0.25, 22.1, 206, 175168],
    ['salmon-raw', 'Salmon, raw', 'fish sashimi', '100 g raw', 100, 0.25, 20.4, 208, 175167],
    ['tuna', 'Canned tuna', 'fish tin', '100 g drained', 100, 0.25, 25.5, 116, 171986],
    ['sardines', 'Canned sardines', 'fish tin', '100 g drained', 100, 0.25, 24.6, 208, 175139],
    ['mackerel-raw', 'Mackerel, raw', 'fish', '100 g raw', 100, 0.25, 18.6, 205, 175119],
    ['cod', 'Cod', 'white fish', '100 g cooked', 100, 0.25, 22.8, 105, 171956],
    ['prawns', 'Prawns', 'shrimp', '100 g cooked', 100, 0.25, 24, 99, 175180],
  ],
  'Beans, tofu & nuts': [
    ['tofu', 'Firm tofu', 'raw bean curd soya', '100 g raw', 100, 0.25, 17.3, 144, 172475],
    ['tempeh', 'Tempeh', 'soya', '100 g', 100, 0.25, 20.3, 192, 174272],
    ['edamame', 'Edamame', 'soya beans', '100 g prepared', 100, 0.25, 11.9, 121, 168411],
    ['lentils', 'Lentils', 'dal dhal boiled', '100 g cooked', 100, 0.25, 9.02, 116, 172421],
    ['chickpeas', 'Chickpeas', 'garbanzo boiled', '100 g cooked', 100, 0.25, 8.86, 164, 173757],
    ['black-beans', 'Black beans', 'boiled', '100 g cooked', 100, 0.25, 8.86, 132, 173735],
    ['kidney-beans', 'Kidney beans', 'red', '100 g', 100, 0.25, 5.22, 84, 173741],
    ['baked-beans', 'Baked beans', 'canned tin', '100 g', 100, 0.25, 4.75, 94, 175182],
    ['hummus', 'Hummus', 'houmous chickpea dip', '2 tbsp (30 g)', 30, 0.5, 7.78, 237, 174289],
    ['peanut-butter', 'Peanut butter', 'spread', '1 tbsp (16 g)', 16, 0.5, 22.2, 598, 172470],
    ['peanuts', 'Peanuts', 'nuts raw', 'small handful (28 g)', 28, 0.5, 25.8, 567, 172430],
    ['almonds', 'Almonds', 'nuts', 'small handful (28 g)', 28, 0.5, 21.2, 579, 170567],
    ['cashews', 'Cashews', 'nuts raw', 'small handful (28 g)', 28, 0.5, 18.2, 553, 170162],
    ['walnuts', 'Walnuts', 'nuts', 'small handful (28 g)', 28, 0.5, 15.2, 654, 170187],
    ['chia', 'Chia seeds', 'dried', '1 tbsp (12 g)', 12, 0.5, 16.5, 486, 170554],
    ['pumpkin-seeds', 'Pumpkin seeds', 'kernels', '1 tbsp (10 g)', 10, 0.5, 30.2, 559, 170556],
    ['sunflower-seeds', 'Sunflower seeds', 'kernels', '1 tbsp (10 g)', 10, 0.5, 20.8, 584, 170562],
  ],
  'Grains & bread': [
    ['oats', 'Oats', 'porridge oatmeal raw', '40 g dry', 40, 0.25, 13.2, 379, 173904],
    ['porridge', 'Porridge', 'oats oatmeal cooked', '1 bowl with water (250 g)', 250, 0.5, 2.54, 71, 173905],
    ['rice-white', 'White rice', 'boiled', '100 g cooked', 100, 0.25, 2.69, 130, 168878],
    ['rice-white-raw', 'White rice, raw', 'uncooked dry', '50 g raw', 50, 0.25, 7.13, 365, 169756],
    ['rice-brown', 'Brown rice', 'boiled', '100 g cooked', 100, 0.25, 2.74, 123, 169704],
    ['pasta', 'Pasta', 'spaghetti noodles', '100 g cooked', 100, 0.25, 5.8, 158, 168928],
    ['pasta-wholewheat', 'Wholewheat pasta', 'spaghetti wholemeal', '100 g cooked', 100, 0.25, 5.99, 149, 168910],
    ['quinoa', 'Quinoa', '', '100 g cooked', 100, 0.25, 4.4, 120, 168917],
    ['couscous', 'Couscous', '', '100 g cooked', 100, 0.25, 3.79, 112, 169700],
    ['bread-white', 'White bread', 'toast', '1 slice', 29, 1, 8.85, 266, 174924],
    ['bread-wholemeal', 'Wholemeal bread', 'toast wholewheat brown', '1 slice', 32, 1, 12.4, 252, 172688],
    ['pita', 'Pitta bread', 'pita', '1 pitta (60 g)', 60, 0.5, 9.1, 275, 174915],
    ['bagel', 'Bagel', 'plain bread', '1 bagel (100 g)', 100, 0.5, 10.6, 264, 174899],
    ['tortilla', 'Flour tortilla', 'wrap', '1 tortilla (45 g)', 45, 1, 8.2, 306, 175037],
    ['cornflakes', 'Corn flakes', 'cereal', '30 g dry', 30, 0.5, 5.9, 384, 174648],
  ],
  Fruit: [
    ['banana', 'Banana', 'bananas', '1 medium', 118, 0.5, 1.09, 89, 173944],
    ['apple', 'Apple', 'apples', '1 medium', 182, 0.5, 0.26, 52, 171688],
    ['orange', 'Orange', 'oranges', '1 medium', 131, 0.5, 0.94, 47, 169097],
    ['orange-juice', 'Orange juice', 'fresh', '1 glass (250 ml)', 250, 0.5, 0.7, 45, 169098],
    ['blueberries', 'Blueberries', 'berries', '100 g', 100, 0.5, 0.74, 57, 171711],
    ['strawberries', 'Strawberries', 'berries', '150 g', 150, 0.5, 0.67, 32, 167762],
    ['grapes', 'Grapes', '', '100 g', 100, 0.5, 0.72, 69, 174683],
    ['mango', 'Mango', '', '1 cup pieces (165 g)', 165, 0.5, 0.82, 60, 169910],
    ['avocado', 'Avocado', '', 'half (100 g)', 100, 0.5, 2, 160, 171705],
    ['date', 'Medjool date', 'dates', '1 date', 24, 1, 1.81, 277, 168191],
  ],
  'Veg & potatoes': [
    ['potato-boiled', 'Boiled potatoes', 'potato', '100 g cooked', 100, 0.25, 1.87, 87, 170438],
    ['potato-baked', 'Baked potato', 'jacket', '1 medium (170 g)', 170, 0.5, 2.5, 93, 170093],
    ['sweet-potato', 'Sweet potato', '', '1 medium baked (115 g)', 115, 0.5, 2.01, 90, 168483],
    ['chips', 'Oven chips', 'french fries steak fries', '100 g cooked', 100, 0.25, 2.57, 148, 168445],
    ['broccoli', 'Broccoli', 'boiled', '100 g cooked', 100, 0.5, 2.38, 35, 169967],
    ['cauliflower', 'Cauliflower', '', '100 g raw', 100, 0.5, 1.92, 25, 169986],
    ['spinach', 'Spinach', 'salad', '30 g raw', 30, 0.5, 2.86, 23, 168462],
    ['tomato', 'Tomato', 'tomatoes salad', '1 medium', 123, 0.5, 0.88, 18, 170457],
    ['carrot', 'Carrot', 'carrots', '1 medium raw', 61, 0.5, 0.93, 41, 170393],
    ['courgette', 'Courgette', 'zucchini', '100 g raw', 100, 0.5, 1.21, 17, 169291],
    ['peas', 'Peas', 'green', '80 g cooked', 80, 0.5, 5.36, 84, 170420],
    ['sweetcorn', 'Sweetcorn', 'corn maize', '100 g cooked', 100, 0.5, 3.41, 96, 169999],
  ],
  Extras: [
    ['pizza-cheese', 'Cheese pizza', 'margherita', '100 g cooked', 100, 0.5, 10.4, 268, 170317],
    ['pizza-pepperoni', 'Pepperoni pizza', '', '100 g cooked', 100, 0.5, 14.4, 274, 172096],
    ['olive-oil', 'Olive oil', '', '1 tbsp', 13.5, 0.5, 0, 884, 171413],
    ['butter', 'Butter', 'salted', '1 tsp (5 g)', 5, 1, 0.85, 717, 173410],
    ['mayonnaise', 'Mayonnaise', 'mayo', '1 tbsp', 14, 0.5, 0.96, 680, 171009],
    ['honey', 'Honey', '', '1 tbsp', 21, 0.5, 0.3, 304, 169640],
    ['sugar', 'Sugar', 'white granulated', '1 tsp', 4, 1, 0, 387, 169655],
    ['dark-chocolate', 'Dark chocolate', '70-85% cacao', '2 squares (20 g)', 20, 0.5, 7.79, 598, 170273],
    ['ice-cream', 'Vanilla ice cream', '', '1 scoop (66 g)', 66, 0.5, 3.5, 207, 167575],
    ['cola', 'Cola', 'soda fizzy drink', '1 can (355 ml)', 370, 0.5, 0, 42, 174852],
  ],
};

/**
 * Longer names these foods used to have. Logged entries keep the name of their day, so without this
 * their history would no longer lead to the food. Searching finds them too. Never remove one.
 */
const FORMER_NAMES: Record<string, string> = {
  'egg-boiled': 'Egg, boiled',
  'egg-fried': 'Egg, fried',
  'egg-scrambled': 'Egg, scrambled',
  'milk-whole': 'Milk, whole',
  'milk-semi': 'Milk, semi-skimmed',
  'milk-skim': 'Milk, skimmed',
  'soy-milk': 'Soy milk, unsweetened',
  'almond-milk': 'Almond milk, unsweetened',
  'greek-yogurt-0': 'Greek yoghurt, 0% fat',
  'greek-yogurt': 'Greek yoghurt, whole milk',
  yogurt: 'Yoghurt, plain',
  'yogurt-lowfat': 'Yoghurt, plain low fat',
  'cottage-cheese': 'Cottage cheese, 2%',
  'chicken-breast': 'Chicken breast, cooked',
  'chicken-thigh': 'Chicken thigh, cooked',
  'turkey-breast': 'Turkey breast, cooked',
  'turkey-mince': 'Turkey mince, cooked',
  'beef-mince-15': 'Beef mince 15% fat, cooked',
  'beef-mince-20': 'Beef mince 20% fat, cooked',
  'beef-mince-lean-raw': 'Beef mince 7% fat, raw',
  sirloin: 'Sirloin steak, cooked',
  'pork-chop': 'Pork chop, cooked',
  bacon: 'Bacon, cooked',
  sausage: 'Pork sausage, cooked',
  salmon: 'Salmon, cooked',
  tuna: 'Tuna, canned in water',
  sardines: 'Sardines, canned in oil',
  cod: 'Cod, cooked',
  prawns: 'Prawns, cooked',
  tofu: 'Tofu, firm',
  lentils: 'Lentils, cooked',
  chickpeas: 'Chickpeas, cooked',
  'black-beans': 'Black beans, cooked',
  'kidney-beans': 'Kidney beans, canned',
  oats: 'Oats, dry',
  porridge: 'Porridge, made with water',
  'rice-white': 'Rice, white, cooked',
  'rice-white-raw': 'Rice, white, raw',
  'rice-brown': 'Rice, brown, cooked',
  pasta: 'Pasta, cooked',
  'pasta-wholewheat': 'Pasta, wholewheat, cooked',
  quinoa: 'Quinoa, cooked',
  couscous: 'Couscous, cooked',
  'bread-white': 'Bread, white',
  'bread-wholemeal': 'Bread, wholemeal',
  tortilla: 'Tortilla, flour',
  date: 'Date, Medjool',
  'potato-boiled': 'Potatoes, boiled',
  'potato-baked': 'Potato, baked',
  'sweet-potato': 'Sweet potato, baked',
  broccoli: 'Broccoli, cooked',
  cauliflower: 'Cauliflower, raw',
  spinach: 'Spinach, raw',
  carrot: 'Carrot, raw',
  courgette: 'Courgette, raw',
  peas: 'Peas, cooked',
  sweetcorn: 'Sweetcorn, cooked',
  'pizza-cheese': 'Pizza, cheese',
  'pizza-pepperoni': 'Pizza, pepperoni',
  'ice-cream': 'Ice cream, vanilla',
};

export const COMMON_FOODS: CommonFood[] = FOOD_CATEGORIES.flatMap((category) =>
  ROWS[category].map(([ref, name, keywords, serving, grams, step, protein100, kcal100, fdcId]) => ({
    key: `common:${ref}`,
    ref,
    name,
    formerName: FORMER_NAMES[ref],
    keywords: [keywords, FORMER_NAMES[ref]].filter(Boolean).join(' '),
    category,
    serving,
    grams,
    step,
    protein: Math.round(protein100 * grams * 0.1) / 10,
    calories: Math.round((kcal100 * grams) / 100),
    favourite: false,
    fdcId,
  })),
);

export const commonFood = (id: string) => COMMON_FOODS.find((f) => f.ref === id);

/** Fill up the menu's first page until the user has a history of their own. */
export const STARTER_IDS = [
  'egg', 'chicken-breast', 'rice-white', 'greek-yogurt-0', 'milk-semi', 'bread-wholemeal',
  'banana', 'tuna', 'oats', 'whey', 'peanut-butter', 'pasta',
];
