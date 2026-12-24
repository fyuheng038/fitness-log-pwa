import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Star,
  Video,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { historyFor, lessonFor, muscleInfo, prescription, asset } from './coaching';
import { personalFor, type CatalogExercise } from './catalog';
import type { AppData } from './types';
import { AnatomyPair } from './BodyMap';
import FormChecks from './FormChecks';
import Modal from './Modal';

function Frame({ id, index }: { id: string; index: number }) {
  return (
    <span
      className="filmFrame"
      style={{
        backgroundImage: 'url(' + asset(id) + ')',
        backgroundPosition: (index % 2 ? '100%' : '0%') + ' ' + (index >= 2 ? '100%' : '0%'),
      }}
    />
  );
}

// Some WebKit media requests bypass the service worker. Once playback has
// started, let it cache a normal GET if the native request didn't fill it.
const warming = new Set<string>();
function cacheForReplay(src: string) {
  if (!navigator.serviceWorker?.controller || !window.caches || warming.has(src)) return;
  warming.add(src);
  window.setTimeout(async () => {
    try {
      if (navigator.onLine && !(await caches.match(src))) {
        const response = await fetch(src, { cache: 'force-cache' });
        await response.blob();
      }
    } catch {
      // Offline storage is optional and must never interrupt playback.
    } finally {
      warming.delete(src);
    }
  }, 3500);
}

