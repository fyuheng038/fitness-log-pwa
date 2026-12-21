import React, { useEffect, useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ChartNoAxesCombined,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Plus,
  Minus,
  Camera,
  Sunrise,
  Sun,
  Moon,
  Coffee,
  Flame,
  Droplet,
  Copy,
  Star,
  Trash2,
  X,
  PenLine,
  Sparkles,
  Search,
  GlassWater,
  Heart,
  Dumbbell,
  Leaf,
} from 'lucide-react';
import type { AppData } from './types';
import NutritionPhoto from './NutritionPhoto';
import { LabelEditor, labelDraftFor, labelPortionFor, type LabelDraft } from './LabelEditor';
import {
  meals,
  foodCatalog,
  nutrients,
  chickenSizes,
  isNutritionLog,
  emptyNutritionLog,
  type NutritionLog,
  type Dish,
  type Nutrient,
  type NutrientValues,
  type Meal,
  type DiarySettings,
} from './nutrition';
import {
  day,
  keys,
  goal,
  num,
  training,
  goalsFor,
  foods,
  portion,
  record,
  dish,
  plate,
  catalog,
  changeQty,
  sum,
  example,
  parseMeal,
  preferences,
  asFavorite,
  labelDish,
  toDish,
  type SavedDish,
} from './diary';
type Action = () => void;
type Update = (change: (log: NutritionLog) => NutritionLog) => Promise<void>;
type Notice = { msg: string; undo: Action | null };
type Gesture = { timer?: number; block?: boolean; x: number | null; y: number };
const root = document.getElementById('root')!;

const icons = [Sunrise, Sun, Moon, Coffee];
const modes = ['增肌', '维持', '减脂'];
const types = ['常吃', '一句话', '拍照', '手动'];
const tabIcons = [Heart, Sparkles, Camera, PenLine];
const label = (key: Meal) => meals.find((m) => m.key === key)!.label;
const stamp = (date: string) => new Date(date + 'T12:00:00');
const dateText = (d: string) => stamp(d).getMonth() + 1 + '月' + stamp(d).getDate() + '日';
const cap = (x: number, max: number) => Math.max(0, Math.min(max, x));
const fmt = (x: number | null) => (x == null ? '—' : Number(x.toFixed(1)).toLocaleString('zh-CN'));
const last = (list: Dish[]) => list.filter((item, i) => list.findIndex((e) => e.name === item.name) === i);
const source = (items: Dish[]) => items.map((x) => x.name).join('、');
const available = (d: Dish) =>
  d.name.trim() !== '' &&
  d.qty >= 0.00001 &&
  d.qty <= 5000 &&
  keys.some((k) => d.nutrition[k] !== null) &&
  keys.every((k) => d.nutrition[k] === null || (d.nutrition[k] >= 0 && d.nutrition[k] <= 2000000)) &&
  (!d.label || (d.qty >= 0.01 && (d.unit !== '份' || d.qty <= 100))) &&
  (!d.key ||
    (['个', '根'].includes(d.unit)
      ? d.qty * (d.grams ?? 1) <= 5000 && d.qty * (d.grams ?? 1) >= 0.1
      : d.qty >= 0.1));
const equal = (a: Dish, b: Dish) =>
  a.parts === b.parts &&
  a.name === b.name &&
  a.qty === b.qty &&
  a.rice === b.rice &&
  a.unit === b.unit &&
  keys.every((k) => a.nutrition[k] === b.nutrition[k]);
