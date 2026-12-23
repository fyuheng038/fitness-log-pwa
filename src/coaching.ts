import lessons from './lessons.json' with { type: 'json' };
import { resolveExercise } from './catalog.ts';
import type { AppData, Exercise } from './types.ts';
export type Lesson = (typeof lessons)[keyof typeof lessons];
export const lessonFor = (id: string): Lesson => lessons[id as keyof typeof lessons];
export const asset = (id: string, file = 'steps.webp') => '/exercise-media/' + id + '/' + file;

export function historyFor(data: AppData, id: string) {
  return data.trainings
    .flatMap((t) => {
      const entries = t.exercises.filter((e) => resolveExercise(e, data.library)?.id === id);
      return entries.length ? [{ id: t.id, date: t.date, day: t.dayNumber, entries }] : [];
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.day - a.day);
}
export function prescription(e: Exercise, timed = e.catalogExerciseId === 'Plank') {
  return (
    [e.weight && e.weight + ' kg', e.reps && e.reps + (timed ? ' 秒' : ' 次'), e.sets && e.sets + ' 组']
      .filter(Boolean)
      .join(' × ') || '未填写组次'
  );
}
export type SetRow = { weight: string; reps: string; done: boolean };
export function setsFor(e: Exercise) {
  if (e.series?.length) return e.series.map((row) => ({ ...row, done: true }));
  const count = Number(e.sets);
  const at = (s: string, i: number) =>
    s?.split('/').length === count ? s.split('/')[i].replace(/^—$/, '') : s;
  return Array.from({ length: Number.isInteger(count) && count > 0 && count <= 99 ? count : 1 }, (_, i) => ({
    weight: at(e.weight, i),
    reps: at(e.reps, i),
    done: false,
  }));
}
export function summarize(rows: SetRow[]) {
  const series = rows.filter((r) => r.done).map(({ weight, reps }) => ({ weight, reps }));
  const single = (key: 'weight' | 'reps') => {
    const values = series.map((r) => r[key]);
    return new Set(values).size === 1 ? values[0] : values.map((s) => s || '—').join('/');
  };
  return {
    series,
    weight: single('weight'),
    reps: single('reps'),
    sets: series.length ? String(series.length) : '',
  };
}

export const muscleInfo: Record<string, [string, string, string]> = {
  chest: ['chest', '胸大肌', '将上臂从身体两侧向胸前带拢。推或夹时感受胸前收紧。'],
  upperChest: ['upperChest', '胸大肌锁骨部', '上斜推举时，协助上臂向前上方抬起并靠拢。'],
  front: ['frontDeltoid', '三角肌前束', '帮助上臂向胸前抬起。肩膀前侧也会参与推举。'],
  deltoids: ['deltoids', '三角肌', '将上臂抬向头顶。推起时保持躯干稳定。'],
  middle: ['deltoids', '三角肌中束', '带动上臂向外抬起，注意肩外侧发力。'],
  rear: ['rearDeltoid', '三角肌后束', '帮助上臂向后移动，配合背部完成拉动。'],
  triceps: ['triceps', '肱三头肌', '负责伸肘，感受上臂后侧在手臂逐渐伸直时收紧。'],
  biceps: ['biceps', '肱二头肌', '弯曲肘关节，并参与将掌心转向上方。'],
  forearm: ['forearm', '前臂肌群', '帮助握紧器械，维持手腕和前臂自然对齐。'],
  lat: ['upperBack', '背阔肌及上背', '背阔肌带动上臂靠近躯干，肩胛周围肌肉协助稳定和回收。'],
  traps: ['trapezius', '斜方肌', '配合肩胛骨向上转动。自然抬臂，避免先耸肩借力。'],
  quadriceps: ['quadriceps', '股四头肌', '伸直膝关节，控制屈膝的速度。注意大腿前侧的张力。'],
  gluteal: ['gluteal', '臀大肌', '参与伸髋和稳定骨盆。不要用腰部后仰来代替髋部发力。'],
  abs: ['abs', '腹直肌', '让肋骨与骨盆靠近，或在身体保持伸展时防止腰部塌陷。'],
  hamstring: ['hamstring', '腘绳肌', '大腿后侧肌群参与屈膝和伸髋。控制回程时的拉长速度。'],
  lowerBack: ['lowerBack', '竖脊肌', '在髋部活动时帮助躯干维持稳定。'],
  calves: ['calves', '小腿后侧肌群', '腓肠肌参与提踵和屈膝，提踵时比目鱼肌也会发力。'],
  obliques: ['obliques', '腹斜肌', '稳定躯干两侧，减少不必要的旋转。'],
};
