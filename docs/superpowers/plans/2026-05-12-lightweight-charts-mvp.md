# Lightweight Charts MVP 전환 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** TradingView Advanced Charts 승인 대기 없이 Lightweight Charts 기반으로 캔들 차트 MVP를 실행 가능하게 만든다.

**Architecture:** 기존 `Instrument`, `MarketDataRouter`, `/api/markets/ohlcv`, 멀티 차트 상태는 유지한다. 화면 렌더링만 `TradingViewChart` 의존에서 `LightweightChart` 컴포넌트로 바꾸고, 드로잉/AI/분석은 계속 `instrumentId + interval` 기준으로 동작하게 둔다.

**Tech Stack:** Next.js, React, TypeScript, lightweight-charts, Node test runner, ESLint.

---

### Task 1: 의존성 및 계획 정리

**Files:**
- Modify: `/Users/chjmd/Documents/New project/package.json`
- Modify: `/Users/chjmd/Documents/New project/package-lock.json`
- Modify: `/Users/chjmd/Documents/New project/PLANS.md`
- Modify: `/Users/chjmd/Documents/New project/README.md`

- [ ] **Step 1: `lightweight-charts` 설치**

Run: `npm install lightweight-charts`

Expected: `package.json`과 `package-lock.json`에 `lightweight-charts`가 추가된다.

- [ ] **Step 2: 문서에서 Advanced Charts 필수 표현 제거**

`README.md`와 `PLANS.md`의 MVP 기준을 Lightweight Charts로 바꾼다. TradingView Advanced Charts는 추후 선택 가능한 adapter 후보로만 남긴다.

- [ ] **Step 3: 문서 확인**

Run: `rg "Advanced Charts|charting_library|TradingView 라이브러리" README.md PLANS.md src/components`

Expected: 사용자에게 라이선스 파일 배치를 요구하는 MVP 문구가 남아 있지 않다.

### Task 2: OHLCV 조회 훅

**Files:**
- Create: `/Users/chjmd/Documents/New project/src/lib/lightweight/ohlcvClient.ts`
- Test: `/Users/chjmd/Documents/New project/src/lib/lightweight/ohlcvClient.test.ts`

- [ ] **Step 1: 실패 테스트 작성**

`buildOhlcvUrl`이 `instrumentId`, `interval`, `limit`을 `/api/markets/ohlcv` 쿼리로 직렬화하는지 테스트한다.

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/lightweight/ohlcvClient.test.ts`

Expected: 모듈 또는 함수가 없어 실패한다.

- [ ] **Step 3: 최소 구현**

`buildOhlcvUrl`, `fetchCandlesForChart`를 만든다. `fetchCandlesForChart`는 API 응답을 시간 오름차순으로 정렬한다.

- [ ] **Step 4: 통과 확인**

Run: `node --test src/lib/lightweight/ohlcvClient.test.ts`

Expected: PASS.

### Task 3: LightweightChart 컴포넌트

**Files:**
- Create: `/Users/chjmd/Documents/New project/src/components/LightweightChart.tsx`
- Modify: `/Users/chjmd/Documents/New project/src/components/ChartWorkspace.tsx`
- Modify: `/Users/chjmd/Documents/New project/src/app/globals.css`

- [ ] **Step 1: 컴포넌트 작성**

`LightweightChart`는 client component로 만들고, `createChart`, candlestick series, responsive resize, unmount cleanup을 구현한다.

- [ ] **Step 2: 워크스페이스 연결**

`ChartWorkspace`가 `TradingViewChart` 대신 `LightweightChart`를 렌더링하게 바꾼다.

- [ ] **Step 3: 로딩/오류/빈 데이터 UI 작성**

사용자 문구는 한국어로 작성한다. 예: `캔들 데이터를 불러오는 중입니다.`, `캔들 데이터를 불러오지 못했습니다.`

### Task 4: 검증

**Files:**
- No new files.

- [ ] **Step 1: 타입체크**

Run: `npm run typecheck`

Expected: 오류 없음.

- [ ] **Step 2: 테스트**

Run: `npm test`

Expected: 모든 테스트 통과.

- [ ] **Step 3: 린트**

Run: `npm run lint`

Expected: 오류 없음.

- [ ] **Step 4: 빌드**

Run: `npm run build`

Expected: 프로덕션 빌드 성공.
