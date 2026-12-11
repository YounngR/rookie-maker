/* 공용 타입: data·engine·화면이 같은 모양을 쓴다 */
export const STATS = ['TPT', 'MID', 'INS', 'DRB', 'PAS', 'REB', 'DEF', 'ATH', 'IQ'] as const;
export type StatKey = (typeof STATS)[number];
export type Stats = Record<StatKey, number>;
export type PartialStats = Partial<Record<StatKey, number>>;

export const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
export type Pos = (typeof POSITIONS)[number];

export const GRADES = ['N', 'R', 'SR', 'SSR', 'UR'] as const;
export type Grade = (typeof GRADES)[number];

export const TRAININGS = ['three', 'mid', 'post', 'drive', 'defense', 'weight', 'film'] as const;
export type TrainKey = (typeof TRAININGS)[number];
export type CmdKey = TrainKey | 'rest' | 'out';

export const MANAGER_KEYS = ['ot', 'hs', 'br', 'je', 'da', 'so', 'mo', 'ca', 'ha', 'le'] as const;
export type MgKey = (typeof MANAGER_KEYS)[number];

export type BgKey = 'gym' | 'weight' | 'film' | 'dorm' | 'city' | 'arena' | 'court';
export type Pose = 'idle' | 'shoot' | 'jump' | 'dribble' | 'guard' | 'lift' | 'fall';

export interface Look {
  skin: string; hair: string; hs: string; j: string; t: string; sh?: string; h: number; w: number;
}
