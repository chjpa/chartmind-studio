import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Candle } from "../types/market.ts";
import { buildOhlcvUrl, fetchCandlesForChart, getChartPollingIntervalMs, toCandlestickData } from "./ohlcvClient.ts";

describe("ohlcvClient", () => {
  it("instrumentId와 interval을 공통 OHLCV API URL로 직렬화한다", () => {
    const url = buildOhlcvUrl({
      instrumentId: "binance:spot:BTC/USDT",
      interval: "60",
      limit: 300
    });

    assert.equal(url, "/api/markets/ohlcv?instrumentId=binance%3Aspot%3ABTC%2FUSDT&interval=60&limit=300");
  });

  it("캔들 응답을 시간 오름차순으로 정렬한다", async () => {
    const candles: Candle[] = [
      { time: 2000, open: 2, high: 3, low: 1, close: 2.5, volume: 20 },
      { time: 1000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 }
    ];

    const result = await fetchCandlesForChart({
      instrumentId: "binance:spot:BTC/USDT",
      interval: "60",
      fetcher: async () => ({
        ok: true,
        json: async () => candles
      })
    });

    assert.deepEqual(
      result.map((candle) => candle.time),
      [1000, 2000]
    );
  });

  it("OHLCV API의 한국어 오류 메시지를 보존한다", async () => {
    await assert.rejects(
      fetchCandlesForChart({
        instrumentId: "okx:spot:BTC/USDT",
        interval: "2",
        fetcher: async () => ({
          ok: false,
          json: async () => ({ error: "지원하지 않는 캔들 interval입니다." })
        })
      }),
      /지원하지 않는 캔들 interval입니다\./
    );
  });

  it("캔들을 Lightweight Charts candlestick data로 변환한다", () => {
    const result = toCandlestickData([
      { time: 1000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 }
    ]);

    assert.deepEqual(result, [{ time: 1, open: 1, high: 2, low: 0.5, close: 1.5 }]);
  });

  it("차트 interval에 맞는 갱신 주기를 반환한다", () => {
    assert.equal(getChartPollingIntervalMs("1"), 5000);
    assert.equal(getChartPollingIntervalMs("5"), 15000);
    assert.equal(getChartPollingIntervalMs("60"), 15000);
    assert.equal(getChartPollingIntervalMs("1D"), 60000);
  });
});
