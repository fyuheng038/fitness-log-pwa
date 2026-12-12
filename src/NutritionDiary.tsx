import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, PenLine, Search, CookingPot, ChevronLeft, ChevronRight, Coffee, Moon, Plus, Sunrise, Sun } from 'lucide-react';
import {
  chickenSizes, defaultPlate, emptyNutritionValues, estimatePlate, foodCatalog, forAmount,
  meals, nutrients, nutritionFromLabel, plateName, riceSizes, sumNutrition,
  type EnergyUnit, type FoodEntry, type LabelBasis, type LabelPortion, type Meal, type Nutrient,
  type NutrientValues, type NutritionLog, type PlatePortions,
} from './nutrition';
import NutritionPhoto from './NutritionPhoto';
import type { RecognizedLabel } from './nutritionLabel';

type Update = (change: (current: NutritionLog) => NutritionLog) => Promise<void>;
type Screen = { type: 'day' } | { type: 'goals' } | { type: 'entry'; entry?: FoodEntry; meal: Meal };
type Mode = 'estimate' | 'photo' | 'catalog' | 'manual';

const mealIcons = { breakfast: Sunrise, lunch: Sun, dinner: Moon, snack: Coffee };
const modeIcons = { estimate: CookingPot, photo: Camera, catalog: Search, manual: PenLine };
const modes: [Mode, string][] = [['estimate', '估一餐'], ['photo', '拍照录入'], ['catalog', '搜索食物'], ['manual', '手动录入']];
const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const localDate = () => new Date().toLocaleDateString('sv-SE');
const dateLabel = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'UTC' });

function format(value: number | null, kind: Nutrient) {
  return value === null ? '—' : (kind === 'energy' ? integer : number).format(value);
}

