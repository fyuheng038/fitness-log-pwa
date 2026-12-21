import type { AppData } from './types.ts';
import {
  emptyNutritionLog,
  estimatePlate,
  foodCatalog,
  forAmount,
  nutrients,
  sumNutrition,
  nutritionFromLabel,
  riceSizes,
  type FoodEntry,
  type NutrientValues,
  type Meal,
  type NutritionLog,
  type PlatePortions,
  type Dish,
  type LabelPortion,
  type DiarySettings,
} from './nutrition.ts';
export type SavedDish = Dish & Pick<FoodEntry, 'id' | 'meal' | 'date'>;
export const day = (ago = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  return d.toLocaleDateString('sv-SE');
};
export const keys = nutrients.map((n) => n.key);
export const num = (n: number | null) => (n === null ? '—' : Math.round(n).toLocaleString('en-US'));
export const uid = () => crypto.randomUUID();
export const goal = (
  energy: number | null,
  protein: number | null,
  carbs: number | null,
  fat: number | null,
): NutrientValues => ({ energy, protein, carbs, fat });
export const scaled = (values: NutrientValues, n: number) =>
  Object.fromEntries(keys.map((k) => [k, values[k] === null ? null : values[k] * n])) as NutrientValues;
export const sum = (list: Dish[]) => sumNutrition(list).totals;
const names: Record<string, string> = {
  rice: '米饭',
  chicken: '鸡胸肉',
  drumstick: '带皮鸡腿',
  egg: '水煮蛋',
  oats: '燕麦片',
  milk: '全脂牛奶',
  broccoli: '西兰花',
  banana: '香蕉',
  salmon: '三文鱼',
  tofu: '北豆腐',
  potato: '烤红薯',
  yogurt: '希腊酸奶',
  whey: '乳清蛋白粉',
};
const sizes: Record<string, number> = {
  rice: 150,
  chicken: 150,
  drumstick: 100,
  egg: 50,
  oats: 50,
  milk: 250,
  broccoli: 150,
  banana: 110,
  salmon: 160,
  tofu: 150,
  potato: 200,
  yogurt: 200,
  whey: 30,
};
export function dish(
  name: string,
  base: NutrientValues,
  unit: Dish['unit'] = '份',
  qty = 1,
  extra: Partial<Dish> = {},
): Dish {
  return { name, base, unit, qty, nutrition: scaled(base, qty), ...extra };
}
export function plate(legs: 1 | 2 = 2, rice = 225, qty = 1, chicken: PlatePortions['chicken'] = 100) {
  const n = estimatePlate({ legs, rice, chicken });
  return dish(legs === 2 ? '沙县双腿饭' : '沙县鸡腿饭', n, '份', qty, { legs, rice, chicken });
}
export const foods = Object.fromEntries(
  foodCatalog.map(({ id, per100, unit }) => {
    const single = id === 'egg' || id === 'banana';
    return [
      id,
      dish(
        names[id],
        forAmount(per100, single ? sizes[id] : 1),
        single ? (id === 'egg' ? '个' : '根') : unit,
        single ? 1 : sizes[id],
        { key: id, grams: sizes[id] },
      ),
    ];
  }),
);
export const changeQty = (d: Dish, q: number): Dish => ({
  ...d,
  qty: q,
  nutrition: scaled(d.base, q),
  label: d.label ? { ...d.label, amount: q } : undefined,
});
export const portion = (d: Dish) =>
  d.qty +
  ' ' +
  d.unit +
  (d.legs
    ? ' · 米饭 ' + d.rice + ' g'
    : d.unit === '个' || d.unit === '根'
      ? ' · 约 ' + Math.round(d.qty * (d.grams ?? 1)) + ' g'
      : '');
export const catalog = [
  plate(),
  plate(1),
  foods.egg,
  foods.whey,
  ...Object.values(foods).filter((f) => !['egg', 'whey'].includes(f.key ?? '')),
];
export const settings = [
  [goal(2400, 150, 300, 67), goal(2150, 150, 235, 68)],
  [goal(2200, 140, 260, 67), goal(2000, 140, 215, 64)],
  [goal(1900, 135, 205, 60), goal(1700, 135, 160, 58)],
];

export function labelDish(name: string, label: LabelPortion): Dish {
  return dish(
    name,
    nutritionFromLabel({ ...label, amount: 1 }),
    label.basis === 'serving' ? '份' : label.basis,
    label.amount,
    { label, nutrition: nutritionFromLabel(label) },
  );
}

export function toDish(e: FoodEntry): SavedDish {
  const { id, date, meal, name, nutrition } = e;
  const common = { id, date, meal, name, nutrition };
  switch (e.source) {
    case 'label':
      return { ...labelDish(name, e.label), ...common };
    case 'estimate':
      return { ...plate(e.portions.legs, e.portions.rice, 1, e.portions.chicken), ...common };
    case 'catalog': {
      const f = Object.hasOwn(foods, e.foodId) ? foods[e.foodId] : undefined;
      const count = f?.grams && (f.unit === '个' || f.unit === '根') && e.amount % f.grams === 0;
      const qty = count ? e.amount / f.grams! : e.amount;
      return {
        ...dish(name, scaled(nutrition, 1 / qty), count ? f.unit : e.unit, qty, {
          key: e.foodId,
          grams: f?.grams,
        }),
        ...common,
      };
    }
    case 'manual':
      return { ...(e.serving ?? dish(name, nutrition)), ...common };
  }
}

