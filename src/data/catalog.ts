/* 목록 모음: 도감·아이콘 점검에 쓰는 전체 특성 이름 */
import { SN } from './balance';
import { BT, GROW, PEN, STT, limName } from './traits';
import { STATS } from './types';

let cache: string[] | null = null;
export function allTraits(): string[] {
  if (!cache) cache = [...new Set([...Object.keys(BT), ...Object.values(STT).flat(), ...STATS.map((k) => limName(SN[k])), '올라운더', ...GROW, ...PEN])];
  return cache;
}
