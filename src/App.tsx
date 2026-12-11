// 리빌딩 전까지는 기존 게임(알파 0.6)을 그대로 띄운다.
// 같은 주소(origin)라서 기존 localStorage 저장 데이터도 그대로 이어진다.
// 0번 리빌딩이 끝나면 이 컴포넌트를 새 게임 화면으로 교체한다.
export default function App() {
  return (
    <iframe
      className="legacy-game"
      src={`${import.meta.env.BASE_URL}legacy/index.html`}
      title="루키 메이커"
    />
  )
}
