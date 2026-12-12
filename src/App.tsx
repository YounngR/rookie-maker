/* 화면 틀: 머리말, 화면 전환, 툴팁, 확인 창, (개발 서버에서만) 개발자 패널 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { useAccount } from './store/accountStore';
import { useGame } from './store/gameStore';
import { onSaveFail, storageOK, testStorage } from './state/save';
import { Menu, Online } from './views/Menu';
import { Setup } from './views/Setup';
import { Training } from './views/Training';
import { Result } from './views/Result';
import { Gacha } from './views/Gacha';
import { Storage } from './views/Storage';
import { Codex } from './views/Codex';
import { Settings } from './views/Settings';
import { Tooltip } from './ui/Tooltip';
import { Modal, ask } from './ui/Modal';
import { SaveBadge } from './ui/SaveBadge';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { MotionConfig } from 'motion/react';
import { startSync } from './state/sync';

/* 배포 빌드에서는 __DEV_PANEL__이 false라서 이 import 자체가 빠진다 */
const DevPanel = __DEV_PANEL__ ? lazy(() => import('./dev/DevPanel')) : null;

testStorage();
startSync();

export function App() {
  const screen = useGame((x) => x.screen), go = useGame((x) => x.go), run = useGame((x) => x.run);
  const gold = useAccount((x) => x.gold);
  const [warn, setWarn] = useState(!storageOK());
  const [mk, setMk] = useState(0);
  useEffect(() => {
    onSaveFail(() => setWarn(true));
  }, []);
  useEffect(() => {
    document.body.classList.toggle('ingame', screen === 'game');
    window.scrollTo(0, 0);
  }, [screen]);
  const goMake = async () => {
    if (run) {
      if (!(await ask('진행 중인 선수가 사라져요. 새로 시작할까요?', '새로 시작'))) return;
      useGame.setState({ run: null });
    }
    setMk((v) => v + 1);
    go('make');
  };
  return (
    <MotionConfig reducedMotion="user">
      <div className="wrap">
        <header className="top">
          <h1 className="logo"><span>ROOKIE</span><span>MAKER</span></h1>
          <div className="hr">
            <span className="goldc">{gold.toLocaleString()} 골드</span>
            <SaveBadge />
            {screen !== 'game' && <button className="btn" onClick={() => go('set')}>설정</button>}
            {screen !== 'menu' && screen !== 'game' && <button className="btn" onClick={() => go('menu')}>메인 메뉴</button>}
          </div>
        </header>
        {warn && <div className="swarn">이 브라우저에서는 저장되지 않아요. 세이브 코드를 이용해 주세요.</div>}
        <ErrorBoundary resetKey={screen} onReset={() => go('menu')}>
          {screen === 'menu' && <Menu onMake={goMake} />}
          {screen === 'make' && <Setup key={mk} />}
          {screen === 'game' && <Training />}
          {screen === 'res' && <Result onNew={goMake} />}
          {screen === 'gacha' && <Gacha />}
          {screen === 'online' && <Online />}
          {screen === 'box' && <Storage />}
          {screen === 'dex' && <Codex />}
          {screen === 'set' && <Settings />}
        </ErrorBoundary>
      </div>
      <Tooltip />
      <Modal />
      {DevPanel && (
        <Suspense fallback={null}>
          <DevPanel />
        </Suspense>
      )}
    </MotionConfig>
  );
}