function Seg({ values, active, choose }: { values: string[]; active: number; choose: (i: number) => void }) {
  return (
    <div className="switcher">
      {values.map((n, i) => {
        return (
          <button key={n} aria-pressed={active === i} onClick={() => choose(i)}>
            {n}
          </button>
        );
      })}
    </div>
  );
}
function Budget({
  total,
  goals,
  onPlan,
  train,
  show,
}: {
  total: NutrientValues;
  goals: NutrientValues;
  onPlan: Action;
  train: boolean;
  show: Action;
}) {
  const hasGoal = goals.energy !== null && total.energy !== null;
  const left = hasGoal ? Math.round(goals.energy!) - Math.round(total.energy!) : 0,
    p = hasGoal ? cap(total.energy! / goals.energy!, 1) : 0;
  const progress = 2 * Math.PI * 59;
  return (
    <section className="budget">
      <div className="summaryTop">
        <span>
          已摄入 <b>{num(total.energy)}</b> / {num(goals.energy)} 千卡
        </span>
        <button onClick={onPlan}>
          {train ? <Dumbbell /> : <Leaf />}
          {train ? '训练日' : '休息日'}
          <ChevronDown />
        </button>
      </div>
      <button className="budgetBody" onClick={show} aria-label="查看营养明细">
        <span className={'gauge' + (left < 0 ? ' over' : '')}>
          <svg viewBox="0 0 136 136" aria-hidden="true">
            <defs>
              <linearGradient id="mint" x1="0" y1="0" x2="1" y2=".85">
                <stop stopColor={left < 0 ? '#fbb467' : '#5be1ad'} />
                <stop offset="1" stopColor={left < 0 ? '#ff793e' : '#00a477'} />
              </linearGradient>
            </defs>
            <circle cx="68" cy="68" r="59" fill="none" stroke="currentColor" strokeWidth="12" opacity=".14" />
            <circle
              cx="68"
              cy="68"
              r="59"
              fill="none"
              stroke="url(#mint)"
              strokeWidth="12"
              strokeLinecap="round"
              transform="rotate(-90 68 68)"
              strokeDasharray={progress}
              strokeDashoffset={(1 - p) * progress}
              style={{ opacity: p ? 1 : 0 }}
            />
          </svg>
          <Flame size={18} fill="currentColor" />
          <strong className={Math.abs(left) > 9999 ? 'big' : ''}>
            {hasGoal ? num(Math.abs(left)) : num(total.energy)}
          </strong>
          <small>{!hasGoal ? '已记' : left < 0 ? '超出' : '剩余'}千卡</small>
        </span>
        <span className="barsN">
          {nutrients.slice(1).map(({ key, label }) => (
            <span className={'barN ' + key} key={key}>
              <span>
                <span>{label}</span>
                <b>
                  {num(total[key])} <small>/ {num(goals[key])} g</small>
                </b>
              </span>
              <i>
                <em
                  style={{ width: (goals[key] ? cap((100 * (total[key] ?? 0)) / goals[key], 100) : 0) + '%' }}
                />
              </i>
            </span>
          ))}
        </span>
      </button>
    </section>
  );
}
function Row({
  children,
  remove,
  hold,
  open,
  id,
}: {
  children: React.ReactNode;
  remove: Action;
  hold: Action;
  open: Action;
  id: string;
}) {
  const [slid, set] = useState(false);
  const ref = useRef<Gesture>({ x: null, y: 0 });
  useEffect(() => () => clearTimeout(ref.current.timer), []);
  function down(e: React.PointerEvent) {
    const r: Gesture = (ref.current = { x: e.clientX, y: e.clientY });
    r.timer = window.setTimeout(() => {
      r.block = true;
      hold();
    }, 560);
  }
  function move(e: React.PointerEvent) {
    const r = ref.current;
    if (r.x == null) return;
    const dx = e.clientX - r.x,
      dy = e.clientY - r.y;
    if (Math.abs(dx) + Math.abs(dy) > 10) {
      clearTimeout(r.timer);
      r.block = true;
    }
    if (Math.abs(dx) > 30 && Math.abs(dy) < 26) set(dx < 0);
  }
  function end() {
    clearTimeout(ref.current.timer);
    ref.current.x = null;
  }
  return (
    <div className="slideRow">
      {slid && (
        <button
          className="deleteSlide"
          aria-label={'删除' + id}
          onClick={() => {
            set(false);
            remove();
          }}
        >
          <Trash2 size={19} />
        </button>
      )}
      <div style={{ transform: slid ? 'translateX(-68px)' : 'none' }} className="frontRow">
        <button
          className="entryTap"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            if (ref.current.block && e.detail) return;
            slid ? set(false) : open();
          }}
        >
          {children}
        </button>
      </div>
    </div>
  );
}
function Totals({ items }: { items: Dish[] }) {
  const total = sum(items);
  return (
    <div className="results">
      {nutrients.map(({ key, label, unit }) => (
        <div key={key}>
          <small>{label}</small>
          <b>
            {key === 'energy' ? num(total[key]) : fmt(total[key])}{' '}
            <small>{key === 'energy' ? '千卡' : 'g'}</small>
          </b>
        </div>
      ))}
    </div>
  );
}
function Values({ values, change }: { values: NutrientValues; change: (v: NutrientValues) => void }) {
  return (
    <div className="valueGrid">
      {nutrients.map(({ key, label }) => (
        <label key={key}>
          {label} · {key === 'energy' ? '千卡' : 'g'}
          <input
            type="number"
            inputMode="decimal"
            min="0"
            value={values[key] ?? ''}
            onChange={(e) =>
              change({ ...values, [key]: e.target.value === '' ? null : Number(e.target.value) })
            }
          />
        </label>
      ))}
    </div>
  );
}
function Tray({
  children,
  title,
  back,
  close,
}: {
  children: React.ReactNode;
  title: string;
  back: Action | null;
  close: Action;
}) {
  const y = useRef(0),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const main = root.querySelector<HTMLElement>('.app-shell')!;
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector('button')?.focus({ preventScroll: true });
    main.inert = true;
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', esc);
    return () => {
      main.inert = false;
      previous?.focus({ preventScroll: true });
      window.removeEventListener('keydown', esc);
    };
  }, []);
  return createPortal(
    <div
      ref={ref}
      className="foodCover"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="foodSheet">
        <div
          className="sheetTop"
          onTouchStart={(e) => (y.current = e.touches[0].clientY)}
          onTouchEnd={(e) => {
            if (e.changedTouches[0].clientY - y.current > 55) close();
          }}
        >
          {back ? (
            <button aria-label="返回" onClick={back}>
              <ChevronLeft />
            </button>
          ) : (
            <span />
          )}
          <b>{title}</b>
          <button aria-label="关闭" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="sheetScroll" key={title}>
          {children}
        </div>
      </div>
    </div>,
    root,
  );
}

