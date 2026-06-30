import type { CandlestickData, UTCTimestamp } from "lightweight-charts";

import type { Candle } from "../types/market.ts";

type FetchLikeResponse = {
  ok: boolean;
  json: () => Promise<unknown>;
};

type FetchLike = (input: string) => Promise<FetchLikeResponse>;

type BuildOhlcvUrlParams = {
  instrumentId: string;
  interval: string;
  limit?: number;
};

type FetchCandlesForChartParams = BuildOhlcvUrlParams & {
  fetcher?: FetchLike;
};

export const buildOhlcvUrl = ({ instrumentId, interval, limit = 500 }: BuildOhlcvUrlParams) => {
  const params = new URLSearchParams({
    instrumentId,
    interval,
    limit: String(limit)
  });

  return `/api/markets/ohlcv?${params.toString()}`;
};

const isCandle = (value: unknown): value is Candle => {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candle = value as Record<string, unknown>;
  return ["time", "open", "high", "low", "close", "volume"].every((key) => typeof candle[key] === "number");
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const readErrorMessage = async (response: FetchLikeResponse) => {
  const payload = await response.json().catch(() => null);

  if (isRecord(payload) && typeof payload.error === "string") {
    return payload.error;
  }

  return "캔들 데이터를 불러오지 못했습니다.";
};

export const fetchCandlesForChart = async ({
  fetcher = fetch,
  ...params
}: FetchCandlesForChartParams): Promise<Candle[]> => {
  const response = await fetcher(buildOhlcvUrl(params));

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  const payload = await response.json();

  if (!Array.isArray(payload) || !payload.every(isCandle)) {
    throw new Error("캔들 데이터 형식이 올바르지 않습니다.");
  }

  return [...payload].sort((a, b) => a.time - b.time);
};

export const getChartPollingIntervalMs = (interval: string) => {
  if (interval === "1") {
    return 5000;
  }

  if (interval === "1D" || interval === "1W") {
    return 60000;
  }

  return 15000;
};

export const toCandlestickData = (candles: Candle[]): CandlestickData[] =>
  candles.map((candle) => ({
    time: Math.floor(candle.time / 1000) as UTCTimestamp,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close
  }));
