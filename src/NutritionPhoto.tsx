import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon } from 'lucide-react';
import { foodCatalog } from './nutrition';
import type { RecognizedLabel } from './nutritionLabel';
import { scanMealPhoto, scanNutritionLabel } from './photoRecognition';

export default function NutritionPhoto({ startsWithLabel, readLabel, chooseFood }: {
  startsWithLabel: boolean;
  readLabel: (label: RecognizedLabel | null) => void;
  chooseFood: (id: string) => void;
}) {
  const [kind, setKind] = useState<'dish' | 'label'>(startsWithLabel ? 'label' : 'dish');
  const [photo, setPhoto] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [matches, setMatches] = useState<string[] | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const album = useRef<HTMLInputElement>(null);
  const operation = useRef<AbortController | null>(null);
  const url = useRef('');

  useEffect(() => () => {
    operation.current?.abort();
    if (url.current) URL.revokeObjectURL(url.current);
  }, []);

  function clearScan() {
    operation.current?.abort();
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = '';
    setPhoto('');
    setScanning(false);
    setError('');
    setMatches(null);
  }

  function changeKind(next: 'dish' | 'label') {
    if (next === kind) return;
    clearScan();
    readLabel(null);
    setKind(next);
  }

  async function scan(file?: File) {
    if (!file) return;
    clearScan();
    readLabel(null);
    if (file.size > 25 * 1024 * 1024) {
      setError('照片太大，请重新拍摄或选择 25 MB 以内的图片。');
      return;
    }
    const controller = new AbortController();
    operation.current = controller;
    url.current = URL.createObjectURL(file);
    setPhoto(url.current);
    setScanning(true);
    try {
      if (kind === 'label') {
        const label = await scanNutritionLabel(file, controller.signal);
        if (controller.signal.aborted) return;
        if (Object.values(label.values).every(value => value === null)) {
          setError('没读到营养数值。可以把表格拍清楚再试，或在下方填写能看清的项目。');
        }
        readLabel(label);
      } else {
        const candidates = await scanMealPhoto(file, controller.signal);
        if (!controller.signal.aborted) setMatches(candidates);
      }
    } catch (exception) {
      if (!controller.signal.aborted) setError(exception instanceof Error
        ? exception.message : '识别失败，请重新拍摄或选择照片。');
    } finally {
      if (!controller.signal.aborted) setScanning(false);
    }
  }

  return <>
    <div className="nutrition-pair nutrition-options" role="group" aria-label="照片类型">
      <button type="button" className="secondary nutrition-option" aria-pressed={kind === 'dish'} onClick={() => changeKind('dish')}>拍餐盘</button>
      <button type="button" className="secondary nutrition-option" aria-pressed={kind === 'label'} onClick={() => changeKind('label')}>拍营养成分表</button>
    </div>
    <p className="muted">{kind === 'label' ? '尽量拍全营养成分表，包含「每 100 g」「每 100 ml」或「每份」这行。' : '把整份食物放在画面中央。识别会建议鸡腿饭或食物库里的候选。'}</p>
    <div className="nutrition-pair">
      <button type="button" className="secondary nutrition-photo-action" onClick={() => camera.current?.click()}><Camera size={17} aria-hidden="true"/>拍照</button>
      <button type="button" className="secondary nutrition-photo-action" onClick={() => album.current?.click()}><ImageIcon size={17} aria-hidden="true"/>选照片</button>
      <input ref={camera} hidden type="file" accept="image/*" capture="environment" aria-label="用后置相机拍照"
        onChange={event => { void scan(event.target.files?.[0]); event.target.value = ''; }}/>
      <input ref={album} hidden type="file" accept="image/*" aria-label="从相册选择食物照片"
        onChange={event => { void scan(event.target.files?.[0]); event.target.value = ''; }}/>
    </div>
    <p className="muted nutrition-photo-hint">照片在这台设备上识别。首次使用需联网加载{kind === 'dish' ? '约 39 MB 的餐盘模型文件' : '营养表识别模型'}。</p>
    {photo && <img className="nutrition-photo-preview" src={photo} alt={kind === 'dish' ? '已选餐盘照片' : '已选营养成分表照片'}/>}
    {scanning && <p className="nutrition-preview-note" role="status">正在{kind === 'label' ? '读取营养成分表' : '识别餐盘'}…</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {matches && <div className="card nutrition-food-results" aria-label="照片识别结果">
      {matches.length ? <>
        <p className="muted">选择与你这份食物相符的候选</p>
        {matches.map(id => {
          const title = id === 'chicken-rice' ? '鸡腿饭套餐' : foodCatalog.find(food => food.id === id)?.name;
          return title && <button type="button" className="nutrition-row" key={id} onClick={() => chooseFood(id)}>
            <strong>{title}</strong><span className="nutrition-row-energy">核对份量 ›</span>
          </button>;
        })}
      </> : <p className="muted">这张照片里没有把握匹配食物库。可以重拍，或用「搜索食物」「估一餐」继续记录。</p>}
    </div>}
  </>;
}
