/* 게임 진행용 난수는 전부 여기서 나온다 (mulberry32).
   같은 시드 + 같은 입력이면 같은 결과가 나온다. */
let RS = (Date.now() ^ 0x9e3779b9) >>> 0;

export function rand(): number {
  RS = (RS + 0x6d2b79f5) >>> 0;
  let t = RS;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const getSeed = () => RS;
export const setSeed = (s: number) => {
  RS = s >>> 0;
};
/** 새 판을 시작할 때 쓰는 시드 (게임 흐름과 상관없는 값) */
export const freshSeed = () => (Math.floor(Math.random() * 4294967296) ^ Date.now()) >>> 0;

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const rnd = <T>(a: readonly T[]): T => a[Math.floor(rand() * a.length)];
export const pick = rnd;
export const gauss = (m: number, s: number) => {
  let u = 0, v = 0;
  while (!u) u = rand();
  while (!v) v = rand();
  return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
/** 소수점 성장은 확률로: 0.3이면 30% 확률로 +1 */
export const sround = (v: number) => {
  const f = Math.floor(v);
  return f + (rand() < v - f ? 1 : 0);
};
/** 가중치 뽑기 */
export function weighted<T>(items: readonly T[], w: readonly number[]): T {
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) {
    r -= w[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}
