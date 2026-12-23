import { useLayoutEffect, useRef } from 'react';

export default function Modal({ children, close, title, quick=false, fillOnMobile = false }: {
  children: React.ReactNode;
  close: () => void;
  title: string;
  fillOnMobile?: boolean; quick?:boolean;
}) {
  const y=useRef(0);
  const ref = useRef<HTMLDialogElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previousFocus = document.activeElement;
    const scrollY = window.scrollY;
    const { style } = document.body;
    const previousStyle = { overflow: style.overflow, position: style.position, top: style.top, width: style.width };
    Object.assign(style, { overflow: 'hidden', position: 'fixed', top: `${-scrollY}px`, width: '100%' });

    dialog.showModal();
    contentRef.current?.scrollTo(0, 0);

    return () => {
      dialog.close();
      Object.assign(style, previousStyle);
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
      window.scrollTo(0, scrollY);
    };
  }, []);

  return <dialog
    ref={ref}
    className={fillOnMobile ? 'exercise-modal exercise-modal-fill' : 'exercise-modal'}
    aria-label={title}
    onCancel={event => { event.preventDefault(); close(); }}
  >
    <div className="modal-toolbar" onTouchStart={e=>y.current=e.touches[0].clientY} onTouchEnd={e=>{if(quick&&e.changedTouches[0].clientY-y.current>54)close()}}>
      <strong>{title}</strong>
      <button type="button" className="text-button" onClick={close} aria-label={quick?"关闭教学":"关闭动作选择"}>{quick?"关闭":"完成"}</button>
    </div>
    <div className="modal-content" ref={contentRef}>{children}</div>
  </dialog>;
}
