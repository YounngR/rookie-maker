/* 화면 하나가 오류로 멈춰도 전체가 하얗게 사라지지 않게. 저장 데이터는 그대로 */
import { Component, type ReactNode } from 'react';

interface P { children: ReactNode; onReset: () => void; resetKey: string }
interface S { error: Error | null; key: string }
export class ErrorBoundary extends Component<P, S> {
  state: S = { error: null, key: this.props.resetKey };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  static getDerivedStateFromProps(p: P, s: S) {
    return p.resetKey !== s.key ? { error: null, key: p.resetKey } : null;
  }
  componentDidCatch(error: Error) {
    console.error('화면 오류', error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="board gwb" role="alert">
        <h2 className="pen">화면을 그리다 문제가 생겼어요</h2>
        <p>저장된 데이터는 그대로예요. 메인 메뉴로 돌아가서 다시 열어 주세요.</p>
        <p style={{ fontSize: 13, color: 'var(--ink2)' }}>오류: {this.state.error.message}</p>
        <div className="srow">
          <button className="go" onClick={() => { this.setState({ error: null }); this.props.onReset(); }}>메인 메뉴로</button>
        </div>
      </section>
    );
  }
}