function Player({
  exercise,
  quick = false,
  showSteps = true,
  tabs,
}: {
  exercise: CatalogExercise;
  quick?: boolean;
  showSteps?: boolean;
  tabs?: ReactNode;
}) {
  const { id, name } = exercise;
  const { steps, angle, duration } = lessonFor(id);
  const [active, select] = useState(1),
    [playback, setPlayback] = useState<'paused' | 'waiting' | 'playing'>('paused'),
    [loop, repeat] = useState(false);
  const [alt, change] = useState(false),
    [speed, rate] = useState(1),
    [zoom, magnify] = useState(false),
    [wide, expand] = useState(false);
  const [position, track] = useState(steps[1].at),
    [length, measure] = useState(duration),
    [failed, fail] = useState(false),
    [ready, canPlay] = useState(false);
  const ref = useRef<HTMLVideoElement>(null),
    wrap = useRef<HTMLDivElement>(null);
  const start = useRef(steps[1].at),
    resume = useRef(false),
    playOnSwitch = useRef(false),
    attempt = useRef(0),
    requested = useRef(false),
    recovery = useRef<AbortController | null>(null),
    localUrl = useRef('');
  const playing = playback !== 'paused';
  const waiting = playback === 'waiting';
  const src = asset(id, alt ? 'angle.mp4' : 'coach.mp4');
  const focus = steps[active];
  const cut = (i: number) => (i === 0 ? 0 : i === 4 ? length : (steps[i - 1].at + steps[i].at) / 2);
  function seek(at: number) {
    start.current = at;
    track(at);
    if (ref.current?.readyState) ref.current.currentTime = at;
  }
  function run() {
    const v = ref.current;
    if (!v) return;
    requested.current = true;
    setPlayback('waiting');
    if (recovery.current) return;
    const token = ++attempt.current;
    if (failed || v.error) {
      if (localUrl.current) {
        URL.revokeObjectURL(localUrl.current);
        localUrl.current = '';
        v.src = src;
      }
      fail(false);
      canPlay(false);
      v.load();
    }
    // Keep play() inside the tap even before metadata arrives. The media
    // element queues the request and starts as soon as it has enough data.
    v.muted = true;
    v.playbackRate = speed;
    v.play().catch(() => {
      if (attempt.current !== token || ref.current !== v || v.error || recovery.current) return;
      requested.current = false;
      setPlayback('paused');
      fail(true);
    });
  }
  function pause() {
    ++attempt.current;
    requested.current = false;
    playOnSwitch.current = false;
    ref.current?.pause();
    setPlayback('paused');
  }
  // If native playback cannot reach the network or read the server's
  // response, retry once via the app cache without losing the first tap.
  async function recover(v: HTMLVideoElement) {
    if (ref.current !== v || recovery.current) return;
    const controller = new AbortController();
    recovery.current = controller;
    try {
      if (localUrl.current) throw Error();
      const response = (await window.caches?.match(src)) ?? (await fetch(src, { signal: controller.signal }));
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (ref.current !== v || controller.signal.aborted) return;
      localUrl.current = URL.createObjectURL(blob);
      v.src = localUrl.current;
      recovery.current = null;
      if (requested.current) run();
    } catch {
      if (ref.current !== v || controller.signal.aborted) return;
      recovery.current = null;
      pause();
      fail(true);
    }
  }
  useLayoutEffect(
    () => () => {
      recovery.current?.abort();
      recovery.current = null;
      if (localUrl.current) URL.revokeObjectURL(localUrl.current);
      localUrl.current = '';
    },
    [src],
  );
  function toggle() {
    if (playing) pause();
    else run();
  }
  function switchSource(next: boolean, at: number, autoplay: boolean) {
    start.current = at;
    playOnSwitch.current = autoplay;
    canPlay(false);
    fail(false);
    measure(next ? 0 : duration);
    track(at);
    change(next);
  }
  function choose(i: number, cycle = loop) {
    pause();
    select(i);
    magnify(false);
    repeat(cycle);
    const at = cycle ? cut(i) : steps[i].at;
    if (alt) {
      switchSource(false, at, cycle);
    } else {
      seek(at);
      if (cycle) run();
    }
  }
  function swap() {
    pause();
    repeat(false);
    magnify(false);
    switchSource(!alt, alt ? steps[active].at : 0, true);
  }
  useLayoutEffect(() => {
    if (playOnSwitch.current) {
      playOnSwitch.current = false;
      run();
    }
  }, [src]);
  useEffect(() => {
    if (!showSteps) {
      pause();
      repeat(false);
    }
  }, [showSteps]);
  useEffect(() => {
    if (!waiting) return;
    const timeout = window.setTimeout(() => {
      recovery.current?.abort();
      recovery.current = null;
      pause();
      fail(true);
    }, 20000);
    return () => window.clearTimeout(timeout);
  }, [waiting, src]);
  useEffect(() => {
    if (playback !== 'playing') return;
    const v = ref.current!;
    const timer = window.setInterval(() => {
      if (!v.readyState || v.seeking) return;
      if (loop && v.currentTime >= cut(active + 1) - 0.035) {
        v.currentTime = cut(active);
        return;
      }
      track(v.currentTime);
      if (!alt && !loop) select([0, 1, 2, 3].find((i) => v.currentTime < cut(i + 1)) ?? 3);
    }, 40);
    return () => clearInterval(timer);
  }, [playback, loop, active, length, alt]);
  useEffect(() => {
    const exit = () => {
      if (!document.fullscreenElement) expand(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false);
    };
    document.addEventListener('fullscreenchange', exit);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', exit);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  function full() {
    const v = ref.current as HTMLVideoElement & {
      webkitEnterFullscreen?: () => void;
      webkitSupportsFullscreen?: boolean;
    };
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    if (wide) {
      expand(false);
      return;
    }
    if (v?.webkitSupportsFullscreen && v.webkitEnterFullscreen) {
      v.webkitEnterFullscreen();
      return;
    }
    expand(true);
    if (document.fullscreenEnabled) wrap.current?.requestFullscreen?.().catch(() => expand(true));
  }
  const point = !playing && !zoom && !alt && !wide && Math.abs(position - focus.at) < 0.085;
  return (
    <>
      <div ref={wrap} className={'film' + (wide ? ' filmWide' : '')}>
        <video
          key={src}
          ref={ref}
          src={src}
          muted
          playsInline
          loop={!loop}
          preload="auto"
          aria-label={name + '真人演示'}
          style={{
            transform: zoom ? 'scale(1.55)' : 'none',
            transformOrigin: focus.x + '% ' + focus.y + '%',
          }}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            measure(v.duration);
            v.playbackRate = speed;
            v.currentTime = start.current;
          }}
          onLoadedData={() => canPlay(true)}
          onError={(e) => void recover(e.currentTarget)}
          onWaiting={(e) => {
            if (!e.currentTarget.paused) setPlayback('waiting');
          }}
          onPlaying={(e) => {
            if (e.currentTarget.paused) return;
            canPlay(true);
            requested.current = true;
            setPlayback('playing');
            cacheForReplay(src);
          }}
          onPause={(e) => {
            if (e.currentTarget.paused && !e.currentTarget.error) {
              requested.current = false;
              setPlayback('paused');
            }
          }}
          onEnded={() => {
            if (loop) {
              seek(cut(active));
              run();
            }
          }}
        />
        {(!ready || failed) && <Frame id={id} index={active} />}
        <button className="touchFilm" aria-label="播放或暂停演示" onClick={toggle} />
        {waiting && (
          <span className="filmLoading" role="status">
            <LoaderCircle size={17} aria-hidden="true" /> 正在加载
          </span>
        )}
        {point && (
          <div className="callout" aria-hidden="true">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <path
                d={
                  'M' +
                  focus.x +
                  ' ' +
                  focus.y +
                  ' L' +
                  (focus.x > 50 ? 37 : 63) +
                  ' 44 H' +
                  (focus.x > 50 ? 24 : 76)
                }
                stroke="white"
                strokeWidth=".5"
                fill="none"
              />
            </svg>
            <i style={{ left: focus.x + '%', top: focus.y + '%' }} />
            <b className={focus.x > 50 ? 'leftSide' : ''}>{focus.tag}</b>
          </div>
        )}
        <div className="filmTools">
          {angle && (
            <button aria-label="切换视角" onClick={swap}>
              <span>
                <Video size={15} />
                {alt ? angle : id === 'Dumbbell_Bench_Press' ? '侧面' : '主视角'}
              </span>
            </button>
          )}
          {!failed && (
            <button aria-label={zoom ? '还原画面' : '局部放大'} onClick={() => magnify(!zoom)}>
              <span>{zoom ? <ZoomOut size={16} /> : <ZoomIn size={16} />}</span>
            </button>
          )}
        </div>
        {failed ? (
          <div className="filmFailure">
            <button onClick={run}>视频未能播放，轻点重试</button>
          </div>
        ) : (
          <div className="filmBar">
            <button aria-label={playing ? '暂停' : '播放'} onClick={toggle}>
              {playing ? <Pause fill="currentColor" size={18} /> : <Play fill="currentColor" size={18} />}
            </button>
            <input
              type="range"
              min={0}
              max={length || 1}
              step={0.01}
              value={position}
              aria-label="播放进度"
              disabled={!ready}
              onPointerDown={() => {
                resume.current = playing;
                pause();
              }}
              onChange={(e) => {
                const t = Number(e.target.value);
                repeat(false);
                seek(t);
                if (!alt) select([0, 1, 2, 3].find((i) => t < cut(i + 1)) ?? 3);
              }}
              onPointerUp={() => {
                if (resume.current) run();
                resume.current = false;
              }}
            />
            <small>0:{String(Math.floor(position)).padStart(2, '0')}</small>
            <button
              aria-label="切换播放速度"
              onClick={() => {
                const s = speed === 1 ? 0.5 : speed === 0.5 ? 0.75 : 1;
                rate(s);
                if (ref.current) ref.current.playbackRate = s;
              }}
            >
              {speed}×
            </button>
            <button aria-label={wide ? '退出全屏' : '全屏'} onClick={full}>
              {wide ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
          </div>
        )}
      </div>
      {tabs}
      {showSteps && (
        <section className={'coachCard' + (quick ? ' quickSteps' : '')}>
          <div className="coachRow">
            <h2>{alt ? angle : '动作拆解'}</h2>
            {alt ? (
              <button className="coachLink" onClick={() => choose(active)}>
                返回分步教学
              </button>
            ) : (
              <button
                className="coachLink"
                disabled={failed}
                aria-pressed={loop}
                onClick={() => {
                  if (loop) {
                    repeat(false);
                    pause();
                    seek(focus.at);
                  } else choose(active, true);
                }}
              >
                <Repeat size={16} />
                {loop ? '退出循环' : '单步循环'}
              </button>
            )}
          </div>
          <div className="frameGrid">
            {steps.map((s, i) => (
              <button key={i} aria-pressed={!alt && active === i} onClick={() => choose(i)}>
                <Frame id={id} index={i} />
                {s.title}
              </button>
            ))}
          </div>
          <p className="stepInfo">
            {alt ? (
              '正在播放补充实拍，轻点上方任一步回到主视角。'
            ) : (
              <>
                <b>{focus.tag}。</b>
                {focus.cue}
              </>
            )}
          </p>
        </section>
      )}
    </>
  );
}
function Muscles({ exercise }: { exercise: CatalogExercise }) {
  const { muscles } = lessonFor(exercise.id);
  const [selected, set] = useState(muscles[0]);
  const [slug, , role] = muscleInfo[selected];
  return (
    <section className="coachCard">
      <h2>发力肌群</h2>
      <AnatomyPair selected={slug} />
      {muscles.map((k, i) => (
        <button key={k} className="muscleChoice" aria-pressed={selected === k} onClick={() => set(k)}>
          <small>{i ? '辅助' : '主力'}</small>
          <b>{muscleInfo[k][1]}</b>
          {selected === k ? <Check size={18} /> : <ChevronRight size={16} />}
        </button>
      ))}
      <p className="roleHint">{role}</p>
    </section>
  );
}
export function QuickCoach({ exercise, close }: { exercise: CatalogExercise; close: () => void }) {
  return (
    <Modal title={exercise.name} close={close} quick>
      <div className="coach">
        <Player exercise={exercise} quick />
        <button className="primary" onClick={close}>
          继续记录
        </button>
      </div>
    </Modal>
  );
}
export default function Coach({
  exercise,
  data,
  back,
  choose,
  pick,
  children,
  template,
  update,
}: {
  exercise: CatalogExercise;
  data: AppData;
  back: () => void;
  choose: () => void;
  pick: boolean;
  children: ReactNode;
  template: ReactNode;
  update: (d: AppData) => Promise<void>;
}) {
  const { id, name } = exercise,
    lesson = lessonFor(id);
  const [tab, set] = useState(0),
    [edit, toggle] = useState(false),
    [error, warn] = useState('');
  const history = historyFor(data, id),
    personal = personalFor(exercise, data.library);
  const fav = data.favoriteExercises?.includes(id) ?? false;
  async function star() {
    const current = data.favoriteExercises ?? [];
    try {
      await update({ ...data, favoriteExercises: fav ? current.filter((e) => e !== id) : [id, ...current] });
      warn('');
    } catch {
      warn('收藏未保存，请重试。');
    }
  }
  function log() {
    set(2);
    document.getElementById('coach-tabs')?.scrollIntoView({ block: 'start' });
  }
  return (
    <div className="coach">
      <header className="coachHeader">
        <button className="icon-button" aria-label="返回动作列表" onClick={back}>
          <ChevronLeft />
        </button>
        <h1>{name}</h1>
        <button
          className="icon-button"
          aria-label={fav ? '取消收藏' : '收藏动作'}
          aria-pressed={fav}
          onClick={star}
        >
          <Star size={21} fill={fav ? 'currentColor' : 'none'} />
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <Player
        exercise={exercise}
        showSteps={tab === 0}
        tabs={
          <div id="coach-tabs" className="segmented coachTabs">
            {['动作教学', '发力肌群', '我的记录'].map((s, i) => (
              <button key={s} aria-pressed={tab === i} onClick={() => set(i)}>
                {s}
              </button>
            ))}
          </div>
        }
      />
      {tab === 0 ? (
        <FormChecks items={lesson.issues} />
      ) : tab === 1 ? (
        <Muscles exercise={exercise} />
      ) : (
        <section className="coachCard">
          <h2>训练历史</h2>
          {!history.length && <p className="coachTip">完成并保存训练后，这里会显示每次的重量和组次。</p>}
          {history.map((h, j) => (
            <details key={h.id} open={!j} className="coachPast">
              <summary>
                {h.date} · Day {h.day}
              </summary>
              {h.entries.map((e, i) => (
                <div key={i}>
                  <b>{prescription(e, id === 'Plank')}</b>
                  {e.series?.map((s, k) => (
                    <p key={k}>
                      第 {k + 1} 组　{prescription({ ...e, ...s, sets: '' }, id === 'Plank')}
                    </p>
                  ))}
                  {e.note && <p className="coachTip">{e.note}</p>}
                </div>
              ))}
            </details>
          ))}
        </section>
      )}
      <section className="coachCard">
        <div className="coachRow">
          <h2>我的动作技巧</h2>
          <button className="coachLink" onClick={() => toggle(!edit)}>
            <Pencil size={16} />
            {edit ? '收起' : '编辑'}
          </button>
        </div>
        {edit ? (
          children
        ) : (
          <p className="coachNote">
            {personal?.personalNote || '记下座椅档位或发力提示，下次训练时提醒自己。'}
          </p>
        )}
      </section>
      {history.length > 0 && (
        <button className="lastTraining" onClick={log}>
          <small>上次训练</small>
          <b>{prescription(history[0].entries[0], id === 'Plank')}</b>
          <ChevronRight size={16} />
        </button>
      )}
      <button className="primary coachAction" onClick={choose}>
        <Plus />
        {pick ? '选择这个动作' : '加入本次训练'}
      </button>
      {template && (
        <details className="coachTemplate">
          <summary>加入我的模板</summary>
          {template}
        </details>
      )}
      <p className="coachCredits">
        实拍节选 ·{' '}
        <a href={lesson.source} target="_blank" rel="noreferrer">
          {lesson.author}
        </a>{' '}
        · {lesson.license}
        {lesson.altSource && (
          <>
            {' '}
            ·{' '}
            <a href={lesson.altSource} target="_blank" rel="noreferrer">
              补充视角
            </a>
          </>
        )}{' '}
        ·{' '}
        <a href="/Coaching-CREDITS.txt" target="_blank" rel="noreferrer">
          素材说明
        </a>
      </p>
    </div>
  );
}
