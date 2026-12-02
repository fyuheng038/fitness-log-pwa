import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeBackup } from '../src/backup.ts';
import { createInitialData } from '../src/initialData.ts';
import { defaultPlate, emptyNutritionValues, estimatePlate, sumNutrition } from '../src/nutrition.ts';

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
