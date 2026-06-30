import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ChartMind Studio 공개 소개",
  description: "ChartMind Studio의 공개 프로젝트 소개 페이지입니다."
};

export default function IntegrationOverviewPage() {
  return (
    <main className="integration-page">
      <section className="integration-hero">
        <p className="eyebrow">공개 프로젝트 소개</p>
        <h1>ChartMind Studio</h1>
        <p>
          ChartMind Studio는 다중 거래소 OHLCV 데이터, 사용자 도형, 결정론적 기술 분석,
          AI 보조 차트 리뷰를 결합하는 개인용 암호화폐 차트 분석 워크스페이스입니다.
        </p>
      </section>

      <section className="integration-section">
        <h2>차트 MVP 방향</h2>
        <p>
          현재 MVP는 승인 대기가 필요 없는 Lightweight Charts 기반으로 캔들 차트를 표시합니다.
          시장 데이터는 자체 공통 market API와 거래소별 provider에서 제공합니다.
        </p>
        <ul>
          <li>과거 및 실시간 OHLCV 캔들을 위한 공통 market API를 사용합니다.</li>
          <li>초기 암호화폐 시장은 현물과 무기한 선물 상품을 포함합니다.</li>
          <li>Binance, Bybit, OKX, Coinbase, Upbit 등은 provider registry 구조로 확장합니다.</li>
          <li>사용자 도형은 instrument와 interval 기준으로 저장해 거래소와 시장 유형이 섞이지 않게 합니다.</li>
          <li>AI 분석은 차트 이미지가 아니라 구조화된 OHLCV, 도형, 결정론적 분석 데이터를 사용합니다.</li>
        </ul>
      </section>

      <section className="integration-section">
        <h2>제외 범위</h2>
        <p>
          MVP에는 실제 주문 실행, 브로커 계정 연결, 자동매매를 포함하지 않습니다.
          현재 목표는 차트 상태와 AI 분석 흐름을 안전하게 검증하는 것입니다.
        </p>
      </section>
    </main>
  );
}
