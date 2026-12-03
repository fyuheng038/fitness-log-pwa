import { emptyNutritionValues, type EnergyUnit, type LabelBasis, type NutrientValues } from './nutrition.ts';

export type RecognizedLabel = {
  basis: LabelBasis | null;
  energyUnit: EnergyUnit;
  values: NutrientValues;
  packageAmount?: number;
};

const nutrientNames = [
  ['energy', '能量|热量|energy|calories'],
  ['protein', '蛋白质|蛋白貭|protein'],
  ['carbs', '碳水化合物|碳水|total carbohydrate|carbohydrate'],
  ['fat', '脂肪|total fat|fat'],
] as const;
const rowNames = /能量|热量|蛋白质|蛋白貭|碳水化合物|碳水|脂肪|钠|糖|膳食纤维|饱和脂肪|反式脂肪|\b(?:energy|calories|protein|total carbohydrate|carbohydrate|total fat|saturated fat|trans fat|fat|sodium|sugars)\b/gi;
const reference = /每\s*(?:100\s*(毫升|ml|克|g)|份)|per\s*(?:100\s*(ml|g)|serving)/i;
const netContents = /(?:净含量|净重|net\s*(?:weight|volume|content))\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(毫升|ml|克|g)(?![a-z])/i;
const amountWithUnit = /(\d+(?:\.\d+)?)\s*(千焦|(?:k|\[)\s*j|千卡|大卡|k\s*cal|克|g)(?![a-z])/i;

export function parseNutritionLabel(input: string): RecognizedLabel {
  const text = input.normalize('NFKC')
    .replace(/[\u4e00-\u9fff](?:[ \t]+(?=[\u4e00-\u9fff]))/g, value => value.trimEnd())
    .replace(/(\d)[ \t]*\.[ \t]*(?=\d)/g, '$1.');
  const header = reference.exec(text);
  const referenceUnit = (header?.[1] ?? header?.[2])?.toLowerCase();
  const basis = !header ? null
    : !referenceUnit ? 'serving'
    : referenceUnit === 'ml' || referenceUnit === '毫升' ? 'ml' : 'g';
  const result: RecognizedLabel = { basis, energyUnit: 'kJ', values: { ...emptyNutritionValues } };
  const contents = netContents.exec(text);
  if (contents && basis && basis !== 'serving') {
    const unit = /^(?:ml|毫升)$/i.test(contents[2]) ? 'ml' : 'g';
    const amount = Number(contents[1]);
    if (unit === basis && amount >= 0.01 && amount <= 5000) result.packageAmount = amount;
  }
  for (const line of text.split(/\r?\n/)) {
    const labels = [...line.matchAll(rowNames)];
    labels.forEach((label, index) => {
      const name = label[0].toLowerCase();
      const nutrient = nutrientNames.find(([, pattern]) => pattern.split('|').includes(name));
      if (!nutrient || result.values[nutrient[0]] !== null) return;
      // Read the quantity after the row name and before the next nutrient. Ignore NRV percentages.
      const row = line.slice(label.index + label[0].length, labels[index + 1]?.index);
      const quantity = amountWithUnit.exec(row) ?? (name === 'calories' ? /^\s*:?\s*(\d+(?:\.\d+)?)(?![\d.%])/.exec(row) : null);
      if (!quantity || /[-－]\s*$/.test(row.slice(0, quantity.index))) return;
      const value = Number(quantity[1]);
      const unit = quantity[2]?.toLowerCase().replace(/\s/g, '') ?? 'kcal';
      if (!Number.isFinite(value)) return;
      if (nutrient[0] === 'energy') {
        if (unit === '克' || unit === 'g' || value > 84000) return;
        const energyUnit = unit === 'kj' || unit === '[j' || unit === '千焦' ? 'kJ' : 'kcal';
        if ((basis === 'g' || basis === 'ml') && value > (energyUnit === 'kJ' ? 4200 : 1000)) return;
        result.energyUnit = energyUnit;
        result.values.energy = value;
      } else if ((unit === '克' || unit === 'g') && value <= (basis === 'g' || basis === 'ml' ? 100 : 2000)) {
        result.values[nutrient[0]] = value;
      }
    });
  }
  return result;
}