function previousOrNext(date: string, days: number) {
  const shifted = new Date(`${date}T12:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function dateText(date: string, today: string) {
  const year = date.slice(0, 4);
  const label = dateLabel.format(new Date(`${date}T12:00:00Z`));
  return year === today.slice(0, 4) ? label : `${year}年${label}`;
}

export default function NutritionDiary({ log, update }: { log: NutritionLog; update: Update }) {
  const [date, setDate] = useState(localDate);
  const [screen, setScreen] = useState<Screen>({ type: 'day' });
  const [notice, setNotice] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const today = localDate();
  const dayEntries = log.entries.filter(entry => entry.date === date);
  const goDay = (message = '') => {
    setNotice(message);
    setScreen({ type: 'day' });
  };
  const pickMeal = () => meals.find(meal => !dayEntries.some(entry => entry.meal === meal.key))?.key ?? 'snack';

  useEffect(() => {
    title.current?.closest('main')?.scrollTo(0,0);
    title.current?.focus({ preventScroll: true });
  }, [screen.type]);

  return <main className="nutrition-diary">
    {screen.type === 'day' && <>
      <header className="header nutrition-header">
        <div className="header-copy"><h1 tabIndex={-1} ref={title}>饮食</h1></div>
        <button type="button" className="text-button nutrition-main-action" onClick={() => setScreen({ type: 'entry', meal: pickMeal() })}><Plus size={18}/>记一笔</button>
      </header>
      <div className="card nutrition-date" aria-label="记录日期">
        <button type="button" className="icon-button" aria-label="前一天" onClick={() => setDate(previousOrNext(date, -1))}><ChevronLeft size={20}/></button>
        {date === today ? <strong>今天 · {dateText(date, today)}</strong>
          : <button type="button" className="text-button" onClick={() => setDate(today)}><strong>{dateText(date, today)}</strong> · 回到今天</button>}
        <button type="button" className="icon-button" aria-label="后一天" disabled={date >= today} onClick={() => setDate(previousOrNext(date, 1))}><ChevronRight size={20}/></button>
      </div>
      <NutritionSummary entries={dayEntries} goals={log.goals} isToday={date === today} onGoals={() => setScreen({ type: 'goals' })}/>
      <p className="nutrition-status" role="status">{notice}</p>
      <div className="section-line"><h2>餐次记录</h2><small className="muted">{dayEntries.length} 条记录</small></div>
      <div className="stack">
        {meals.map(({ key, label }) => {
          const list = dayEntries.filter(entry => entry.meal === key);
          const Icon = mealIcons[key];
          const energy = sumNutrition(list).totals.energy;
          return <section className="card nutrition-meal" key={key} aria-label={label}>
            <div className="nutrition-meal-head">
              <div className="nutrition-meal-label"><span><Icon size={16}/></span><h3>{label}</h3></div>
              <div className="nutrition-meal-actions">
                <small>{!list.length ? '暂无记录' : energy === null ? '热量未填' : `${format(energy, 'energy')} kcal`}</small>
                <button type="button" className="icon-button" aria-label={`添加${label}`} onClick={() => setScreen({ type: 'entry', meal: key })}><Plus size={19}/></button>
              </div>
            </div>
            {list.map(entry => <button type="button" className="nutrition-row" key={entry.id} aria-label={`编辑 ${entry.name}`} onClick={() => setScreen({ type: 'entry', entry, meal: key })}>
              <span><strong>{entry.name}</strong><small>{entryDetails(entry)}</small></span>
              <span className="nutrition-row-energy">
                {entry.nutrition.energy === null ? '—' : <>{entry.source === 'estimate' && '约 '}{format(entry.nutrition.energy, 'energy')} <small>kcal</small></>}
                <ChevronRight size={16} aria-hidden="true"/>
              </span>
            </button>)}
          </section>;
        })}
      </div>
    </>}
    {screen.type !== 'day' && <>
      <header className="header nutrition-editor-header">
        <button type="button" className="icon-button" aria-label="返回饮食记录" onClick={() => goDay()}><ChevronLeft size={22}/></button>
        <div className="header-copy">
          <h1 tabIndex={-1} ref={title}>{screen.type === 'goals' ? '每日营养目标' : screen.entry ? '编辑饮食记录' : '记一笔'}</h1>
          <p>{screen.type === 'goals' ? '填写想追踪的目标，其他项目可留空。' : dateText(date, today)}</p>
        </div>
      </header>
      {screen.type === 'goals'
        ? <GoalEditor goals={log.goals} save={goals => update(current => ({ ...current, goals }))} done={() => goDay('已保存每日目标')}/>
        : <FoodEditor date={date} meal={screen.meal} entry={screen.entry} update={update} done={goDay}/>}
    </>}
  </main>;
}

function entryDetails(entry: FoodEntry) {
  const details = nutrients.slice(1).flatMap(({ key, label, unit }) =>
    entry.nutrition[key] === null ? [] : [`${label} ${format(entry.nutrition[key], key)} ${unit}`]);
  if (entry.source === 'catalog') details.unshift(`${number.format(entry.amount)} ${entry.unit}`);
  if (entry.source === 'estimate') details.unshift('餐点估算');
  if (entry.source === 'label') {
    details.unshift(`营养表 · ${number.format(entry.label.amount)} ${entry.label.basis === 'serving' ? '份' : entry.label.basis}`);
  }
  return details.join(' · ');
}

function NutritionSummary({ entries, goals, isToday, onGoals }: {
  entries: FoodEntry[]; goals: NutrientValues; isToday: boolean; onGoals: () => void;
}) {
  const { totals, hasMissing } = sumNutrition(entries);
  const ratio = goals.energy === null || totals.energy === null ? null : totals.energy / goals.energy;
  return <section className="card nutrition-summary" aria-label="当日营养汇总">
    <div className="between"><h2>{isToday ? '今日摄入' : '当日摄入'}</h2><button type="button" className="text-button" onClick={onGoals}>设置目标</button></div>
    <div className="nutrition-energy">
      <div>
        <small>热量</small>
        <div className="nutrition-energy-value"><strong data-nutrient="energy">{format(totals.energy, 'energy')}</strong>
          <small>{goals.energy === null ? 'kcal' : `/ ${format(goals.energy, 'energy')} kcal`}</small></div>
      </div>
      {ratio !== null && <div className="nutrition-ring" style={{ background: `conic-gradient(var(--green) ${Math.min(100, ratio * 100)}%, var(--field) 0)` }}
        role="img" aria-label={`已记录热量为目标的 ${integer.format(ratio * 100)}%`}><span>{integer.format(ratio * 100)}%</span></div>}
    </div>
    <div className="nutrition-macros">
      {nutrients.slice(1).map(({ key, label, unit }) => <div className={`nutrition-macro nutrition-${key}`} key={key}>
        <span>{label}</span>
        <div><strong data-nutrient={key}>{format(totals[key], key)}</strong>
          <small>{goals[key] === null ? unit : `/ ${format(goals[key], key)} ${unit}`}</small></div>
        {goals[key] !== null && totals[key] !== null && <div className="nutrition-track" aria-hidden="true"><span style={{ width: `${Math.min(100, 100 * totals[key] / goals[key])}%` }}/></div>}
      </div>)}
    </div>
    {hasMissing && <p className="muted">合计仅包含已填写的数值。</p>}
  </section>;
}

function NutrientFields({ values, setValue, targets = false, energyUnit = 'kcal' }: {
  values: Record<Nutrient, string>; setValue: (key: Nutrient, value: string) => void; targets?: boolean; energyUnit?: EnergyUnit;
}) {
  return <div className="nutrition-pair">{nutrients.map(({ key, label, unit, limit }) =>
    <label key={key}>{label}（{key === 'energy' ? energyUnit : unit}）<input type="number" min={targets ? 0.1 : 0}
      max={key === 'energy' && energyUnit === 'kJ' ? 84000 : limit} step="any" inputMode="decimal"
      value={values[key]} onChange={event => setValue(key, event.target.value)}/></label>
  )}</div>;
}

function asFields(values: NutrientValues): Record<Nutrient, string> {
  return { energy: values.energy?.toString() ?? '', protein: values.protein?.toString() ?? '', carbs: values.carbs?.toString() ?? '', fat: values.fat?.toString() ?? '' };
}

function asValues(fields: Record<Nutrient, string>): NutrientValues {
  const parse = (value: string) => value === '' ? null : Number(value);
  return { energy: parse(fields.energy), protein: parse(fields.protein), carbs: parse(fields.carbs), fat: parse(fields.fat) };
}

function GoalEditor({ goals, save, done }: { goals: NutrientValues; save: (goals: NutrientValues) => Promise<void>; done: () => void }) {
  const [fields, setFields] = useState(() => asFields(goals));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(false);
    try { await save(asValues(fields)); done(); }
    catch { setError(true); setBusy(false); }
  }
  return <form className="nutrition-form" onSubmit={submit}>
    <fieldset disabled={busy}>
      <NutrientFields targets values={fields} setValue={(key, value) => setFields(current => ({ ...current, [key]: value }))}/>
      {error && <p className="form-error" role="alert">保存失败，请重试。</p>}
      <button className="primary" type="submit">{busy ? '正在保存…' : '保存目标'}</button>
    </fieldset>
  </form>;
}

function Readout({ values }: { values: NutrientValues }) {
  return <div className="card nutrition-readout" aria-live="polite">{nutrients.map(({ key, label, unit }) =>
    <div key={key}><small>{label}</small><strong>{format(values[key], key)}{values[key] !== null && ` ${unit}`}</strong></div>
  )}</div>;
}

function PortionEditor({ portions, change }: { portions: PlatePortions; change: (portions: PlatePortions) => void }) {
  return <>
    <div className="nutrition-pair nutrition-options" role="group" aria-label="鸡腿饭类型">
      {([1, 2] as const).map(legs => <button type="button" className="secondary nutrition-option" key={legs} aria-pressed={portions.legs === legs}
        onClick={() => change({ ...portions, legs })}>{plateName(legs)}<small>{legs} 个鸡腿</small></button>)}
    </div>
    <div className="nutrition-pair">
      <label>米饭份量<select value={portions.rice} onChange={event => {
        const match = riceSizes.find(([value]) => value.toString() === event.target.value);
        if (match) change({ ...portions, rice: match[0] });
      }}>{riceSizes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>鸡腿大小<select value={portions.chicken} onChange={event => {
        const match = chickenSizes.find(([value]) => value.toString() === event.target.value);
        if (match) change({ ...portions, chicken: match[0] });
      }}>{chickenSizes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    </div>
    <h2>每份估算</h2>
    <Readout values={estimatePlate(portions)}/>
    <p className="muted">熟米饭约 {portions.rice} g。鸡腿按 {portions.legs} 个、每个带皮可食部分约 {portions.chicken} g 计，另含配菜和卤汁。实际随份量和用油变化。</p>
  </>;
}

type LabelDraft = {
  basis: LabelBasis | '';
  energyUnit: EnergyUnit;
  fields: Record<Nutrient, string>;
  amount: string;
  packageAmount: string;
};

function labelDraftFor(label: RecognizedLabel | LabelPortion): LabelDraft {
  return {
    basis: label.basis ?? '',
    energyUnit: label.energyUnit,
    fields: asFields(label.values),
    amount: 'amount' in label ? label.amount.toString() : '',
    packageAmount: label.packageAmount?.toString() ?? '',
  };
}

function labelPortionFor(draft: LabelDraft): LabelPortion | null {
  const { basis, energyUnit } = draft;
  const amount = Number(draft.amount);
  if (!basis || amount < 0.01 || amount > (basis === 'serving' ? 100 : 5000)) return null;
  const values = asValues(draft.fields);
  if (Object.values(values).every(value => value === null)) return null;
  return { basis, energyUnit, amount, values, packageAmount: basis !== 'serving' && draft.packageAmount ? Number(draft.packageAmount) : undefined };
}

function LabelEditor({ draft, change }: { draft: LabelDraft; change: (draft: LabelDraft) => void }) {
  const label = labelPortionFor(draft);
  const packageAmount = Number(draft.packageAmount);
  const unit = draft.basis === 'serving' ? '份' : draft.basis;
  return <>
    <div className="nutrition-pair">
      <label>表格单位<select value={draft.basis} required onChange={event => change({
        ...draft, basis: event.target.value as LabelDraft['basis'], amount: '', packageAmount: '',
      })}>
        <option value="" disabled>选择表上的单位</option>
        <option value="g">每 100 g</option><option value="ml">每 100 ml</option><option value="serving">每份</option>
      </select></label>
      <label>能量单位<select value={draft.energyUnit} onChange={event => change({ ...draft, energyUnit: event.target.value as EnergyUnit })}>
        <option value="kJ">千焦（kJ）</option><option value="kcal">千卡（kcal）</option>
      </select></label>
    </div>
    <NutrientFields values={draft.fields} energyUnit={draft.energyUnit} setValue={(key, value) =>
      change({ ...draft, fields: { ...draft.fields, [key]: value } })}/>
    {unit && <>
      {draft.basis !== 'serving' && <div className="nutrition-label-portion">
        <label>整包装净含量（{unit}，选填）<input type="number" min="0.01" max="5000" step="any" inputMode="decimal"
          value={draft.packageAmount} onChange={event => change({ ...draft, packageAmount: event.target.value })}/></label>
        {packageAmount >= 0.02 && packageAmount <= 5000 && <div className="nutrition-pair">
          <button type="button" className="secondary" onClick={() => change({ ...draft, amount: (packageAmount / 2).toString() })}>吃了半包</button>
          <button type="button" className="secondary" onClick={() => change({ ...draft, amount: draft.packageAmount })}>吃了整包</button>
        </div>}
      </div>}
      <label>实际食用量（{unit}）<input type="number" min="0.01" max={draft.basis === 'serving' ? 100 : 5000}
        step="any" inputMode="decimal" required value={draft.amount} onChange={event => change({ ...draft, amount: event.target.value })}/></label>
      <h2>本次摄入</h2>
      <Readout values={label ? nutritionFromLabel(label) : emptyNutritionValues}/>
    </>}
  </>;
}

function FoodEditor({ date, meal: firstMeal, entry, update, done }: {
  date: string; meal: Meal; entry?: FoodEntry; update: Update; done: (notice?: string) => void;
}) {
  const initialFood = entry?.source === 'catalog'
    ? foodCatalog.find(food => food.id === entry.foodId && food.unit === entry.unit) : undefined;
  const [mode, setMode] = useState<Mode>(
    entry?.source === 'label' ? 'photo' : !entry || entry.source === 'estimate' ? 'estimate' : initialFood ? 'catalog' : 'manual'
  );
  const [meal, setMeal] = useState(firstMeal);
  const [portions, setPortions] = useState(entry?.source === 'estimate' ? entry.portions : defaultPlate);
  const [food, setFood] = useState(initialFood);
  const [amount, setAmount] = useState(entry?.source === 'catalog' ? entry.amount.toString() : '100');
  const [query, setQuery] = useState('');
  const [name, setName] = useState(entry?.name ?? '');
  const [fields, setFields] = useState(() => asFields(entry?.nutrition ?? emptyNutritionValues));
  const [labelDraft, setLabelDraft] = useState<LabelDraft | null>(entry?.source === 'label' ? labelDraftFor(entry.label) : null);
  const [photoMatch, setPhotoMatch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const normalizedQuery = query.trim().toLowerCase();
  const matches = foodCatalog.filter(item => `${item.name} ${item.aliases}`.toLowerCase().includes(normalizedQuery));
  const amountNumber = Number(amount);
  const catalogValues = food && amountNumber >= 0.1 && amountNumber <= 5000
    ? forAmount(food.per100, amountNumber) : emptyNutritionValues;
  const hasEntryForm = mode === 'estimate' || mode === 'manual' || (mode === 'catalog' && food) || (mode === 'photo' && labelDraft);

  function choosePhotoFood(id: string) {
    setPhotoMatch(true);
    if (id === 'chicken-rice') {
      setPortions(defaultPlate);
      setMode('estimate');
      return;
    }
    const match = foodCatalog.find(item => item.id === id);
    if (match) {
      setFood(match);
      setAmount('');
      setMode('catalog');
    }
  }

  function readPhotoLabel(result: RecognizedLabel | null) {
    setLabelDraft(result ? labelDraftFor(result) : null);
    setError('');
    if (result) setName(current => current.trim() || '包装食品');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !hasEntryForm) return;
    const common = { id: entry?.id ?? crypto.randomUUID(), date, meal };
    let next: FoodEntry;
    if (mode === 'estimate') {
      next = { ...common, source: 'estimate', name: plateName(portions.legs), portions, nutrition: estimatePlate(portions) };
    } else if (mode === 'catalog' && food) {
      const unchanged = entry?.source === 'catalog' && entry.foodId === food.id && entry.amount === amountNumber;
      next = { ...common, source: 'catalog', name: food.name, foodId: food.id, unit: food.unit,
        amount: amountNumber, nutrition: unchanged ? entry.nutrition : catalogValues };
    } else if (mode === 'photo' && labelDraft) {
      const label = labelPortionFor(labelDraft);
      if (!label || !name.trim()) {
        setError('请核对食品名称、表格单位和食用量，并填写至少一项营养值。');
        return;
      }
      next = { ...common, source: 'label', label, name: name.trim(), nutrition: nutritionFromLabel(label) };
    } else {
      const nutrition = asValues(fields);
      if (!name.trim() || Object.values(nutrition).every(value => value === null)) {
        setError(!name.trim() ? '请输入食物或餐点名称。' : '请填写至少一项营养值。');
        return;
      }
      next = { ...common, source: 'manual', name: name.trim(), nutrition };
    }
    setBusy(true);
    setError('');
    try {
      await update(current => {
        if (!entry) return { ...current, entries: [...current.entries, next] };
        if (!current.entries.some(item => item.id === entry.id)) throw new Error('记录已删除');
        return { ...current, entries: current.entries.map(item => item.id === entry.id ? next : item) };
      });
      done(`已保存${next.name}`);
    } catch {
      setError('保存失败，请返回当日记录后重试。');
      setBusy(false);
    }
  }

  async function remove() {
    if (busy || !entry) return;
    setBusy(true);
    setError('');
    try {
      await update(current => ({ ...current, entries: current.entries.filter(item => item.id !== entry.id) }));
      done('已删除饮食记录');
    } catch {
      setError('删除失败，请重试。');
      setBusy(false);
    }
  }

  return <form className="nutrition-form" onSubmit={submit}>
    <fieldset disabled={busy}>
      <div className="nutrition-pair nutrition-options" role="group" aria-label="记录方式">
        {modes.map(([key, label]) => {
          const Icon = modeIcons[key];
          return <button type="button" className="secondary nutrition-option" key={key} aria-pressed={mode === key}
          onClick={() => { setMode(key); setPhotoMatch(false); setConfirmDelete(false); setError(''); }}><Icon aria-hidden="true"/>{label}</button>;
        })}
      </div>
      {(mode !== 'photo' || labelDraft) && <label>餐次<select value={meal} onChange={event => {
        const next = meals.find(item => item.key === event.target.value);
        if (next) setMeal(next.key);
      }}>{meals.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}</select></label>}
      {photoMatch && <p className="nutrition-preview-note" role="status">{mode === 'estimate'
        ? '已匹配鸡腿饭，请确认鸡腿数量和饭量。' : '已匹配常见食物，请填这次吃的份量。'}</p>}
      {mode === 'estimate' && <PortionEditor portions={portions} change={setPortions}/>}
      {mode === 'photo' && <>
        <NutritionPhoto startsWithLabel={labelDraft !== null} readLabel={readPhotoLabel} chooseFood={choosePhotoFood}/>
        {labelDraft && <>
          <h2 className="nutrition-photo-title">核对营养表</h2>
          <label>食物或餐点名称<input required maxLength={60} value={name} onChange={event => setName(event.target.value)}/></label>
          <LabelEditor draft={labelDraft} change={change => { setLabelDraft(change); setError(''); }}/>
        </>}
      </>}
      {mode === 'catalog' && (food ? <>
        <div className="between"><h2>{food.name}</h2><button type="button" className="text-button" onClick={() => setFood(undefined)}>更换食物</button></div>
        <label>食用量（{food.unit}）<input type="number" min="0.1" max="5000" step="any" inputMode="decimal" required value={amount} onChange={event => setAmount(event.target.value)}/></label>
        <Readout values={catalogValues}/>
        <p className="muted">数值按常见食物参考值和份量换算。</p>
      </> : <>
        <label>搜索常见食物<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="例如：鸡胸肉、米饭、牛奶"/></label>
        <div className="card nutrition-food-results">
          {matches.length ? <><p className="muted">每 100 g 或 100 ml 的参考值</p>
            {matches.map(item => <button type="button" className="nutrition-row" key={item.id} onClick={() => { setFood(item); setAmount('100'); }}>
              <span><strong>{item.name}</strong><small>蛋白质 {format(item.per100.protein, 'protein')} g · 碳水 {format(item.per100.carbs, 'carbs')} g · 脂肪 {format(item.per100.fat, 'fat')} g</small></span>
              <span className="nutrition-row-energy">{format(item.per100.energy, 'energy')} <small>kcal</small><ChevronRight size={16} aria-hidden="true"/></span>
            </button>)}</> : <p className="muted">没有匹配的食物，可以切换到「估一餐」或「手动录入」。</p>}
        </div>
      </>)}
      {mode === 'manual' && <>
        <label>食物或餐点名称<input required maxLength={60} value={name} onChange={event => { setName(event.target.value); setError(''); }} placeholder="例如：一份便当"/></label>
        <NutrientFields values={fields} setValue={(key, value) => { setFields(current => ({ ...current, [key]: value })); setError(''); }}/>
        <p className="muted">填写这份食物的总营养值，可只填已知项目。</p>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {hasEntryForm && <button type="submit" className="primary">{busy ? '正在处理…' : entry ? '保存修改' : mode === 'estimate' ? '记录这份估算' : '加入记录'}</button>}
      {entry && (mode !== 'photo' || labelDraft) && (confirmDelete
        ? <div className="nutrition-pair">
          <button type="button" className="secondary" onClick={() => setConfirmDelete(false)}>取消删除</button>
          <button type="button" className="danger" onClick={remove}>确认删除记录</button>
        </div>
        : <button type="button" className="danger" onClick={() => setConfirmDelete(true)}>删除这条记录</button>)}
    </fieldset>
  </form>;
}
