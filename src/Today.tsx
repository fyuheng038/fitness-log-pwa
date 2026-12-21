import { goalsFor } from './diary';
import { Check, ChevronRight, CloudDownload, Dumbbell, Play, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { nutrients, sumNutrition, emptyNutritionLog } from './nutrition';
import type { AppData } from './types';
import type { View } from './App';

export default function Today({
  data,
  navigate,
  dark,
  toggle,
}: {
  data: AppData;
  navigate: (v: View) => void;
  dark: boolean;
  toggle: () => void;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(refresh, Math.max(0, midnight.getTime() - Date.now()));
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [now]);
  function day(ago = 0) {
    const date = new Date(now);
    date.setDate(date.getDate() - ago);
    return date.toLocaleDateString('sv-SE');
  }
  const latest = [...data.trainings].sort((a, b) => b.dayNumber - a.dayNumber)[0];
  const today = day();
  const gap = latest ? Math.max(0, Math.round((Date.parse(today) - Date.parse(latest.date)) / 86400000)) : 0;
  const dates = Array.from({ length: 7 }, (_, i) => day(6 - i));
  const recent = dates.map((d) => data.trainings.find((t) => t.date === d));
  const goals = goalsFor(data, today);
  const { entries } = data.nutrition ?? emptyNutritionLog;
  const { totals, hasMissing } = sumNutrition(entries.filter((e) => e.date === today));
  const pct = (k: keyof typeof totals) => (goals[k] ? Math.min(1, (totals[k] ?? 0) / goals[k]!) : 0);
  const fmt = (v: number | null) =>
    v == null ? '—' : v.toLocaleString('zh-CN', { maximumFractionDigits: 1 });
  const week = '日一二三四五六';
  const macros = nutrients.slice(1);
  return (
    <main className="today">
      <header className="header">
        <div className="header-copy">
          <p>
            {now.getMonth() + 1}月{now.getDate()}日 星期{week[now.getDay()]}
          </p>
          <h1>今天</h1>
        </div>
        <button aria-label={dark ? '切换浅色' : '切换深色'} className="icon-button" onClick={toggle}>
          {dark ? <Sun size={21} /> : <Moon size={21} />}
        </button>
        <button aria-label="数据备份" className="icon-button" onClick={() => navigate({ type: 'backup' })}>
          <CloudDownload size={22} />
        </button>
      </header>
      <section className="card activity">
        <button className="title-line" onClick={() => navigate({ type: 'tabs', tab: 'stats' })}>
          <b>近 7 天训练</b>
          <ChevronRight />
          <span>累计 {data.trainings.length} 次</span>
        </button>
        <div className="days">
          {dates.map((d, i) => (
            <div
              key={d}
              className={(recent[i] ? 'trained ' : '') + (i === 6 ? 'current' : '')}
              aria-label={d + (recent[i] ? ' 已训练' : ' 未训练')}
            >
              <span>{i === 6 ? '今' : week[new Date(d + 'T12:00:00').getDay()]}</span>
              <b>{recent[i] ? <Check size={18} strokeWidth={2.9} /> : Number(d.slice(-2))}</b>
            </div>
          ))}
        </div>
        <button className="primary start" onClick={() => navigate({ type: 'choose' })}>
          <Play size={16} fill="currentColor" />
          开始训练
        </button>
      </section>
      <button className="card food" onClick={() => navigate({ type: 'tabs', tab: 'nutrition' })}>
        <span className="title-line">
          <b>今日饮食</b>
          <ChevronRight />
          <span>{fmt(totals.energy === null ? null : Math.round(totals.energy))} 千卡</span>
        </span>
        <span className="food-body">
          <svg viewBox="0 0 128 128" aria-hidden="true">
            {macros.map(({ key }, i) => {
              const r = 57 - i * 14,
                len = 2 * Math.PI * r;
              return (
                <g key={key} className={key} fill="none" stroke="currentColor" strokeWidth="12">
                  <circle cx="64" cy="64" r={r} opacity=".15" />
                  {pct(key) > 0 && (
                    <circle
                      cx="64"
                      cy="64"
                      r={r}
                      strokeLinecap="round"
                      transform="rotate(-90 64 64)"
                      strokeDasharray={pct(key) * len + ' ' + (len + 1)}
                    />
                  )}
                </g>
              );
            })}
          </svg>
          <span className="macros">
            {macros.map(({ key, label }) => (
              <span key={key}>
                <i className={key} />
                <span>{label}</span>
                <b>{fmt(totals[key])}</b>
                <small>{goals[key] ? ' / ' + fmt(goals[key]) : ''} g</small>
              </span>
            ))}
          </span>
        </span>
        {!macros.some(({ key }) => goals[key]) && (
          <small className="food-hint">设置营养目标后可查看圆环进度</small>
        )}
        {hasMissing && <small className="food-hint">合计仅包含已填写的数值</small>}
      </button>
      {latest && (
        <button className="card last" onClick={() => navigate({ type: 'detail', training: latest })}>
          <span className="lift">
            <Dumbbell size={23} />
          </span>
          <span>
            <small>上次训练 · {gap === 0 ? '今天' : gap === 1 ? '昨天' : gap + ' 天前'}</small>
            <b>{latest.trainingType}</b>
          </span>
          <small>{latest.exercises.length} 个动作</small>
          <ChevronRight size={17} />
        </button>
      )}
    </main>
  );
}
