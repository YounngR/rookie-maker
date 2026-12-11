/* 버튼: 흰 테두리 버튼(btn)과 주황 큰 버튼(go) */
import type { ButtonHTMLAttributes } from 'react';

type P = ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean; big?: boolean };
export function Button({ on, big, className = '', type = 'button', ...p }: P) {
  return <button type={type} className={`${big ? 'go' : 'btn'}${on ? ' on' : ''} ${className}`.trim()} {...p} />;
}
