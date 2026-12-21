import {
  nutrients,
  nutritionFromLabel,
  emptyNutritionValues,
  type LabelBasis,
  type EnergyUnit,
  type LabelPortion,
  type Nutrient,
  type NutrientValues,
} from './nutrition';
import type { RecognizedLabel } from './nutritionLabel';
const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
function format(value: number | null, kind: Nutrient) {
  return value === null ? '—' : (kind === 'energy' ? integer : number).format(value);
}

function NutrientFields({
  values,
  setValue,
  energyUnit = 'kcal',
}: {
  values: Record<Nutrient, string>;
  setValue: (key: Nutrient, value: string) => void;
  energyUnit?: EnergyUnit;
}) {
  return (
    <div className="nutrition-pair">
      {nutrients.map(({ key, label, unit, limit }) => (
        <label key={key}>
          {label}（{key === 'energy' ? energyUnit : unit}）
          <input
            type="number"
            min={0}
            max={key === 'energy' && energyUnit === 'kJ' ? 84000 : limit}
            step="any"
            inputMode="decimal"
            value={values[key]}
            onChange={(event) => setValue(key, event.target.value)}
          />
        </label>
      ))}
    </div>
  );
}

function asFields(values: NutrientValues): Record<Nutrient, string> {
  return {
    energy: values.energy?.toString() ?? '',
    protein: values.protein?.toString() ?? '',
    carbs: values.carbs?.toString() ?? '',
    fat: values.fat?.toString() ?? '',
  };
}

function asValues(fields: Record<Nutrient, string>): NutrientValues {
  const parse = (value: string) => (value === '' ? null : Number(value));
  return {
    energy: parse(fields.energy),
    protein: parse(fields.protein),
    carbs: parse(fields.carbs),
    fat: parse(fields.fat),
  };
}

function Readout({ values }: { values: NutrientValues }) {
  return (
    <div className="card nutrition-readout" aria-live="polite">
      {nutrients.map(({ key, label, unit }) => (
        <div key={key}>
          <small>{label}</small>
          <strong>
            {format(values[key], key)}
            {values[key] !== null && ` ${unit}`}
          </strong>
        </div>
      ))}
    </div>
  );
}

export type LabelDraft = {
  basis: LabelBasis | '';
  energyUnit: EnergyUnit;
  fields: Record<Nutrient, string>;
  amount: string;
  packageAmount: string;
};

export function labelDraftFor(label: RecognizedLabel | LabelPortion): LabelDraft {
  return {
    basis: label.basis ?? '',
    energyUnit: label.energyUnit,
    fields: asFields(label.values),
    amount: 'amount' in label ? label.amount.toString() : '',
    packageAmount: label.packageAmount?.toString() ?? '',
  };
}

export function labelPortionFor(draft: LabelDraft): LabelPortion | null {
  const { basis, energyUnit } = draft;
  const amount = Number(draft.amount);
  if (!basis || amount < 0.01 || amount > (basis === 'serving' ? 100 : 5000)) return null;
  const values = asValues(draft.fields);
  if (Object.values(values).every((value) => value === null)) return null;
  return {
    basis,
    energyUnit,
    amount,
    values,
    packageAmount: basis !== 'serving' && draft.packageAmount ? Number(draft.packageAmount) : undefined,
  };
}

export function LabelEditor({ draft, change }: { draft: LabelDraft; change: (draft: LabelDraft) => void }) {
  const label = labelPortionFor(draft);
  const packageAmount = Number(draft.packageAmount);
  const unit = draft.basis === 'serving' ? '份' : draft.basis;
  return (
    <>
      <div className="nutrition-pair">
        <label>
          表格单位
          <select
            value={draft.basis}
            required
            onChange={(event) =>
              change({
                ...draft,
                basis: event.target.value as LabelDraft['basis'],
                amount: '',
                packageAmount: '',
              })
            }
          >
            <option value="" disabled>
              选择表上的单位
            </option>
            <option value="g">每 100 g</option>
            <option value="ml">每 100 ml</option>
            <option value="serving">每份</option>
          </select>
        </label>
        <label>
          能量单位
          <select
            value={draft.energyUnit}
            onChange={(event) => change({ ...draft, energyUnit: event.target.value as EnergyUnit })}
          >
            <option value="kJ">千焦（kJ）</option>
            <option value="kcal">千卡（kcal）</option>
          </select>
        </label>
      </div>
      <NutrientFields
        values={draft.fields}
        energyUnit={draft.energyUnit}
        setValue={(key, value) => change({ ...draft, fields: { ...draft.fields, [key]: value } })}
      />
      {unit && (
        <>
          {draft.basis !== 'serving' && (
            <div className="nutrition-label-portion">
              <label>
                整包装净含量（{unit}，选填）
                <input
                  type="number"
                  min="0.01"
                  max="5000"
                  step="any"
                  inputMode="decimal"
                  value={draft.packageAmount}
                  onChange={(event) => change({ ...draft, packageAmount: event.target.value })}
                />
              </label>
              {packageAmount >= 0.02 && packageAmount <= 5000 && (
                <div className="nutrition-pair">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => change({ ...draft, amount: (packageAmount / 2).toString() })}
                  >
                    吃了半包
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => change({ ...draft, amount: draft.packageAmount })}
                  >
                    吃了整包
                  </button>
                </div>
              )}
            </div>
          )}
          <label>
            实际食用量（{unit}）
            <input
              type="number"
              min="0.01"
              max={draft.basis === 'serving' ? 100 : 5000}
              step="any"
              inputMode="decimal"
              required
              value={draft.amount}
              onChange={(event) => change({ ...draft, amount: event.target.value })}
            />
          </label>
          <h2>本次摄入</h2>
          <Readout values={label ? nutritionFromLabel(label) : emptyNutritionValues} />
        </>
      )}
    </>
  );
}
