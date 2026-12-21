export const nutrients = [
  { key: 'energy', label: '热量', unit: 'kcal', limit: 20000 },
  { key: 'protein', label: '蛋白质', unit: 'g', limit: 2000 },
  { key: 'carbs', label: '碳水', unit: 'g', limit: 2000 },
  { key: 'fat', label: '脂肪', unit: 'g', limit: 2000 },
] as const;

export type Nutrient = (typeof nutrients)[number]['key'];
export type NutrientValues = Record<Nutrient, number | null>;
export const meals = [
  { key: 'breakfast', label: '早餐' },
  { key: 'lunch', label: '午餐' },
  { key: 'dinner', label: '晚餐' },
  { key: 'snack', label: '加餐' },
] as const;
export type Meal = (typeof meals)[number]['key'];

export const riceSizes = [
  [150, '少饭'],
  [225, '正常饭量'],
  [300, '加饭'],
] as const;
export const chickenSizes = [
  [75, '偏小'],
  [100, '中等'],
  [125, '偏大'],
] as const;
export type PlatePortions = {
  legs: 1 | 2;
  rice: (typeof riceSizes)[number][0];
  chicken: (typeof chickenSizes)[number][0];
};
export const defaultPlate: PlatePortions = { legs: 1, rice: 225, chicken: 100 };

type EntryDetails = {
  id: string;
  date: string;
  meal: Meal;
  name: string;
  nutrition: NutrientValues;
};
export type LabelBasis = 'g' | 'ml' | 'serving';
export type EnergyUnit = 'kJ' | 'kcal';
export type LabelPortion = {
  basis: LabelBasis;
  energyUnit: EnergyUnit;
  values: NutrientValues;
  amount: number;
  packageAmount?: number;
};
export type FoodEntry = EntryDetails &
  (
    | { source: 'catalog'; foodId: string; amount: number; unit: 'g' | 'ml' }
    | { source: 'manual'; serving?: Serving }
    | { source: 'estimate'; portions: PlatePortions }
    | { source: 'label'; label: LabelPortion }
  );

export type Serving = {
  base: NutrientValues;
  unit: '份' | 'g' | 'ml' | '个' | '根';
  qty: number;
  parts?: string;
  legs?: 1 | 2;
  rice?: number;
  chicken?: PlatePortions['chicken'];
};
export type Dish = Serving & {
  name: string;
  nutrition: NutrientValues;
  key?: string;
  grams?: number;
  label?: LabelPortion;
};
export type DiarySettings = {
  targets: NutrientValues[][];
  mode: number;
  waterGoal: number;
  water: Record<string, number>;
  manual: Record<string, boolean | null>;
  favorites: Dish[];
};
export type NutritionLog = { entries: FoodEntry[]; goals: NutrientValues; diary?: DiarySettings };
export const emptyNutritionValues: NutrientValues = { energy: null, protein: null, carbs: null, fat: null };
export const emptyNutritionLog: NutritionLog = { entries: [], goals: emptyNutritionValues };

type ReferenceValues = Record<Nutrient, number>;
type FoodReference = {
  id: string;
  name: string;
  unit: 'g' | 'ml';
  per100: ReferenceValues;
  aliases: string;
};

// Cooked values are for edible portions. These references estimate unbranded foods.
// https://www.ars.usda.gov/ARSUserFiles/80400535/Data/SR/SR28/reports/sr28fg20.pdf#page=334
// https://www.ars.usda.gov/ARSUserFiles/80400525/Data/SR27/reports/sr27fg05.pdf#page=184
const cookedRice = { energy: 130, protein: 2.69, carbs: 28.17, fat: 0.28 };
const cookedDrumstick = { energy: 191, protein: 23.35, carbs: 0, fat: 10.15 };
const sidesAndGravy = { energy: 80, protein: 2, carbs: 8, fat: 4.5 };

