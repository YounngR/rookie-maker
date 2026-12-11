/* 매니저 10명: 이름·역할·전문 훈련·생김새 */
import type { Look, MgKey, TrainKey } from './types';

export interface MgDef { n: string; role: string; sp: TrainKey; look: Look }
const mk = (n: string, role: string, sp: TrainKey, look: Look): MgDef => ({ n, role, sp, look: { ...look, sh: look.j } });

export const MG: Record<MgKey, MgDef> = {
  ot: mk('오티스', '전통 빅맨', 'post', { skin: '#9a6440', hair: '#1d1a1a', hs: 'bald', j: '#8a4a1c', t: '#f6ecd6', h: 208, w: 118 }),
  hs: mk('한스', '스트레치 빅', 'mid', { skin: '#f5d2b0', hair: '#c9a25a', hs: 'part', j: '#d9a400', t: '#222428', h: 206, w: 98 }),
  br: mk('브루노', '궂은일 빅맨', 'defense', { skin: '#c98d5f', hair: '#3a2a1c', hs: 'band', j: '#5f6b23', t: '#f2c14a', h: 200, w: 128 }),
  je: mk('제이', '골밑 피니셔', 'drive', { skin: '#8a5a3a', hair: '#1d1a1a', hs: 'mohawk', j: '#2fa84f', t: '#ffffff', h: 196, w: 92 }),
  da: mk('대니', '공격형 가드', 'drive', { skin: '#e7b48a', hair: '#1d1a1a', hs: 'short', j: '#1F57D6', t: '#ffffff', h: 186, w: 82 }),
  so: mk('소피아', '정통 포인트가드', 'film', { skin: '#e7b48a', hair: '#8a2f1c', hs: 'bun', j: '#c25d12', t: '#ffffff', h: 176, w: 63 }),
  mo: mk('모리스', '슈터', 'three', { skin: '#6b4128', hair: '#cfcfcf', hs: 'buzz', j: '#2a2b31', t: '#f2c14a', h: 192, w: 104 }),
  ca: mk('카터', '수비 전문가', 'defense', { skin: '#c98d5f', hair: '#5a3a22', hs: 'short', j: '#D9352B', t: '#222428', h: 198, w: 96 }),
  ha: mk('하나', '운동능력 트레이너', 'weight', { skin: '#f5d2b0', hair: '#5a3a22', hs: 'long', j: '#18806f', t: '#ffffff', h: 166, w: 56 }),
  le: mk('레나', '전력분석관', 'film', { skin: '#f5d2b0', hair: '#1d1a1a', hs: 'long', j: '#7a3fc0', t: '#ffffff', h: 170, w: 58 }),
};
export const OPP: Look = { skin: '#c98d5f', hair: '#1d1a1a', hs: 'short', j: '#8a8f98', t: '#222428', sh: '#8a8f98', h: 200, w: 95 };
export const isMg = (k: string): k is MgKey => k in MG;
