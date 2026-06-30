import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Candle } from "../types/market.ts";
import {
  calculateRsi,
  createVolumeBars,
  isChartIndicator,
  searchChartIndicators
} from "./indicators.ts";

const createCandles = (closes: number[]): Candle[] =>
  closes.map((close, index) => ({
    time: (index + 1) * 60_000,
    open: close - 1,
    high: close + 2,
    low: close - 2,
    close,
    volume: 100 + index
  }));

describe("indicators", () => {
  it("거래량 막대를 캔들 방향 색상과 함께 만든다", () => {
    const result = createVolumeBars([
      { time: 60_000, open: 10, high: 12, low: 9, close: 11, volume: 120 },
      { time: 120_000, open: 11, high: 12, low: 8, close: 10, volume: 80 }
    ]);

    assert.deepEqual(result, [
      { time: 60, value: 120, color: "rgba(38, 166, 154, 0.45)" },
      { time: 120, value: 80, color: "rgba(239, 83, 80, 0.45)" }
    ]);
  });

  it("RSI 값을 period 이후부터 계산한다", () => {
    const result = calculateRsi(createCandles([44, 45, 46, 45, 47, 48]), 3);

    assert.equal(result.length, 3);
    assert.deepEqual(
      result.map((point) => point.time),
      [240, 300, 360]
    );
    assert.ok(result.every((point) => point.value >= 0 && point.value <= 100));
  });

  it("지원하는 지표 id만 허용한다", () => {
    assert.equal(isChartIndicator("volume"), true);
    assert.equal(isChartIndicator("rsi"), true);
    assert.equal(isChartIndicator("macd"), false);
  });

  it("지표 검색 결과는 실제 추가 가능한 지표와 준비 중 지표를 구분한다", () => {
    const rsiResult = searchChartIndicators("rsi");
    const volumeResult = searchChartIndicators("거래량");
    const macdResult = searchChartIndicators("macd");

    assert.deepEqual(rsiResult.map((indicator) => indicator.id), ["rsi"]);
    assert.deepEqual(volumeResult.map((indicator) => indicator.id), ["volume"]);
    assert.equal(macdResult[0].label, "MACD");
    assert.equal(macdResult[0].isEnabled, false);
  });
});
