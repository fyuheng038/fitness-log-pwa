import { useState } from 'react';
import { Check, Play } from 'lucide-react';
import type { AppData, Exercise } from './types';
import { personalFor, resolveExercise } from './catalog';
import { historyFor, setsFor, summarize, type SetRow } from './coaching';
import { QuickCoach } from './Coach';

export default function SetEditor({
  exercise: e,
  data,
  patch,
}: {
  exercise: Exercise;
  data: AppData;
  patch: (p: Partial<Exercise>) => void;
}) {
  const ex = resolveExercise(e, data.library);
  const [quick, open] = useState(false);
  const [expanded, show] = useState(e.series !== undefined);
  const [error, setError] = useState('');
  const tip = ex && personalFor(ex, data.library)?.personalNote;
  const timed = ex?.id === 'Plank';
  const unit = timed ? '秒数' : '次数';
  const [rows, setRows] = useState<SetRow[]>(() => {
    if (e.series?.length || !ex || e.reps || e.weight || e.sets) return setsFor(e);
    const last = historyFor(data, ex.id)[0]?.entries[0];
    return last
      ? setsFor(last).map((r) => ({ ...r, done: false }))
      : Array.from({ length: 3 }, () => ({ weight: '', reps: '', done: false }));
  });
  const change = (i: number, p: Partial<SetRow>) => {
    const next = rows.map((r, j) => (i === j ? { ...r, ...p } : r));
    setRows(next);
    setError('');
    if (p.done !== undefined) patch(summarize(next));
  };
  function mark(i: number) {
    const row = rows[i];
    if (
      !row.done &&
      (!Number.isInteger(+row.reps) || +row.reps <= 0 || !Number.isFinite(+row.weight) || +row.weight < 0)
    ) {
      setError('请填写正整数' + unit + '，重量可留空。');
      return;
    }
    change(i, { done: !row.done });
  }
  const complete = rows.filter((r) => r.done).length;
  function switchMode() {
    if (!expanded) {
      if (e.sets || e.weight || e.reps) setRows(setsFor(e));
      patch({ series: [] });
    } else {
      if (complete && !confirm('切换为快速填写会取消逐组明细，保留汇总值。继续吗？')) return;
      patch({ series: undefined });
    }
    setError('');
    show(!expanded);
  }
  return (
    <>
      <div className="setTools">
        <button type="button" className="text-button" onClick={switchMode}>
          {expanded ? '快速填写' : '逐组记录'}
        </button>
        {ex && (
          <button type="button" className="text-button helpButton" onClick={() => open(true)}>
            <Play size={16} fill="currentColor" />
            看教学
          </button>
        )}
      </div>
      {tip && <div className="setHint">{tip}</div>}
      {expanded ? (
        <>
          <div className="setGrid">
            <small>组</small>
            <small>{ex?.equipment === '哑铃' ? '单只 kg' : '重量 kg'}</small>
            <small>{unit}</small>
            <small>完成</small>
            {rows.map((r, i) => (
              <div key={i} style={{ display: 'contents' }}>
                <span>{i + 1}</span>
                <input
                  inputMode="decimal"
                  aria-label={'第' + (i + 1) + '组重量'}
                  value={r.weight}
                  placeholder="—"
                  disabled={r.done}
                  onChange={(ev) => change(i, { weight: ev.target.value })}
                />
                <input
                  inputMode="numeric"
                  aria-label={'第' + (i + 1) + '组' + unit}
                  value={r.reps}
                  disabled={r.done}
                  onChange={(ev) => change(i, { reps: ev.target.value })}
                />
                <button
                  type="button"
                  className="markSet"
                  aria-label={'完成第' + (i + 1) + '组'}
                  aria-pressed={r.done}
                  onClick={() => mark(i)}
                >
                  <Check size={19} />
                </button>
              </div>
            ))}
          </div>
          <div className="setTools">
            <button
              type="button"
              className="text-button"
              disabled={rows.length >= 99}
              onClick={() => setRows([...rows, { ...rows.at(-1)!, done: false }])}
            >
              ＋ 添加一组
            </button>
            <button
              type="button"
              className="text-button"
              disabled={rows.length <= 1 || rows.at(-1)?.done}
              onClick={() => setRows(rows.slice(0, -1))}
            >
              移除末组
            </button>
          </div>
          <small className="muted" aria-live="polite">
            已完成 {complete} / {rows.length} 组 · 仅保存打勾的组
          </small>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
        </>
      ) : (
        <div className="input-row three">
          <label>
            重量 kg
            <input inputMode="decimal" value={e.weight} onChange={(x) => patch({ weight: x.target.value })} />
          </label>
          <label>
            {unit}
            <input inputMode="numeric" value={e.reps} onChange={(x) => patch({ reps: x.target.value })} />
          </label>
          <label>
            组数
            <input inputMode="numeric" value={e.sets} onChange={(x) => patch({ sets: x.target.value })} />
          </label>
        </div>
      )}
      {quick && ex && <QuickCoach exercise={ex} close={() => open(false)} />}
    </>
  );
}
