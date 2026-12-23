import { useState } from 'react';
import { CircleCheck, CircleX } from 'lucide-react';

// Each pair shows a particular joint relationship, viewed from the same angle.
const checks: Record<string, [string, string, string, string]> = {
  wrist: ['手腕', '手背顺直', '向后折腕', '让握把靠近掌根，手背顺着前臂，避免手腕向后折。'],
  stack: ['前臂', '腕肘对齐', '前臂内斜', '从正面看，手腕大致在肘的上方。调整握距，别让手腕过分向内挤。'],
  butt: ['臀部', '臀部贴垫', '臀部离垫', '让骨盆保持接触支撑面。如果臀部开始抬起，缩短幅度或减轻重量。'],
  level: ['平衡', '两边等高', '一高一低', '检查左右握距和动作速度。先用能控制两侧的重量。'],
  shrug: ['肩膀', '肩颈放松', '耸起肩膀', '脖子保持放松，别让肩先向耳朵靠近。'],
  bend: ['肘角', '手肘微屈', '屈肘过多', '手肘保留小幅弯曲，运动中尽量不改变肘角。'],
  sag: ['腰部', '身体成线', '塌腰', '收紧腹部和臀部，让髋部回到肩踝连线上。'],
  pike: ['髋部', '骨盆居中', '臀部过高', '让骨盆回到躯干延长线上。难以维持时结束本组。'],
  neck: ['头颈', '颈背顺直', '仰头看前', '头部跟着躯干移动，视线自然向下，不要抬下巴。'],
  flare: ['肘部', '斜后屈肘', '横向打开', '从上往下看，双肘自然指向斜后方，避免完全向两侧张开。'],
  spine: ['背部', '脊柱自然', '含胸弓背', '让胸廓和骨盆一起移动，保持背部自然曲线。弓背时先减轻重量。'],
  lean: ['躯干', '躯干稳定', '后仰借力', '保持躯干角度稳定。如果必须来回摆动才能完成，先减轻重量。'],
  behind: ['落点', '拉向身前', '颈后下拉', '横杆沿脸前方落向上胸，颈部自然放松。'],
  ribs: ['肋骨', '躯干稳定', '挺腰顶肋', '保持肋骨与骨盆上下对齐，别用腰部后仰把重量顶上去。'],
  elbow: ['上臂', '肘靠体侧', '肘部前移', '让上臂自然留在体侧。前臂绕肘活动，减少肩部摆动。'],
  knee: ['膝盖', '膝随脚尖', '膝内扣', '膝盖朝脚尖方向移动。检查左右脚是否都能稳定承重。'],
  heel: ['脚跟', '脚掌踩实', '脚跟悬起', '让脚跟和前脚掌都有支撑，必要时调整脚位或减小动作幅度。'],
  hinge: ['髋部', '向后折髋', '屈膝下蹲', '臀部向后送，小腿接近竖直，膝盖保持微屈。'],
  bar: ['杠铃', '杠靠近腿', '杠离腿远', '杠铃尽量沿大腿和小腿移动，避免向前漂。'],
  axis: ['转轴', '膝与轴对齐', '膝轴错位', '先调座椅或身体位置，膝关节尽量对准器械旋转轴。'],
  prone: ['骨盆', '骨盆贴垫', '撅臀借力', '髋部贴住垫面。若需要撅臀才能继续屈膝，先减少重量。'],
  ankle: ['足踝', '均匀受力', '向外侧倒', '大脚趾根部和小脚趾根部都保持受力，脚跟平稳向上。'],
  bounce: ['节奏', '顶点停稳', '快速反弹', '上提、停稳、慢放。别在最低点用弹跳借力。'],
  chin: ['颈部', '下巴留空', '过度低头', '下巴与胸口之间留出空间，不要用手拉头。'],
  situp: ['幅度', '肩胛离地', '整个坐起', '专注于肋骨靠近骨盆，肩胛离地即可，不需要把腰一起拉起来。'],
};
function Sketch({ kind, bad }: { kind: string; bad: boolean }) {
  const n = (a: number, b: number) => (bad ? b : a);
  const dot = (x: number, y: number) => (
    <circle cx={x} cy={y} r="4" fill="currentColor" stroke="var(--surface)" strokeWidth="1.6" />
  );
  const line = (d: string) => (
    <>
      <path d={d} stroke="var(--limb)" strokeWidth="15" />
      <path d={d} stroke="currentColor" strokeWidth="2.5" />
    </>
  );
  const head = (x: number, y: number) => <circle cx={x} cy={y} r="11" fill="var(--joint)" />;
  const weight = (x: number, y: number) => (
    <g transform={'translate(' + x + ' ' + y + ')'} stroke="var(--muted)">
      <path d="M-19 0H19" strokeWidth="6" />
      <path d="M-14 -8v16 M14 -8v16" strokeWidth="9" />
    </g>
  );
  const guide = (d: string) => <path stroke="var(--muted)" d={d} strokeDasharray="3 5" strokeWidth="1.5" />;
  const pad = <path stroke="var(--muted)" d="M12 79H145" strokeWidth="7" />;
  let body;
  switch (kind) {
    case 'wrist':
    case 'stack': {
      const wrist = kind === 'wrist',
        x = wrist ? n(80, 101) : n(100, 68),
        y = wrist ? n(19, 34) : 21;
      body = (
        <>
          {guide(wrist ? 'M80 8V88' : 'M100 7V90')}
          {line(wrist ? 'M80 90V49L' + x + ' ' + y : 'M40 71L100 72L' + x + ' ' + y)}
          {weight(x, y)}
          {dot(wrist ? 80 : 100, wrist ? 49 : 72)}
          {dot(x, y)}
        </>
      );
      break;
    }
    case 'level':
    case 'shrug':
    case 'flare': {
      const y = n(51, 34),
        z = kind === 'shrug' ? n(52, 36) : 52;
      body = (
        <>
          {head(80, 24)}
          {line('M80 42V83 M53 ' + z + 'L80 46L107 ' + z)}
          {kind === 'level' ? (
            <>
              {line('M53 52L29 64V' + n(23, 15) + ' M107 52L131 64V' + n(23, 36))}
              {weight(29, n(23, 15))}
              {weight(131, n(23, 36))}
              {guide('M4 23H156')}
            </>
          ) : kind === 'flare' ? (
            <>
              {line('M53 52L23 ' + n(79, 52) + ' M107 52L137 ' + n(79, 52))}
              {dot(23, n(79, 52))}
              {dot(137, n(79, 52))}
            </>
          ) : (
            <>
              {line('M53 ' + z + 'L44 83 M107 ' + z + 'L116 83')}
              {dot(53, y)}
              {dot(107, y)}
            </>
          )}
        </>
      );
      break;
    }
    case 'butt':
    case 'prone':
    case 'situp':
    case 'chin': {
      const y = kind === 'butt' || kind === 'prone' ? n(67, 40) : 67,
        up = kind === 'situp' ? n(48, 22) : kind === 'chin' ? 48 : 66,
        x = kind === 'situp' ? n(40, 71) : 38;
      body = (
        <>
          {pad}
          {line('M' + x + ' ' + up + 'L88 ' + y + (kind === 'prone' ? 'L126 67L139 27' : 'L118 32L143 68'))}
          {head(kind === 'chin' ? n(22, 46) : x - 16, kind === 'chin' ? n(43, 31) : up - 3)}
          {dot(88, y)}
          {kind === 'chin' && guide('M20 45L62 55')}
        </>
      );
      break;
    }
    case 'sag':
    case 'pike':
    case 'neck': {
      const y = kind === 'sag' ? n(48, 68) : kind === 'pike' ? n(48, 24) : 48;
      body = (
        <>
          {line('M34 81V38L86 ' + y + 'L140 60L145 80')}
          {head(17, kind === 'neck' ? n(34, 14) : 34)}
          {guide('M15 34L145 61')}
          {dot(86, y)}
        </>
      );
      break;
    }
    case 'elbow':
    case 'bend':
    case 'behind': {
      const x = kind === 'elbow' ? n(65, 95) : 65;
      body = (
        <>
          {head(64, 17)}
          {line('M65 36V87')}
          {kind === 'behind' ? (
            <>
              {guide('M76 9V81')}
              {line('M65 36L79 68L' + n(104, 36) + ' 42')}
              {weight(n(104, 36), 42)}
            </>
          ) : kind === 'bend' ? (
            <>
              {line('M65 36L99 44L133 ' + n(46, 14))}
              {dot(99, 44)}
            </>
          ) : (
            <>
              {line('M65 38L' + x + ' 69L' + (x + 31) + ' 41')}
              {dot(x, 69)}
              {guide('M65 28V90')}
            </>
          )}
        </>
      );
      break;
    }
    case 'knee':
    case 'ankle': {
      const x = n(51, 69),
        y = n(109, 91);
      body =
        kind === 'knee' ? (
          <>
            {line('M55 14L' + x + ' 45L44 77H31 M105 14L' + y + ' 45L116 77H129')}
            {dot(x, 45)}
            {dot(y, 45)}
            {guide('M55 14L44 82 M105 14L116 82')}
          </>
        ) : (
          <>
            {line('M80 14L' + n(80, 54) + ' 61L80 78')}
            {dot(n(80, 54), 61)}
            {guide('M80 10V86')}
            {pad}
          </>
        );
      break;
    }
    case 'heel':
    case 'bounce': {
      body = (
        <>
          {pad}
          {line('M63 17L62 ' + n(kind === 'bounce' ? 43 : 68, 43) + 'L104 68H123')}
          {dot(62, n(kind === 'bounce' ? 43 : 68, 43))}
          {kind === 'bounce' && (
            <path
              d={bad ? 'M93 16L104 42L115 16L126 42L137 16' : 'M93 42L104 16H130L141 42'}
              stroke="currentColor"
              strokeWidth="3"
            />
          )}
        </>
      );
      break;
    }
    case 'axis':
      body = (
        <>
          {line('M30 24V52H95L114 81')}
          <circle cx={n(95, 68)} cy="52" r="13" stroke="var(--muted)" strokeWidth="3" />
          {dot(95, 52)}
          {guide('M95 16V87')}
        </>
      );
      break;
    case 'hinge':
    case 'bar':
    case 'spine': {
      const y = kind === 'hinge' ? n(56, 73) : 56;
      body = (
        <>
          {line(
            'M64 87L' +
              (kind === 'hinge' ? n(69, 98) : 69) +
              ' 53L38 ' +
              y +
              (kind === 'spine' && bad ? 'Q51 8 93 27' : 'L93 27'),
          )}
          {head(113, 21)}
          {kind === 'bar' ? (
            <>
              {line('M91 28L' + n(76, 125) + ' 72')}
              {weight(n(76, 125), 72)}
              {guide('M75 12V91')}
            </>
          ) : (
            <>
              {guide('M35 58L101 22')}
              {dot(38, y)}
            </>
          )}
        </>
      );
      break;
    }
    default:
      body = (
        <>
          {guide('M80 8V89')}
          {line('M80 86L80 64L' + n(80, 54) + ' 34')}
          {head(n(80, 47), 16)}
          {dot(n(80, 54), 34)}
        </>
      );
  }
  return (
    <svg viewBox="0 0 160 96" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {body}
    </svg>
  );
}
export default function FormChecks({ items }: { items: string[] }) {
  const [kind, set] = useState(items[0]);
  const [_, good, bad, tip] = checks[kind];
  return (
    <section className="coachCard">
      <div className="coachRow">
        <h2>常见错误</h2>
        <div className="checkTabs">
          {items.map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => set(k)}>
              {checks[k][0]}
            </button>
          ))}
        </div>
      </div>
      <div className="coachPair">
        {[false, true].map((b) => (
          <div key={Number(b)}>
            <Sketch kind={kind} bad={b} />
            <b>
              {b ? <CircleX size={16} /> : <CircleCheck size={16} />}
              {b ? bad : good}
            </b>
          </div>
        ))}
      </div>
      <p className="coachTip">{tip}</p>
    </section>
  );
}