const foodRows: [string, string, 'g' | 'ml', number, number, number, number, string][] = [
  [
    'rice',
    '米饭（熟）',
    'g',
    cookedRice.energy,
    cookedRice.protein,
    cookedRice.carbs,
    cookedRice.fat,
    '白米饭 大米',
  ],
  ['chicken', '鸡胸肉（熟）', 'g', 165, 31, 0, 3.6, '鸡肉'],
  [
    'drumstick',
    '带皮鸡腿（熟）',
    'g',
    cookedDrumstick.energy,
    cookedDrumstick.protein,
    0,
    cookedDrumstick.fat,
    '鸡腿 鸡小腿',
  ],
  ['egg', '鸡蛋（水煮）', 'g', 155, 12.6, 1.1, 10.6, '水煮蛋'],
  ['oats', '燕麦片（干）', 'g', 379, 13.2, 67.7, 6.5, '燕麦 麦片'],
  ['milk', '全脂牛奶', 'ml', 62, 3.2, 4.8, 3.5, '纯牛奶'],
  ['broccoli', '西兰花（熟）', 'g', 35, 2.4, 7.2, 0.4, '青花菜'],
  ['banana', '香蕉', 'g', 89, 1.1, 22.8, 0.3, ''],
  ['salmon', '三文鱼（熟）', 'g', 206, 22.1, 0, 12.4, '鲑鱼'],
  ['tofu', '北豆腐', 'g', 98, 10.3, 2, 5.5, '豆腐'],
  ['potato', '红薯（烤）', 'g', 90, 2, 20.7, 0.2, '甘薯 地瓜'],
  ['yogurt', '原味希腊酸奶', 'g', 73, 9.9, 3.9, 1.9, '酸奶'],
  ['whey', '乳清蛋白粉', 'g', 390, 77, 8, 6, '蛋白粉 乳清'],
];

export const foodCatalog: FoodReference[] = foodRows.map(
  ([id, name, unit, energy, protein, carbs, fat, aliases]) => ({
    id,
    name,
    unit,
    per100: { energy, protein, carbs, fat },
    aliases,
  }),
);

export function forAmount(per100: ReferenceValues, amount: number): ReferenceValues {
  return {
    energy: (per100.energy * amount) / 100,
    protein: (per100.protein * amount) / 100,
    carbs: (per100.carbs * amount) / 100,
    fat: (per100.fat * amount) / 100,
  };
}

export function plateName(legs: PlatePortions['legs']) {
  return legs === 2 ? '沙县双腿饭' : '沙县鸡腿饭';
}

export function estimatePlate(portions: Omit<PlatePortions, 'rice'> & { rice: number }): ReferenceValues {
  const rice = forAmount(cookedRice, portions.rice);
  const chicken = forAmount(cookedDrumstick, portions.legs * portions.chicken);
  return {
    energy: Math.round((rice.energy + chicken.energy + sidesAndGravy.energy) / 10) * 10,
    protein: Math.round(rice.protein + chicken.protein + sidesAndGravy.protein),
    carbs: Math.round(rice.carbs + chicken.carbs + sidesAndGravy.carbs),
    fat: Math.round(rice.fat + chicken.fat + sidesAndGravy.fat),
  };
}

export function nutritionFromLabel({ basis, energyUnit, values, amount }: LabelPortion): NutrientValues {
  const factor = basis === 'serving' ? amount : amount / 100;
  return {
    energy: values.energy === null ? null : (values.energy * factor) / (energyUnit === 'kJ' ? 4.184 : 1),
    protein: values.protein === null ? null : values.protein * factor,
    carbs: values.carbs === null ? null : values.carbs * factor,
    fat: values.fat === null ? null : values.fat * factor,
  };
}

