# 루키 메이커

NBA 유망주를 8주 동안 키워 선수 카드로 만드는 도트 육성 웹게임.
플레이: https://younngr.github.io/rookie-maker/

## 개발

```bash
npm ci
npm run dev       # 개발 서버 (개발자 패널 포함, 저장 키 앞에 dev-)
npm test          # 엔진 테스트 (Vitest)
npm run build     # 배포 빌드 (개발자 패널 제외, 난독화)
npm run preview   # 배포 빌드 미리보기
npm run bot -- --n 2000 --deck UR,N,N --pos SF   # 화면 없이 자동 플레이로 밸런스 측정
```

배포는 자동으로 하지 않는다. Actions → "Deploy to GitHub Pages" → Run workflow를 누르면 테스트·빌드 후 Pages에 올린다.

## 구조

| 폴더 | 하는 일 |
|---|---|
| `src/data` | 밸런스 수치, 스킬·특성·매니저·이벤트·엔딩·대사. 숫자와 문장은 여기에만 둔다 |
| `src/engine` | 순수 TypeScript 게임 로직. React·DOM·localStorage를 모른다. 난수는 `rng.ts` 하나 |
| `src/render` | 캔버스 도트 그리기와 경기 하이라이트. requestAnimationFrame 하나로 돈다 |
| `src/store` | Zustand 상태 (계정 데이터, 진행 중인 판) |
| `src/state/save.ts` | 저장소 읽기·쓰기, 버전, 옛 데이터(알파 0.6) 옮기기, 세이브 코드 |
| `src/views`, `src/ui` | 화면과 공용 부품. 계산은 엔진에 맡긴다 |
| `src/dev` | 개발자 패널 (개발 서버에서만) |

엔진은 화면 대신 `IO`(대사·선택지·명령·컷인·경기 연출)를 주입받는다. React가 꽂으면 게임, 봇이 꽂으면 자동 플레이가 된다.
같은 시드와 같은 입력이면 같은 결과가 나와서, 턴 시작 상태와 그 턴의 입력만 저장해 이어하기를 한다.

스프라이트를 `public/assets/images`에 넣으면 코드 도트 대신 쓴다 (`player_s|m|l.json/png`, `npc_<매니저>.json/png`, `bg_<배경>.png`).

## 서버 저장 (Supabase)

- 환경 변수 `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (공개용 키만). 로컬은 `.env.local`(`.env.example` 참고), 배포는 GitHub Actions secrets.
- 값이 없으면 localStorage만으로 돈다.
- 처음 실행하면 익명 로그인. 저장은 localStorage에 먼저 하고 서버에는 2초 모아서 올린다. 시작할 때 `updated_at`이 최신인 쪽을 쓴다.
- 테이블과 RLS: `supabase/schema.sql`
- `supabase-keepalive` 워크플로가 3일마다 조회 1번을 보내 무료 플랜 일시 정지를 막는다.
- 지금은 골드·뽑기를 브라우저에서 계산한다(혼자 하는 모드). 온라인 대전 때 뽑기·보상·경기 계산을 Edge Function으로 옮긴다.
