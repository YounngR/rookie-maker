/* 확인 창: await ask('문구', '예', '아니요') */
import { useEffect, useRef } from 'react';
import { create } from 'zustand';

interface Q { msg: string; yes: string; no: string; res: (v: boolean) => void }
const useModal = create<{ q: Q | null }>(() => ({ q: null }));
export function ask(msg: string, yes = '확인', no = '취소'): Promise<boolean> {
  return new Promise((res) => useModal.setState({ q: { msg, yes, no, res } }));
}
export const modalOpen = () => !!useModal.getState().q;
export function Modal() {
  const q = useModal((s) => s.q);
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (q) yes.current?.focus();
  }, [q]);
  if (!q) return null;
  const done = (v: boolean) => {
    useModal.setState({ q: null });
    q.res(v);
  };
  return (
    <div className="modal" onKeyDown={(e) => e.key === 'Escape' && done(false)}>
      <div className="mbox" role="dialog" aria-modal="true" aria-labelledby="mTxt">
        <p id="mTxt">{q.msg}</p>
        <div className="srow">
          <button className="btn" onClick={() => done(false)}>{q.no}</button>
          <button className="go" ref={yes} onClick={() => done(true)}>{q.yes}</button>
        </div>
      </div>
    </div>
  );
}
