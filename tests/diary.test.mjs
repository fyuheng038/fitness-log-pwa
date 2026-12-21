import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeBackup } from '../src/backup.ts';
import { createInitialData } from '../src/initialData.ts';
import { emptyNutritionValues, nutritionFromLabel } from '../src/nutrition.ts';
import {
  asFavorite,
  changeQty,
  dish,
  example,
  foods,
  goalsFor,
  labelDish,
  parseMeal,
  plate,
  preferences,
  record,
  sum,
  toDish,
} from '../src/diary.ts';

const date = '2026-12-02';
const backup = (data) => normalizeBackup(JSON.parse(JSON.stringify(data)));

test('一句话拆出双腿饭和两个鸡蛋，米饭不重复计入', () => {
  const items = parseMeal(example);
  assert.deepEqual(
    items.map((d) => d.name),
    ['沙县双腿饭', '水煮蛋'],
  );
  assert.equal(items[0].rice, 112.5);
  assert.equal(items[1].qty, 2);
  assert.equal(sum(items).energy, 765);
  assert.deepEqual(
    parseMeal('早上两个鸡蛋和一杯牛奶').map((d) => d.qty),
    [2, 250],
  );
  assert.deepEqual(
    parseMeal('鸡胸肉 0.2 公斤、300毫升牛奶').map((d) => d.qty),
    [200, 300],
  );
  assert.deepEqual(parseMeal('暂不认识的食物'), []);
});

test('空白数据不生成记录，已有部分目标沿用到训练日及休息日，手动切换只影响指定日期', () => {
  const data = createInitialData();
  const original = { ...emptyNutritionValues, energy: 2350 };
  data.nutrition.goals = original;
  assert.deepEqual(goalsFor(data, date), original);
  assert.equal(data.nutrition.diary, undefined);
  const prefs = (data.nutrition.diary = preferences(data.nutrition));
  assert.deepEqual(prefs.favorites, []);
  assert.equal(data.nutrition.entries.length, 0);
  data.trainings = [{ date, exercises: [], trainingType: '背' }];
  assert.deepEqual(goalsFor(data, date), original);
  prefs.targets[1][0].energy = 2600;
  assert.equal(goalsFor(data, date).energy, 2600);
  prefs.manual[date] = false;
  assert.deepEqual(goalsFor(data, date), original);
  prefs.manual[date] = null;
  assert.equal(goalsFor(backup(data), date).energy, 2600);
  assert.deepEqual(goalsFor(data, '2026-12-01'), original);
});

test('旧记录编辑保留来源、份量、未填项和原始标签单位', () => {
  const label = {
    basis: 'ml',
    energyUnit: 'kJ',
    values: { ...emptyNutritionValues, energy: 418.4 },
    amount: 125,
    packageAmount: 250,
  };
  const common = {
    id: 'existing',
    date,
    meal: 'breakfast',
    name: '牛奶',
    source: 'label',
    label,
    nutrition: nutritionFromLabel(label),
  };
  const changed = record(changeQty(toDish(common), 250), date, 'lunch', common.id);
  assert.equal(changed.id, common.id);
  assert.equal(changed.label.amount, 250);
  assert.equal(changed.label.energyUnit, 'kJ');
  assert.equal(changed.nutrition.protein, null);
  assert.equal(Math.round(changed.nutrition.energy), 250);
  const partial = toDish({
    ...common,
    source: 'manual',
    nutrition: { ...emptyNutritionValues, protein: 12, fat: 0 },
  });
  assert.deepEqual(changeQty(partial, 2).nutrition, { ...emptyNutritionValues, protein: 24, fat: 0 });
  assert.equal(record(plate(1, 150, 1, 75), date, 'dinner').source, 'estimate');
  assert.equal(record(foods.egg, date, 'snack').amount, 50);
});

test('复制与收藏不共享记录 ID，备份恢复可重新调整食物、套餐及营养表', () => {
  const data = createInitialData();
  const p = (data.nutrition.diary = preferences());
  p.water[date] = 1250;
  const label = {
    basis: 'serving',
    energyUnit: 'kcal',
    values: { ...emptyNutritionValues, protein: 6 },
    amount: 2,
  };
  const dishes = [
    plate(2, 112.5, 1, 125),
    foods.egg,
    foods.banana,
    foods.whey,
    plate(1),
    labelDish('酸奶', label),
    dish('早餐', sum([foods.egg, foods.milk]), '份', 1, { parts: '鸡蛋和牛奶' }),
  ];
  data.nutrition.entries = dishes.map((d) => record(d, date, 'lunch'));
  p.favorites = data.nutrition.entries.map((e) => asFavorite(toDish(e)));
  const log = backup(data).nutrition;
  assert.equal(log.diary.water[date], 1250);
  log.entries.forEach((entry, i) => {
    const copy = record(toDish(entry), date, 'dinner');
    assert.notEqual(copy.id, entry.id);
    assert.equal(copy.source, entry.source);
    assert.deepEqual(copy.nutrition, dishes[i].nutrition);
    const favorite = log.diary.favorites[i];
    assert(!('id' in favorite));
    assert.deepEqual(
      changeQty(favorite, favorite.qty * 2).nutrition,
      changeQty(dishes[i], dishes[i].qty * 2).nutrition,
    );
  });
});

test('拒绝损坏的日期、目标、收藏和份量', () => {
  for (const change of [
    (p) => (p.mode = 4),
    (p) => p.targets.pop(),
    (p) => (p.water[date] = -5),
    (p) => (p.water['2026-02-30'] = 50),
    (p) => (p.manual[date] = 'true'),
    (p) => (p.favorites = [{}]),
    (p) => (p.favorites = [{ ...foods.egg, qty: 0 }]),
    (p) => (p.targets[0][0].fat = -1),
  ]) {
    const data = createInitialData();
    data.nutrition.diary = preferences();
    change(data.nutrition.diary);
    assert.throws(() => backup(data));
  }
});
