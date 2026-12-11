/* 화면 구석 저장 상태: 저장됨 / 저장 중 / 오프라인 */
import { useSync } from '../state/sync';
import s from './SaveBadge.module.css';

const TEXT = { saved: '저장됨', saving: '저장 중', offline: '오프라인', local: '이 기기에 저장' };
export function SaveBadge() {
  const st = useSync((x) => x.status);
  return (
    <div className={`${s.b} ${s[st]}`} role="status" aria-live="polite" title={st === 'offline' ? '서버에 연결되지 않았어요. 이 기기에는 저장되고, 연결되면 다시 올려요.' : undefined}>
      <i aria-hidden="true" />
      {TEXT[st]}
    </div>
  );
}
