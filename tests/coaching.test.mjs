import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalog } from '../src/catalog.ts';
import {
  lessonFor,
  asset,
  muscleInfo,
  historyFor,
  setsFor,
  summarize,
  prescription,
} from '../src/coaching.ts';
import { normalizeBackup } from '../src/backup.ts';

test('每个标准动作均有四个按时序排列的关键帧、纠错、肌群与署名', () => {
  assert.equal(catalog.length, 24);
  const credits = readFileSync('public/Coaching-CREDITS.txt', 'utf8');
  for (const { id } of catalog) {
    const { steps, issues, muscles, duration, angle } = lessonFor(id);
    assert.equal(steps.length, 4, id);
    steps.forEach(({ at, title, tag, cue, x, y }, i) => {
      assert.ok(at >= 0 && at < duration && (!i || at > steps[i - 1].at), id);
      assert.ok(title && tag && cue && x >= 0 && x <= 100 && y >= 0 && y <= 100, id);
    });
    assert.equal(new Set(issues).size, 3, id);
    assert.ok(muscles.length && muscles.every((m) => muscleInfo[m]), id);
    assert.ok(credits.includes(id), id);
    for (const file of ['coach.mp4', ...(angle ? ['angle.mp4'] : [])]) {
      assert.equal(readFileSync('public' + asset(id, file)).toString('ascii', 4, 8), 'ftyp', id);
    }
    assert.equal(readFileSync('public' + asset(id)).toString('ascii', 8, 12), 'WEBP', id);
  }
});
test('逐组记录仅保存已完成的组，兼容旧版记录和 JSON 导入', () => {
  const id = 'Dumbbell_Bench_Press';
  const base = { exerciseName: '平板哑铃卧推', weight: '10', reps: '8', sets: '3' };
  const old = { date: '2026-10-05', trainingType: '胸', exercises: [base] };
  const data = { schemaVersion: 1, library: [], templates: [], trainings: [old] };
  assert.deepEqual(normalizeBackup(data), data);
  const rows = setsFor(base);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].done, false);
  rows[0].done = true;
  rows[1] = { weight: '12', reps: '6', done: true };
  const entry = { ...base, catalogExerciseId: id, ...summarize(rows) };
  assert.equal(entry.sets, '2');
  assert.equal(entry.reps, '8/6');
  assert.deepEqual(setsFor(entry), rows.slice(0, 2));
  data.trainings.push({ ...old, date: '2026-10-08', exercises: [entry] });
  data.favoriteExercises = [id];
  const loaded = normalizeBackup(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(loaded, data);
  const history = historyFor(loaded, id);
  assert.equal(history.length, 2);
  assert.deepEqual(history[0].entries[0], entry);
  assert.throws(() => normalizeBackup({ ...data, favoriteExercises: [true] }));
  entry.series[0].weight = null;
  assert.throws(() => normalizeBackup(data));
  assert.equal(
    prescription({ catalogExerciseId: 'Plank', weight: '', reps: '30', sets: '2' }),
    '30 秒 × 2 组',
  );
});
