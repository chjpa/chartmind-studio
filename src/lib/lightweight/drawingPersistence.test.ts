import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Instrument } from "../types/market.ts";
import {
  chartDrawingToLightweightDrawing,
  deleteDrawingForChart,
  fetchDrawingsForChart,
  saveDrawingForChart,
  lightweightDrawingToChartDrawing
} from "./drawingPersistence.ts";
import type { LightweightDrawing } from "./chartDrawings.ts";

const instrument: Instrument = {
  id: "bybit:linear_perp:BTC/USDT:USDT",
  exchange: "bybit",
  marketType: "linear_perp",
  base: "BTC",
  quote: "USDT",
  settle: "USDT",
  symbol: "BTCUSDT",
  displaySymbol: "BTC/USDT 무기한",
  tradingViewTicker: "BYBIT:PERP:BTCUSDT",
  description: "Bybit BTC/USDT USDT 무기한 선물",
  priceScale: 100,
  minMove: 1,
  isActive: true
};

describe("drawingPersistence", () => {
  it("Lightweight 작도를 instrumentId와 interval 기준 ChartDrawing으로 변환한다", () => {
    const drawing: LightweightDrawing = {
      id: "trendline-1",
      type: "trendline",
      style: {
        lineColor: "#ffdf00",
        textColor: "#38bdf8",
        lineWidth: 3,
        lineStyle: "dotted",
        isLocked: true,
        isAlertEnabled: true,
        isVisible: true,
        intervalVisibility: "all"
      },
      points: [
        { time: 1_760_000_000, price: 80000, x: 10, y: 20 },
        { time: 1_760_003_600, price: 81000, x: 30, y: 40 }
      ]
    };

    const result = lightweightDrawingToChartDrawing({
      drawing,
      instrument,
      interval: "60"
    });

    assert.equal(result.id, "trendline-1");
    assert.equal(result.instrumentId, instrument.id);
    assert.equal(result.exchange, "bybit");
    assert.equal(result.marketType, "linear_perp");
    assert.equal(result.interval, "60");
    assert.equal(result.type, "trendline");
    assert.deepEqual(result.points, [
      { time: 1_760_000_000_000, price: 80000 },
      { time: 1_760_003_600_000, price: 81000 }
    ]);
    assert.equal(result.properties.lineColor, "#ffdf00");
    assert.equal(result.properties.textColor, "#38bdf8");
    assert.equal(result.properties.lineWidth, 3);
    assert.equal(result.properties.lineStyle, "dotted");
    assert.equal(result.properties.isLocked, true);
    assert.equal(result.properties.isAlertEnabled, true);
    assert.equal(result.properties.isVisible, true);
    assert.equal(result.properties.intervalVisibility, "all");
  });

  it("저장된 ChartDrawing을 화면 좌표 없이 다시 차트용 작도로 복원한다", () => {
    const result = chartDrawingToLightweightDrawing({
      id: "saved-horizontal",
      instrumentId: instrument.id,
      exchange: instrument.exchange,
      marketType: instrument.marketType,
      symbol: instrument.symbol,
      interval: "60",
      source: "user",
      type: "horizontalLine",
      points: [{ time: 1_760_000_000_000, price: 80000 }],
      properties: {
        lineColor: "#ffdf00",
        textColor: "#38bdf8",
        lineWidth: 3,
        lineStyle: "dotted",
        isLocked: true,
        isAlertEnabled: true,
        isVisible: false,
        intervalVisibility: "currentOnly"
      },
      role: "analysis",
      userModified: true,
      createdAt: "2026-05-12T00:00:00.000Z",
      updatedAt: "2026-05-12T00:00:00.000Z"
    });

    assert.equal(result.type, "horizontal");
    assert.deepEqual(result.points, [{ time: 1_760_000_000, price: 80000, x: 0, y: 0 }]);
    assert.deepEqual(result.style, {
      lineColor: "#ffdf00",
      textColor: "#38bdf8",
      lineWidth: 3,
      lineStyle: "dotted",
      isLocked: true,
      isAlertEnabled: true,
      isVisible: false,
      intervalVisibility: "currentOnly"
    });
  });

  it("instrumentId와 interval로 저장된 작도를 조회한다", async () => {
    const calls: string[] = [];
    const result = await fetchDrawingsForChart({
      instrumentId: instrument.id,
      interval: "60",
      fetcher: async (input) => {
        calls.push(String(input));

        return {
          ok: true,
          json: async () => []
        };
      }
    });

    assert.equal(
      calls[0],
      "/api/drawings?instrumentId=bybit%3Alinear_perp%3ABTC%2FUSDT%3AUSDT&interval=60"
    );
    assert.deepEqual(result, []);
  });

  it("작도를 공통 drawing API에 저장한다", async () => {
    const payloads: unknown[] = [];
    const drawing = lightweightDrawingToChartDrawing({
      drawing: {
        id: "trendline-1",
        type: "trendline",
        points: [
          { time: 1_760_000_000, price: 80000, x: 10, y: 20 },
          { time: 1_760_003_600, price: 81000, x: 30, y: 40 }
        ]
      },
      instrument,
      interval: "60"
    });

    await saveDrawingForChart({
      drawing,
      fetcher: async (input, init) => {
        payloads.push({ input, init });

        return {
          ok: true,
          json: async () => drawing
        };
      }
    });

    assert.equal((payloads[0] as { input: string }).input, "/api/drawings");
    assert.equal((payloads[0] as { init: { method: string } }).init.method, "POST");
  });

  it("작도를 id 기준으로 공통 drawing API에서 삭제한다", async () => {
    const calls: unknown[] = [];

    await deleteDrawingForChart({
      drawingId: "trendline-1",
      fetcher: async (input, init) => {
        calls.push({ input, init });

        return {
          ok: true,
          json: async () => ({ deleted: true })
        };
      }
    });

    assert.equal((calls[0] as { input: string }).input, "/api/drawings?id=trendline-1");
    assert.equal((calls[0] as { init: { method: string } }).init.method, "DELETE");
  });
});