export function sumNutrition(entries: readonly Pick<FoodEntry, 'nutrition'>[]): {
  totals: NutrientValues;
  hasMissing: boolean;
} {
  const totals = { ...emptyNutritionValues };
  let hasMissing = false;
  for (const entry of entries) {
    for (const { key } of nutrients) {
      const value = entry.nutrition[key];
      if (value === null) hasMissing = true;
      else totals[key] = (totals[key] ?? 0) + value;
    }
  }
  if (!entries.length) return { totals: { energy: 0, protein: 0, carbs: 0, fat: 0 }, hasMissing };
  return { totals, hasMissing };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function numberWithin(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isValues(value: unknown, goals = false): value is NutrientValues {
  return (
    isRecord(value) &&
    nutrients.every(
      ({ key, limit }) =>
        value[key] === null || numberWithin(value[key], goals ? 0.1 : 0, goals ? limit : 2000000),
    )
  );
}

function isLabel(label: unknown): label is LabelPortion {
  return (
    isRecord(label) &&
    (label.basis === 'g' || label.basis === 'ml' || label.basis === 'serving') &&
    (label.energyUnit === 'kJ' || label.energyUnit === 'kcal') &&
    isValues(label.values) &&
    numberWithin(label.amount, 0.01, label.basis === 'serving' ? 100 : 5000) &&
    (label.packageAmount === undefined ||
      (label.basis !== 'serving' && numberWithin(label.packageAmount, 0.01, 5000)))
  );
}

function isServing(s: unknown): s is Serving {
  return (
    isRecord(s) &&
    isValues(s.base) &&
    numberWithin(s.qty, 0.00001, 5000) &&
    ['份', 'g', 'ml', '个', '根'].some((u) => u === s.unit) &&
    (s.parts === undefined || typeof s.parts === 'string') &&
    (s.legs === undefined ||
      ((s.legs === 1 || s.legs === 2) &&
        numberWithin(s.rice, 0, 5000) &&
        chickenSizes.some(([grams]) => grams === s.chicken)))
  );
}

function isFavorite(d: unknown): d is Dish {
  return (
    isRecord(d) &&
    typeof d.name === 'string' &&
    !!d.name.trim() &&
    isValues(d.nutrition) &&
    (d.key === undefined || typeof d.key === 'string') &&
    (d.grams === undefined || numberWithin(d.grams, 0.1, 5000)) &&
    (d.label === undefined || isLabel(d.label)) &&
    isServing(d)
  );
}

export function isDiary(value: unknown): value is DiarySettings {
  return (
    isRecord(value) &&
    Number.isInteger(value.mode) &&
    numberWithin(value.mode, 0, 2) &&
    Array.isArray(value.targets) &&
    value.targets.length === 3 &&
    value.targets.every(
      (pair) => Array.isArray(pair) && pair.length === 2 && pair.every((g) => isValues(g, true)),
    ) &&
    numberWithin(value.waterGoal, 1, 20000) &&
    isRecord(value.water) &&
    Object.entries(value.water).every(([date, n]) => isDate(date) && numberWithin(n, 0, 20000)) &&
    isRecord(value.manual) &&
    Object.entries(value.manual).every(
      ([date, v]) => isDate(date) && (v === null || typeof v === 'boolean'),
    ) &&
    Array.isArray(value.favorites) &&
    value.favorites.every(isFavorite)
  );
}

function isEntry(value: unknown): value is FoodEntry {
  if (!isRecord(value)) return false;
  const nutrition = value.nutrition;
  if (
    typeof value.id !== 'string' ||
    !value.id ||
    !isDate(value.date) ||
    !meals.some(({ key }) => key === value.meal) ||
    typeof value.name !== 'string' ||
    !value.name.trim() ||
    !isValues(nutrition) ||
    nutrients.every(({ key }) => nutrition[key] === null)
  )
    return false;
  switch (value.source) {
    case 'manual':
      return value.serving === undefined || isServing(value.serving);
    case 'catalog':
      return (
        typeof value.foodId === 'string' &&
        !!value.foodId &&
        numberWithin(value.amount, 0.1, 5000) &&
        (value.unit === 'g' || value.unit === 'ml')
      );
    case 'estimate': {
      const portions = value.portions;
      return (
        isRecord(portions) &&
        (portions.legs === 1 || portions.legs === 2) &&
        riceSizes.some(([grams]) => grams === portions.rice) &&
        chickenSizes.some(([grams]) => grams === portions.chicken)
      );
    }
    case 'label':
      return isLabel(value.label);
    default:
      return false;
  }
}

export function isNutritionLog(value: unknown): value is NutritionLog {
  if (
    !isRecord(value) ||
    !isValues(value.goals, true) ||
    (value.diary !== undefined && !isDiary(value.diary)) ||
    !Array.isArray(value.entries) ||
    !value.entries.every(isEntry)
  )
    return false;
  return new Set(value.entries.map((entry) => entry.id)).size === value.entries.length;
}
