import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeBackup } from '../src/backup.ts';
import { createInitialData } from '../src/initialData.ts';
import { defaultPlate, emptyNutritionValues, estimatePlate, nutritionFromLabel, sumNutrition } from '../src/nutrition.ts';
import { parseNutritionLabel } from '../src/nutritionLabel.ts';

const entry = { id: 'diet-1', date: '2026-12-02', meal: 'lunch', name: '沙县双腿饭', source: 'estimate',
  portions: { ...defaultPlate, legs: 2 }, nutrition: estimatePlate({ ...defaultPlate, legs: 2 }) };

test('鸡腿饭与双腿饭按确认的份量估算，调整饭量会改变碳水', () => {
  assert.deepEqual(estimatePlate(defaultPlate), { energy: 560, protein: 31, carbs: 71, fat: 15 });
  assert.deepEqual(entry.nutrition, { energy: 750, protein: 55, carbs: 71, fat: 25 });
  assert.deepEqual(estimatePlate({ ...entry.portions, rice: 150 }), { energy: 660, protein: 53, carbs: 50, fat: 25 });
});

test('空白、未填写和明确填写为零有不同汇总结果', () => {
  assert.deepEqual(sumNutrition([]), { totals: { energy: 0, protein: 0, carbs: 0, fat: 0 }, hasMissing: false });
  const partial = { ...entry, source: 'manual', nutrition: { ...emptyNutritionValues, protein: 15, fat: 0 } };
  assert.deepEqual(sumNutrition([partial]), { totals: { energy: null, protein: 15, carbs: null, fat: 0 }, hasMissing: true });
  assert.deepEqual(sumNutrition([entry, partial]), { totals: { ...entry.nutrition, protein: 70 }, hasMissing: true });
});

test('饮食和目标随 JSON 往返，旧备份仍可读，损坏的饮食数据被拒绝', () => {
  const backup = createInitialData();
  assert.deepEqual(backup.nutrition.entries, []);
  backup.nutrition = { entries: [entry], goals: { ...emptyNutritionValues, protein: 140 } };
  assert.deepEqual(normalizeBackup(JSON.parse(JSON.stringify(backup))), backup);
  const { nutrition, ...legacy } = backup;
  assert.deepEqual(normalizeBackup(legacy), legacy);
  for (const entries of [[entry, entry], [{ ...entry, date: '2026-02-30' }],
    [{ ...entry, portions: { ...entry.portions, legs: 7 } }], [{ ...entry, nutrition: { ...entry.nutrition, protein: -1 } }]]) {
    assert.throws(() => normalizeBackup({ ...legacy, nutrition: { ...nutrition, entries } }), /饮食记录或营养目标格式不正确/);
  }
});

test('读营养表实际含量而非 NRV 百分比，能量和食用份量可换算', () => {
  const label = parseNutritionLabel(`营养成分表
  项目 每 １００ 克 NRV %
  能 量 ３３５ k J 4%
  蛋白质 4 . 0 克 7%
  脂肪 3.0g 5%
  饱和脂肪 1.5g 8%
  碳水化合物 9.0g 3%
  钠 45mg 2%
  净含量：２００ 克`);
  assert.deepEqual(label, {
    basis: 'g', energyUnit: 'kJ', packageAmount: 200,
    values: { energy: 335, protein: 4, carbs: 9, fat: 3 },
  });
  const half = { ...label, amount: 100 };
  const nutrition = nutritionFromLabel(half);
  assert.ok(Math.abs(nutrition.energy - 80.07) < 0.01);
  assert.equal(nutrition.carbs, 9);
  const backup = createInitialData();
  backup.nutrition.entries.push({ ...entry, source: 'label', label: half, nutrition });
  assert.deepEqual(normalizeBackup(JSON.parse(JSON.stringify(backup))), backup);
});

test('支持每 100 ml 和每份，含量缺失保持为空', () => {
  const drink = parseNutritionLabel('每100mL\n能量 60 kcal\n蛋白质 3g\n净含量 250ml');
  assert.equal(drink.basis, 'ml');
  assert.equal(drink.packageAmount, 250);
  assert.equal(nutritionFromLabel({ ...drink, amount: 125 }).energy, 75);
  const serving = parseNutritionLabel('每份30 g\n蛋白质 12 克\n碳水 4g\n脂肪 0g');
  assert.equal(serving.basis, 'serving');
  assert.deepEqual(nutritionFromLabel({ ...serving, amount: 0.5 }), { energy: null, protein: 6, carbs: 2, fat: 0 });
  const ingredients = parseNutritionLabel('配料：水、脱脂乳粉、白砂糖\n钠 20mg\n蛋白质 8%');
  assert.equal(ingredients.basis, null);
  assert.deepEqual(ingredients.values, emptyNutritionValues);
});