export default function NutritionDiary({
  data,
  update,
  dark,
  toggle,
}: {
  data: AppData;
  update: Update;
  dark: boolean;
  toggle: Action;
}) {
  const raw = data.nutrition ?? emptyNutritionLog;
  const log = useMemo(() => ({ ...preferences(raw), entries: raw.entries.map(toDish) }), [raw]);
  const saving = useRef(false);
  const [ago, setDay] = useState(0);
  const [panel, setPanel] = useState(''),
    [meal, setMeal] = useState<Meal>('dinner'),
    [method, setMethod] = useState(0);
  const [section, setSection] = useState(0),
    [text, setText] = useState(''),
    [query, setQuery] = useState('');
  const [list, setList] = useState<Dish[]>([]),
    [edit, setEdit] = useState<SavedDish | null>(null),
    [origin, setOrigin] = useState('');
  const [message, setMessage] = useState<Notice | null>(null),
    timer = useRef<number | undefined>(undefined);
  const [warning, warn] = useState(''),
    [manual, setManual] = useState(goal(null, null, null, null)),
    [name, setName] = useState('');
  const [fromMeal, fromMealSet] = useState(false);
  const [labelIndex, setLabelIndex] = useState<number | null>(null);
  const [photo, setPhoto] = useState<LabelDraft | null>(null),
    [photoName, setPhotoName] = useState(''),
    [savedMeal, setSavedMeal] = useState('');
  const [span, period] = useState(7),
    [metric, selectMetric] = useState(0),
    [bar, selectBar] = useState<number | null>(null);
  const [plan, setPlan] = useState(log.mode),
    [targets, setTargets] = useState(log.targets),
    [which, pick] = useState(0);
  const [auto, setAuto] = useState<boolean | null>(null),
    [waterGoal, setWaterGoal] = useState(log.waterGoal);
  const date = day(ago),
    goals = goalsFor(data, date),
    train = training(data, date);
  const all = log.entries.filter((e) => e.date === date),
    total = sum(all),
    water = log.water[date] || 0;
  const here = all.filter((e) => e.meal === meal);
  const weekStart = Math.floor(ago / 7) * 7;
  const week = Array.from({ length: 7 }, (_, i) => weekStart + 6 - i);
  const preferred = meals.find((m) => !all.some((e) => e.meal === m.key))?.key || 'snack';
  const today = ago === 0;
  useEffect(() => () => clearTimeout(timer.current), []);
  async function save(change: (old: NutritionLog) => NutritionLog) {
    if (saving.current) return false;
    saving.current = true;
    try {
      await update((old) => {
        const next = change(old);
        if (!isNutritionLog(next)) throw new Error('请检查份量和营养数值。');
        return next;
      });
      return true;
    } catch {
      notice('保存失败，请检查数值和设备存储空间后重试');
      return false;
    } finally {
      saving.current = false;
    }
  }
  function patch(change: (prefs: DiarySettings) => Partial<DiarySettings>) {
    return save((old) => {
      const prefs = preferences(old);
      return { ...old, diary: { ...prefs, ...change(prefs) } };
    });
  }
  const close = () => {
    setPanel('');
    warn('');
    setEdit(null);
    setOrigin('');
    setLabelIndex(null);
  };
  function notice(msg: string, undo: Action | null = null) {
    clearTimeout(timer.current);
    setMessage({ msg, undo });
    timer.current = window.setTimeout(() => setMessage(null), 3200);
  }
  function open(tab: string) {
    setMessage(null);
    warn('');
    setPanel(tab);
  }
  function add(m = preferred, tab = 0) {
    setMeal(m);
    setMethod(tab);
    setSection(log.favorites.length ? 0 : log.entries.length ? 1 : 3);
    setEdit(null);
    setOrigin('');
    setLabelIndex(null);
    setPhoto(null);
    setPhotoName('包装食品');
    setText('');
    setName('');
    setManual(goal(null, null, null, null));
    setQuery('');
    open('add');
  }
  function review(items: Dish[], prev = panel, ex: SavedDish | null = null) {
    setList(items);
    setLabelIndex(null);
    setEdit(ex);
    setOrigin(prev);
    setSavedMeal('');
    open('review');
  }
  async function commit(items: Dish[], editing: SavedDish | null = null) {
    if (!items.length || !items.every(available)) return warn('请核对食物及份量');
    const added = items.map((d) => record(d, date, meal, editing?.id));
    const previous = raw.entries.find((e) => e.id === editing?.id);
    if (
      !(await save((old) => {
        if (editing && !old.entries.some((e) => e.id === editing.id)) throw new Error('记录已删除');
        return {
          ...old,
          entries: editing
            ? old.entries.map((e) => (e.id === editing.id ? added[0] : e))
            : [...old.entries, ...added],
        };
      }))
    )
      return;
    close();
    notice((editing ? '已更新' : '已记入') + label(meal) + ' · ' + num(sum(items).energy) + ' 千卡', () =>
      save((old) => ({
        ...old,
        entries: previous
          ? old.entries.map((e) => (e.id === previous.id ? previous : e))
          : old.entries.filter((e) => !added.some((a) => a.id === e.id)),
      })),
    );
  }
  async function erase(item: SavedDish) {
    const index = raw.entries.findIndex((e) => e.id === item.id);
    const removed = raw.entries[index];
    if (
      !removed ||
      !(await save((old) => ({ ...old, entries: old.entries.filter((e) => e.id !== item.id) })))
    )
      return;
    close();
    notice('已删除 ' + item.name, () =>
      save((old) => {
        const entries = [...old.entries];
        entries.splice(index, 0, removed);
        return { ...old, entries };
      }),
    );
  }
  async function favorite(d: Dish) {
    if (!available(d)) return warn('请先核对份量');
    const found = log.favorites.some((f) => equal(d, f));
    if (
      (await patch(({ favorites }) => ({
        favorites: found ? favorites.filter((f) => !equal(f, d)) : [asFavorite(d), ...favorites],
      }))) &&
      panel !== 'review'
    )
      notice(found ? '已取消收藏' : '已加入常吃');
  }
  async function hydrate(delta: number) {
    let previous = water,
      v = water;
    if (
      (await patch((p) => {
        previous = p.water[date] ?? 0;
        v = cap(previous + delta, 20000);
        return { water: { ...p.water, [date]: v } };
      })) &&
      panel !== 'water'
    )
      notice('已喝水 ' + num(v) + ' ml', () => patch((p) => ({ water: { ...p.water, [date]: previous } })));
  }
  function goPlan() {
    setTargets(structuredClone(log.targets));
    setPlan(log.mode);
    pick(train ? 0 : 1);
    setAuto(log.manual[date] ?? null);
    setWaterGoal(log.waterGoal);
    open('plan');
  }
  async function savePlan() {
    if (
      targets.some((pair) =>
        pair.some((g) =>
          nutrients.some(({ key, limit }) => g[key] !== null && (g[key] < 0.1 || g[key] > limit)),
        ),
      ) ||
      !waterGoal ||
      waterGoal < 1 ||
      waterGoal > 20000
    )
      return warn('目标可留空，热量和饮水上限为 20000，营养素上限为 2000，填写时须大于零。');
    if (
      await save((old) => {
        const prefs = preferences(old);
        const diary = { ...prefs, targets, mode: plan, manual: { ...prefs.manual, [date]: auto }, waterGoal };
        return {
          ...old,
          diary,
          goals: targets[plan][(auto ?? data.trainings.some((t) => t.date === date)) ? 0 : 1],
        };
      })
    ) {
      close();
      notice('已更新目标');
    }
  }
  function understand(raw: string) {
    const items = parseMeal(raw);
    if (!items.length) return warn('暂时没认出食物，试试「两个鸡蛋和一杯牛奶」或手动录入。');
    const m = /早餐|早上|早饭/.test(raw)
      ? 'breakfast'
      : /午餐|中午|午饭/.test(raw)
        ? 'lunch'
        : /晚餐|晚上|晚饭/.test(raw)
          ? 'dinner'
          : /加餐/.test(raw)
            ? 'snack'
            : meal;
    setMeal(m);
    review(items);
  }
  function waterLine() {
    return (
      <div className="waterLine">
        <button onClick={() => open('water')} aria-label="饮水明细">
          <Droplet fill="currentColor" size={20} />
          <b>饮水</b>
          <span className="waterTrack">
            <i style={{ width: cap((100 * water) / log.waterGoal, 100) + '%' }} />
          </span>
          <span>
            {num(water)} <small>/ {num(log.waterGoal)} ml</small>
          </span>
        </button>
        <button className="waterAdd" onClick={() => hydrate(250)}>
          +250
        </button>
      </div>
    );
  }
  function showTrend() {
    period(7);
    selectBar(null);
    selectMetric(0);
    open('trends');
  }
  function pickDate(i: number) {
    setDay(i);
    close();
    setMessage(null);
  }
  const dayName = (i: number) => '日一二三四五六'[stamp(day(i)).getDay()];
  const mealSelect = (
    <Seg
      values={meals.map((m) => m.label)}
      active={meals.findIndex((m) => m.key === meal)}
      choose={(i) => setMeal(meals[i].key)}
    />
  );
  function addPanel() {
    const prev = log.entries.filter((e) => e.date === day(ago + 1) && e.meal === meal);
    const recent = last([...log.entries].reverse().sort((a, b) => b.date.localeCompare(a.date))).slice(0, 10);
    const matches = query.trim()
      ? last([...catalog, ...log.favorites, ...recent]).filter(
          (f) =>
            f.name.includes(query.trim()) ||
            foodCatalog.some(
              (row) => row.id === f.key && (row.name + ' ' + row.aliases).includes(query.trim()),
            ),
        )
      : [log.favorites, recent, prev, catalog][section];
    return (
      <>
        {mealSelect}
        <div className="methods" hidden={labelIndex !== null}>
          {types.map((item, i) => {
            const Icon = tabIcons[i];
            return (
              <button
                key={item}
                aria-pressed={method === i}
                onClick={() => {
                  setMethod(i);
                  warn('');
                }}
              >
                <Icon size={20} />
                {item}
              </button>
            );
          })}
        </div>
        {method === 0 && (
          <>
            <div className="lookup">
              <Search size={18} />
              <input
                type="search"
                placeholder="搜索食物或套餐"
                aria-label="搜索食物"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {!query && (
              <div className="smallTabs">
                {['收藏', '最近', '昨天', '食物库'].map((n, i) => (
                  <button key={n} aria-pressed={i === section} onClick={() => setSection(i)}>
                    {n}
                  </button>
                ))}
              </div>
            )}
            {!query && section === 2 && prev.length > 0 && (
              <button className="accept pale" onClick={() => commit(prev)}>
                <Copy size={17} />
                复制昨天的{label(meal)} · {num(sum(prev).energy)} 千卡
              </button>
            )}
            <div className="foodList">
              {matches.map((d, i) => (
                <div className="foodLine" key={i}>
                  <button className="foodSelect" onClick={() => review([d])}>
                    <b>{d.name}</b>
                    <small>
                      {portion(d)} · {num(d.nutrition.energy)} 千卡
                    </small>
                  </button>
                  <button className="smallAdd" aria-label={'直接添加' + d.name} onClick={() => commit([d])}>
                    <Plus />
                  </button>
                </div>
              ))}
              {!matches.length && (
                <p className="hint">
                  {query
                    ? '暂未找到，试试手动录入。'
                    : section === 2
                      ? '昨天这餐没有记录。'
                      : '在食物详情点星号即可收藏。'}
                </p>
              )}
            </div>
          </>
        )}
        {method === 1 && (
          <>
            <textarea
              className="thought"
              placeholder="比如，午餐一份双腿饭，米饭减半"
              aria-label="描述吃了什么"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button className="example" onClick={() => setText(example)}>
              <Sparkles size={16} />
              试一句示例
            </button>
            <p className="hint">
              本地按关键词估算鸡腿饭、鸡蛋、牛奶等常见食物。同种食物请合并份量，未识别的部分请手动补充。
            </p>
            <button className="accept" disabled={!text.trim()} onClick={() => understand(text)}>
              <Sparkles size={18} />
              拆分并核对
            </button>
          </>
        )}
        {method === 2 && (
          <div className="nutrition-form">
            {labelIndex === null && (
              <NutritionPhoto
                startsWithLabel={!!photo}
                readLabel={(result) => {
                  setPhoto(result ? labelDraftFor(result) : null);
                  warn('');
                }}
                chooseFood={(id) => review([id === 'chicken-rice' ? plate(1) : foods[id]])}
              />
            )}
            {photo && (
              <form
                className="nutrition-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const result = labelPortionFor(photo);
                  if (!result || !photoName.trim())
                    return warn('请填写名称、表格单位、营养数值和实际食用量。');
                  const food = labelDish(photoName.trim(), result);
                  if (labelIndex === null) review([food]);
                  else {
                    setList(list.map((current, i) => (i === labelIndex ? food : current)));
                    setLabelIndex(null);
                    open('review');
                  }
                }}
              >
                <p className="hint">请对照包装核对识别结果，空白项目不计入合计。</p>
                <label>
                  食物或餐点名称
                  <input
                    required
                    maxLength={60}
                    value={photoName}
                    onChange={(e) => setPhotoName(e.target.value)}
                  />
                </label>
                <LabelEditor
                  draft={photo}
                  change={(v) => {
                    setPhoto(v);
                    warn('');
                  }}
                />
                <button type="submit" className="accept">
                  核对这份记录
                </button>
              </form>
            )}
          </div>
        )}
        {method === 3 && (
          <>
            <label className="nameInput">
              食物或套餐名称
              <input
                value={name}
                maxLength={32}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如，食堂牛肉饭"
              />
            </label>
            <Values values={manual} change={setManual} />
            <p className="hint">只填已知的营养值，确认时可以调整份数和收藏。</p>
            <button
              className="accept"
              onClick={() => {
                if (
                  !name.trim() ||
                  keys.every((k) => manual[k] === null) ||
                  nutrients.some(
                    ({ key, limit }) => manual[key] !== null && (manual[key] < 0 || manual[key] > limit),
                  )
                )
                  return warn('请填写名称和至少一项有效数值。');
                review([dish(name.trim(), manual)]);
              }}
            >
              核对这份记录
            </button>
          </>
        )}
      </>
    );
  }
  function reviewPanel() {
    const revise = (i: number, x: Dish) => setList(list.map((v, j) => (j === i ? x : v)));
    return (
      <>
        {mealSelect}
        {origin === 'add' && method === 1 && (
          <p className="hint">根据「{text}」估算。请核对食物和份量，漏掉的请另外添加。</p>
        )}
        {list.map((d, i) => {
          const fav = log.favorites.some((f) => equal(f, d));
          const step = d.unit === 'g' || d.unit === 'ml' ? 25 : d.unit === '份' ? 0.5 : 1;
          return (
            <div className="portionBox" key={i}>
              <div className="lineName">
                <b>{d.name}</b>
                <button
                  aria-label={fav ? '取消收藏' : '加入常吃'}
                  className="favorite"
                  aria-pressed={fav}
                  onClick={() => favorite(d)}
                >
                  <Star fill={fav ? 'currentColor' : 'none'} size={20} />
                </button>
                {list.length > 1 && (
                  <button
                    aria-label={'移除' + d.name}
                    onClick={() => setList(list.filter((_, j) => j !== i))}
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
              {d.legs && (
                <>
                  <Seg
                    values={['单腿', '双腿']}
                    active={d.legs - 1}
                    choose={(v) => revise(i, plate(v === 0 ? 1 : 2, d.rice, d.qty, d.chicken))}
                  />
                  <div className="inlineLabel">米饭 · 每份 {fmt(d.rice!)} g</div>
                  <Seg
                    values={['不吃', '半份', '少饭', '正常', '加饭']}
                    active={[0, 112.5, 150, 225, 300].indexOf(d.rice!)}
                    choose={(v) => revise(i, plate(d.legs, [0, 112.5, 150, 225, 300][v], d.qty, d.chicken))}
                  />
                  <div className="inlineLabel">鸡腿大小</div>
                  <Seg
                    values={chickenSizes.map(([, n]) => n)}
                    active={chickenSizes.findIndex(([g]) => g === d.chicken)}
                    choose={(v) => revise(i, plate(d.legs, d.rice, d.qty, chickenSizes[v][0]))}
                  />
                </>
              )}
              <div className="qty">
                <button
                  aria-label="减少"
                  onClick={() => revise(i, changeQty(d, Math.max(step, d.qty - step)))}
                  disabled={d.qty <= step}
                >
                  <Minus />
                </button>
                <span>
                  <input
                    type="number"
                    inputMode="decimal"
                    aria-label={d.name + '份量'}
                    value={d.qty || ''}
                    min="0"
                    step="any"
                    onChange={(e) => revise(i, changeQty(d, Math.max(0, Number(e.target.value))))}
                  />
                  {d.unit}
                </span>
                <button aria-label="增加" onClick={() => revise(i, changeQty(d, d.qty + step))}>
                  <Plus />
                </button>
              </div>
              {d.legs && <small>每只鸡腿按约 {d.chicken} g 可食部分估算，含配菜和卤汁。</small>}
              {d.parts && <small>{d.parts}</small>}
              {d.label && (
                <button
                  className="linkWide"
                  onClick={() => {
                    setLabelIndex(i);
                    setPhotoName(d.name);
                    setPhoto(labelDraftFor(d.label!));
                    setMethod(2);
                    open('add');
                  }}
                >
                  核对营养成分表
                </button>
              )}
              {!d.legs && !d.key && !d.parts && !d.label && (
                <>
                  <label className="nameInput">
                    食物名称
                    <input value={d.name} onChange={(e) => revise(i, { ...d, name: e.target.value })} />
                  </label>
                  <Values values={d.base} change={(base) => revise(i, changeQty({ ...d, base }, d.qty))} />
                  <small>以上为每份营养值</small>
                </>
              )}
            </div>
          );
        })}
        <Totals items={list} />
        <button className="accept" disabled={!list.every(available)} onClick={() => commit(list, edit)}>
          {edit ? '保存修改' : '记入' + label(meal)} · {num(sum(list).energy)} 千卡
        </button>
        {list.length > 1 && (
          <button
            className="linkWide"
            onClick={() => {
              setSavedMeal('');
              fromMealSet(false);
              open('bundle');
            }}
          >
            收藏为一个套餐
          </button>
        )}
        {edit && (
          <button className="linkWide red" onClick={() => erase(edit)}>
            删除这条记录
          </button>
        )}
      </>
    );
  }
  function mealPanel() {
    const prev = log.entries.filter((e) => e.date === day(ago + 1) && e.meal === meal);
    return (
      <>
        {here.length > 0 && (
          <>
            <Totals items={here} />
            <div className="foodList">
              {here.map((d) => (
                <Row
                  key={d.id}
                  id={d.name}
                  hold={() => favorite(d)}
                  remove={() => erase(d)}
                  open={() => review([d], 'meal', d)}
                >
                  <span>
                    <b>{d.name}</b>
                    <small>{portion(d)}</small>
                  </span>
                  <span>{num(d.nutrition.energy)} 千卡</span>
                  <ChevronRight size={16} />
                </Row>
              ))}
            </div>
            <p className="hint">轻点调整份量，左滑删除，长按收藏。</p>
          </>
        )}
        {here.length === 0 && <p className="hint">这餐还没有记录。</p>}
        <button className="accept" onClick={() => add(meal)}>
          <Plus size={18} />
          添加食物
        </button>
        {prev.length > 0 && (
          <button className="linkWide" onClick={() => review(prev, 'meal')}>
            <Copy size={16} />
            复制昨天的{label(meal)}
          </button>
        )}
        {here.length > 0 && (
          <button
            className="linkWide"
            onClick={() => {
              setList(here);
              setOrigin('meal');
              setSavedMeal('');
              fromMealSet(true);
              open('bundle');
            }}
          >
            <Star size={16} />
            收藏整餐为套餐
          </button>
        )}
      </>
    );
  }
  function planPanel() {
    const actual = data.trainings.some((t) => t.date === date);
    return (
      <>
        <div className="minor">当天类型 · {dateText(date)}</div>
        <Seg
          values={['跟随训练', '训练日', '休息日']}
          active={auto === null ? 0 : auto ? 1 : 2}
          choose={(v) => {
            setAuto([null, true, false][v]);
            pick(v === 0 ? (actual ? 0 : 1) : v - 1);
          }}
        />
        <p className="hint">
          {actual ? '当天已有训练记录' : '当天还未记录训练'}，当前应用{(auto ?? actual) ? '训练日' : '休息日'}
          目标。
        </p>
        <div className="minor">目标模式</div>
        <Seg values={modes} active={plan} choose={setPlan} />
        <div className="minor">编辑每日目标</div>
        <Seg values={['训练日', '休息日']} active={which} choose={pick} />
        <Values
          values={targets[plan][which]}
          change={(v) => {
            const next = structuredClone(targets);
            next[plan][which] = v;
            setTargets(next);
          }}
        />
        <label className="nameInput">
          每日饮水 · ml
          <input
            inputMode="numeric"
            type="number"
            value={waterGoal || ''}
            onChange={(e) => setWaterGoal(Number(e.target.value))}
          />
        </label>
        <p className="hint">初始数值仅为示例，按需修改或留空。修改模式或目标会同步更新趋势中的目标线。</p>
        <button className="accept" onClick={savePlan}>
          保存目标
        </button>
        <button className="linkWide" onClick={toggle}>
          {dark ? <Sun size={17} /> : <Moon size={17} />}切换{dark ? '浅色' : '深色'}外观
        </button>
      </>
    );
  }
  function trendPanel() {
    const days = Array.from({ length: span }, (_, i) => {
      const d = day(ago + span - i - 1),
        items = log.entries.filter((x) => x.date === d);
      return { d, n: sum(items), g: goalsFor(data, d), trained: training(data, d), recorded: !!items.length };
    });
    const k = keys[metric],
      unit = metric ? 'g' : '千卡';
    const selected = days[bar ?? span - 1];
    const top = Math.max(1, ...days.flatMap((d) => [d.n[k] ?? 0, d.g[k] ?? 0])) * 1.08;
    const tracked = days.filter((d) => d.recorded && d.n[k] !== null);
    const mean = (rows: typeof days, key: Nutrient) =>
      rows.length ? num(rows.reduce((v, d) => v + (d.n[key] ?? 0), 0) / rows.length) : '—';
    const targeted = tracked.filter((d) => d.g[k] !== null);
    const success = targeted.filter((d) => d.n[k]! >= d.g[k]!).length;
    return (
      <>
        <Seg
          values={['近 7 天', '近 30 天']}
          active={span === 7 ? 0 : 1}
          choose={(i) => {
            period(i ? 30 : 7);
            selectBar(null);
          }}
        />
        <div className="smallTabs">
          {nutrients.map(({ label }, i) => (
            <button key={i} aria-pressed={metric === i} onClick={() => selectMetric(i)}>
              {label}
            </button>
          ))}
        </div>
        <div className={'graph ' + k}>
          <small>
            {dateText(days[0].d)} – {dateText(days[span - 1].d)} · 日均
          </small>
          <h2>
            {mean(tracked, k)} <small>{unit}</small>
          </h2>
          <div
            className="columns"
            role="group"
            aria-label="每日摄入和目标"
            onPointerMove={(e) => {
              if (e.buttons) {
                const r = e.currentTarget.getBoundingClientRect();
                selectBar(cap(Math.floor(((e.clientX - r.left) * span) / r.width), span - 1));
              }
            }}
          >
            {days.map((d, i) => (
              <button
                key={i}
                aria-label={dateText(d.d) + ' ' + num(d.n[k]) + unit}
                aria-pressed={selected === d}
                onClick={() => selectBar(i)}
              >
                <i style={{ height: (100 * (d.n[k] ?? 0)) / top + '%' }} />
                {d.g[k] !== null && <em style={{ bottom: (100 * d.g[k]) / top + '%' }} />}
              </button>
            ))}
          </div>
          <div className="axis">
            {days
              .filter((d, i) => span === 7 || [0, 7, 14, 21, 29].includes(i))
              .map((d) => (
                <small key={d.d}>
                  {span === 7 ? '周' + '日一二三四五六'[stamp(d.d).getDay()] : dateText(d.d)}
                </small>
              ))}
          </div>
          <div className="point">
            {dateText(selected.d)} · {selected.trained ? '训练日' : '休息日'}{' '}
            <b>
              {selected.recorded ? num(selected.n[k]) : '—'} / {num(selected.g[k])} {unit}
            </b>
          </div>
        </div>
        <div className="foodList comparisons">
          {[
            [
              '训练日日均',
              mean(
                tracked.filter((d) => d.trained),
                k,
              ) +
                ' ' +
                unit,
            ],
            [
              '休息日日均',
              mean(
                tracked.filter((d) => !d.trained),
                k,
              ) +
                ' ' +
                unit,
            ],
            ['达到目标值', success + ' / ' + targeted.length + ' 天'],
          ].map(([s, v]) => (
            <div key={s}>
              {s}
              <b>{v}</b>
            </div>
          ))}
        </div>
        <p className="hint">
          虚线为每日目标。仅统计有饮食记录的日期，含尚未记完的当天。达到目标值指记录量大于或等于设定值。
        </p>
      </>
    );
  }
  const titles: Record<string, string> = {
    add: labelIndex === null ? '记一笔' : '核对营养成分表',
    review: edit ? '编辑食物' : '核对份量',
    meal: label(meal),
    plan: '饮食目标',
    water: '饮水记录',
    trends: '营养趋势',
    bundle: '收藏套餐',
    calendar: '选择日期',
    detail: '营养明细',
    copy: '复制前一天',
  };
  const previous = log.entries.filter((e) => e.date === day(ago + 1));
  const back =
    panel === 'add' && labelIndex !== null
      ? () => {
          setLabelIndex(null);
          open('review');
        }
      : panel === 'review' && origin
        ? () => open(origin)
        : panel === 'bundle'
          ? () => open(fromMeal ? 'meal' : 'review')
          : null;
  return (
    <>
      <main className="dining">
        <header className="header foodHeader">
          <div className="header-copy">
            <h1>饮食</h1>
            <button onClick={() => open('calendar')}>
              {today ? '今天 · ' : ''}
              {dateText(date)}
              <ChevronDown size={15} />
            </button>
          </div>
          <button className="icon-button" aria-label="营养趋势" onClick={showTrend}>
            <ChartNoAxesCombined size={22} />
          </button>
          <button className="icon-button" aria-label="饮食目标" onClick={goPlan}>
            <SlidersHorizontal size={20} />
          </button>
        </header>
        <div className="weekStrip">
          {week.map((i) => (
            <button
              key={i}
              aria-label={dateText(day(i))}
              aria-pressed={i === ago}
              onClick={() => pickDate(i)}
            >
              <small>{i === 0 ? '今' : dayName(i)}</small>
              <b>{stamp(day(i)).getDate()}</b>
            </button>
          ))}
        </div>
        <div className="surface">
          <Budget total={total} goals={goals} onPlan={goPlan} train={train} show={() => open('detail')} />
          {waterLine()}
          {all.some((d) => keys.some((k) => d.nutrition[k] === null)) && (
            <p className="hint">合计仅包含已填写的数值</p>
          )}
        </div>
        <section className="entryCapsule">
          <button onClick={() => add(preferred, 1)}>
            <Sparkles size={19} />
            一句话记饮食
          </button>
          <button onClick={() => add(preferred, 2)} aria-label="拍照录入">
            <Camera size={21} />
          </button>
        </section>
        <div className="foodHeading">
          <h2>餐次记录</h2>
          <button onClick={() => open('copy')}>
            <Copy size={15} />
            {today ? '复制昨天' : '复制前一天'}
          </button>
        </div>
        <div className="mealBlock surface">
          {meals.map(({ key, label }, i) => {
            const items = all.filter((e) => e.meal === key),
              Icon = icons[i];
            return (
              <div className={'mealRow ' + key} key={key}>
                <button
                  className="mealMain"
                  onClick={() => {
                    setMeal(key);
                    open('meal');
                  }}
                >
                  <span className="mealIcon">
                    <Icon size={21} />
                  </span>
                  <span className="mealCopy">
                    <b>{label}</b>
                    <small>{items.length ? source(items) : '还没记录'}</small>
                  </span>
                  {items.length > 0 && (
                    <span className="mealEnergy">
                      {num(sum(items).energy)} <small>千卡</small>
                    </span>
                  )}
                </button>
                <button className="smallAdd" aria-label={'添加' + label} onClick={() => add(key)}>
                  <Plus />
                </button>
              </div>
            );
          })}
        </div>
      </main>
      <button className="addFood" onClick={() => add()} aria-label="记一笔">
        <Plus size={29} />
      </button>
      {panel && (
        <Tray title={titles[panel]} back={back} close={close}>
          {panel === 'add' && addPanel()}
          {panel === 'meal' && mealPanel()}
          {panel === 'review' && reviewPanel()}
          {panel === 'plan' && planPanel()}
          {panel === 'trends' && trendPanel()}
          {panel === 'detail' && (
            <>
              <div className="minor">
                {dateText(date)} · {train ? '训练日' : '休息日'} · {modes[log.mode]}
              </div>
              <div className="foodList comparisons">
                {nutrients.map(({ key, label }) => {
                  const diff = goals[key] === null || total[key] === null ? null : goals[key] - total[key];
                  return (
                    <div key={key}>
                      {label}
                      <span>
                        {fmt(total[key])} / {fmt(goals[key])}
                      </span>
                      <b>
                        {diff === null ? '—' : (diff < 0 ? '超出 ' : '还差 ') + fmt(Math.abs(diff))}{' '}
                        {key === 'energy' ? '千卡' : 'g'}
                      </b>
                    </div>
                  );
                })}
              </div>
              <button className="accept" onClick={goPlan}>
                调整目标
              </button>
              <button className="linkWide" onClick={showTrend}>
                查看趋势
              </button>
            </>
          )}
          {panel === 'calendar' && (
            <>
              <div className="minor">最近 30 天</div>
              <div className="dateGrid">
                {Array.from({ length: 30 }, (_, j) => 29 - j).map((i) => (
                  <button key={i} aria-pressed={ago === i} onClick={() => pickDate(i)}>
                    {i === 0 ? '今天' : stamp(day(i)).getMonth() + 1 + '/' + stamp(day(i)).getDate()}
                  </button>
                ))}
              </div>
              <label className="nameInput">
                其他日期
                <input
                  type="date"
                  max={day()}
                  value={date}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v && v <= day())
                      pickDate(Math.round((stamp(day()).getTime() - stamp(v).getTime()) / 86400000));
                  }}
                />
              </label>
            </>
          )}
          {panel === 'water' && (
            <>
              <div className="waterDetail">
                <GlassWater size={38} />
                <b>
                  {num(water)} <small> / {num(log.waterGoal)} ml</small>
                </b>
                <span className="waterTrack">
                  <i style={{ width: cap((100 * water) / log.waterGoal, 100) + '%' }} />
                </span>
              </div>
              <div className="increments">
                {[-250, 250, 500].map((n) => (
                  <button key={n} onClick={() => hydrate(n)} disabled={!water && n < 0}>
                    {n > 0 ? '+' : ''}
                    {n} ml
                  </button>
                ))}
              </div>
              <button className="accept" onClick={close}>
                完成
              </button>
            </>
          )}
          {panel === 'bundle' && (
            <>
              <label className="nameInput">
                套餐名称
                <input
                  placeholder="例如，训练日早餐"
                  value={savedMeal}
                  onChange={(e) => setSavedMeal(e.target.value)}
                  maxLength={30}
                />
              </label>
              <p className="hint">{source(list)}</p>
              <Totals items={list} />
              <button
                className="accept"
                disabled={!savedMeal.trim() || !list.every(available)}
                onClick={async () => {
                  const bundle = dish(savedMeal.trim(), sum(list), '份', 1, { parts: source(list) });
                  if (
                    !(await patch((p) => ({
                      favorites: [bundle, ...p.favorites.filter((f) => !equal(f, bundle))],
                    })))
                  )
                    return;
                  open(fromMeal ? 'meal' : 'review');
                  notice('已收藏到常吃');
                }}
              >
                保存套餐
              </button>
            </>
          )}
          {panel === 'copy' && (
            <>
              <p className="hint">
                选择 {dateText(day(ago + 1))} 的一餐，核对后会追加到 {dateText(date)}。
              </p>
              <div className="foodList">
                {meals.map((m) => {
                  const items = previous.filter((e) => e.meal === m.key);
                  return (
                    <button
                      key={m.key}
                      className="copyLine"
                      disabled={!items.length}
                      onClick={() => {
                        setMeal(m.key);
                        review(items, 'copy');
                      }}
                    >
                      <span>
                        <b>{m.label}</b>
                        <small>{source(items) || '没有记录'}</small>
                      </span>
                      <span>{num(sum(items).energy)} 千卡</span>
                      <ChevronRight size={16} />
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {warning && (
            <p className="warn" role="alert">
              {warning}
            </p>
          )}
        </Tray>
      )}
      {message &&
        createPortal(
          <div className="notice" role="status">
            {message.msg}
            {message.undo && (
              <button
                onClick={() => {
                  message.undo?.();
                  setMessage(null);
                }}
              >
                撤销
              </button>
            )}
          </div>,
          root,
        )}
    </>
  );
}