// Reuse the original source formats whenever possible. Never copy a diary ID into favorites.
export function asFavorite(d: Dish): Dish {
  const { name, base, qty, unit, nutrition, parts, key, grams, label, legs, rice, chicken } = d;
  return { name, base, qty, unit, nutrition, parts, key, grams, label, legs, rice, chicken };
}
export function record(d: Dish, date: string, meal: Meal, id: string = uid()): FoodEntry {
  const { name, nutrition, key, label, unit, qty, legs, rice, chicken, parts, base } = d;
  const common = { name, nutrition, date, meal, id };
  if (label) return { ...common, source: 'label', label };
  if (key) {
    const amount = unit === '个' || unit === '根' ? qty * (d.grams ?? 1) : qty;
    return { ...common, source: 'catalog', foodId: key, amount, unit: unit === 'ml' ? 'ml' : 'g' };
  }
  const size = riceSizes.find(([n]) => n === rice);
  if (legs && size && chicken && qty === 1)
    return { ...common, source: 'estimate', portions: { legs, rice: size[0], chicken } };
  return { ...common, source: 'manual', serving: { base, unit, qty, legs, rice, chicken, parts } };
}

export function preferences(log: NutritionLog = emptyNutritionLog): DiarySettings {
  if (log.diary) return log.diary;
  const targets = structuredClone(settings);
  if (keys.some((k) => log.goals[k] !== null)) targets[1] = [{ ...log.goals }, { ...log.goals }];
  return { mode: 1, targets, water: {}, waterGoal: 2000, manual: {}, favorites: [] };
}
export const training = (data: AppData, date: string) =>
  data.nutrition?.diary?.manual[date] ?? data.trainings.some((t) => t.date === date);
export function goalsFor(data: AppData, date: string) {
  const { mode, targets } = preferences(data.nutrition);
  return targets[mode][training(data, date) ? 0 : 1];
}
export const example = '中午吃了一份沙县双腿饭，米饭只吃了一半，另外吃了两个鸡蛋';
export function parseMeal(raw: string) {
  const chinese: Record<string, number> = {
    一: 1,
    二: 2,
    两: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  };
  let text = raw
    .normalize('NFKC')
    .replace(/[一二两三四五六七八九]/g, (c) => String(chinese[c]))
    .replace(/毫升/gi, 'ml')
    .replace(/公斤|千克/gi, 'kg')
    .replaceAll('克', 'g')
    .replace(/\s/g, '')
    .toLowerCase();
  const list: Dish[] = [];
  const side = text.match(/(\d+(?:\.\d+)?)g(?:熟)?米饭|米饭(?:吃了)?(\d+(?:\.\d+)?)g/);
  const rice = /半份饭|半碗|半米饭|饭[^,。]{0,6}半|米饭减半/.test(text)
    ? 112.5
    : /不要米饭|没吃米饭|不吃饭/.test(text)
      ? 0
      : /少饭/.test(text)
        ? 150
        : /加饭/.test(text)
          ? 300
          : side
            ? Number(side[1] || side[2])
            : 225;
  const combo = /(?:沙县)?(?:双(?:鸡)?腿饭|2个?鸡腿饭|鸡腿饭|单腿饭)/.exec(text);
  if (combo) {
    const count = Number(text.slice(0, combo.index).match(/(\d+(?:\.\d+)?)份$/)?.[1] || 1);
    list.push(plate(/双|2/.test(combo[0]) ? 2 : 1, rice, count));
    text = text.replace(combo[0], '');
  }
  const aliases = {
    egg: '水煮鸡蛋|水煮蛋|鸡蛋|煮蛋',
    whey: '乳清蛋白粉|蛋白粉',
    yogurt: '原味希腊酸奶|希腊酸奶|酸奶',
    chicken: '鸡胸肉|鸡胸',
    milk: '纯牛奶|全脂牛奶|牛奶',
    rice: '白米饭|米饭',
    oats: '燕麦片|燕麦',
    banana: '香蕉',
    broccoli: '西兰花',
    potato: '红薯|地瓜',
    salmon: '三文鱼',
    tofu: '北豆腐|豆腐',
    drumstick: '带皮鸡腿|鸡腿',
  };
  for (const [id, pattern] of Object.entries(aliases)) {
    if (combo && id === 'rice') continue;
    const match = text.match(new RegExp(pattern));
    if (!match) continue;
    const f = foods[id];
    const before = text
      .slice(0, match.index)
      .match(/(\d+(?:\.\d+)?|半)(kg|ml|g|个|勺|杯|盒|根|碗|份|包)(?:的|熟)?$/);
    const after = text
      .slice(match.index! + match[0].length)
      .match(/^(\d+(?:\.\d+)?|半)(kg|ml|g|个|勺|杯|盒|根|碗|份|包)/);
    const amount = before || after;
    const n = amount ? (amount[1] === '半' ? 0.5 : Number(amount[1])) : 1;
    const physical = ['kg', 'g', 'ml'].includes(amount?.[2] ?? '');
    const q = physical ? n * (amount?.[2] === 'kg' ? 1000 : 1) : n * f.qty;
    if (physical && ['个', '根'].includes(f.unit))
      list.push(dish(f.name, scaled(f.base, 1 / f.grams!), 'g', q, { key: id, grams: f.grams }));
    else list.push(changeQty(f, q));
  }
  return list.filter(
    (f) => f.qty > 0 && f.qty <= 5000 && (f.nutrition.energy ?? 0) <= 20000 && (f.rice ?? 0) <= 5000,
  );
}
