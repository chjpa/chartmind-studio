import type { HistogramData, LineData, UTCTimestamp } from "lightweight-charts";

import type { Candle } from "../types/market.ts";

export type ChartIndicator = "volume" | "rsi";

export type ChartIndicatorCatalogItem = {
  id: string;
  label: string;
  category: "indicator" | "strategy" | "profile" | "pattern";
  description: string;
  isEnabled: boolean;
};

export const chartIndicators: ChartIndicatorCatalogItem[] = [
  {
    id: "volume",
    label: "거래량",
    category: "indicator",
    description: "캔들별 거래량 막대를 하단 패널에 표시합니다.",
    isEnabled: true
  },
  {
    id: "rsi",
    label: "RSI",
    category: "indicator",
    description: "상대강도지수를 하단 패널에 표시합니다.",
    isEnabled: true
  },
  {
    id: "movingAverage",
    label: "이동평균",
    category: "indicator",
    description: "지원 예정 지표입니다.",
    isEnabled: false
  },
  {
    id: "macd",
    label: "MACD",
    category: "indicator",
    description: "지원 예정 지표입니다.",
    isEnabled: false
  },
  {
    id: "bollingerBands",
    label: "볼린저 밴드",
    category: "indicator",
    description: "지원 예정 지표입니다.",
    isEnabled: false
  },
  {
    id: "fixedRangeVolumeProfile",
    label: "고정 범위 볼륨 프로필",
    category: "profile",
    description: "지원 예정 프로파일입니다.",
    isEnabled: false
  },
  {
    id: "barPattern",
    label: "바 패턴",
    category: "pattern",
    description: "지원 예정 패턴입니다.",
    isEnabled: false
  }
];

export const isChartIndicator = (value: string): value is ChartIndicator =>
  value === "volume" || value === "rsi";

export const searchChartIndicators = (query: string, category?: ChartIndicatorCatalogItem["category"]) => {
  const normalizedQuery = query.trim().toLowerCase();

  return chartIndicators.filter((indicator) => {
    const matchesCategory = !category || indicator.category === category;
    const matchesQuery =
      normalizedQuery.length === 0 ||
      indicator.id.toLowerCase().includes(normalizedQuery) ||
      indicator.label.toLowerCase().includes(normalizedQuery);

    return matchesCategory && matchesQuery;
  });
};

export const createVolumeBars = (candles: Candle[]): HistogramData[] =>
  candles.map((candle) => ({
    time: Math.floor(candle.time / 1000) as UTCTimestamp,
    value: candle.volume,
    color: candle.close >= candle.open ? "rgba(38, 166, 154, 0.45)" : "rgba(239, 83, 80, 0.45)"
  }));

export const calculateRsi = (candles: Candle[], period = 14): LineData[] => {
  if (candles.length <= period) {
    return [];
  }

  let averageGain = 0;
  let averageLoss = 0;

  for (let index = 1; index <= period; index += 1) {
    const change = candles[index].close - candles[index - 1].close;
    averageGain += Math.max(change, 0);
    averageLoss += Math.max(-change, 0);
  }

  averageGain /= period;
  averageLoss /= period;

  const values: LineData[] = [];

  for (let index = period; index < candles.length; index += 1) {
    if (index > period) {
      const change = candles[index].close - candles[index - 1].close;
      averageGain = (averageGain * (period - 1) + Math.max(change, 0)) / period;
      averageLoss = (averageLoss * (period - 1) + Math.max(-change, 0)) / period;
    }

    const rsi = averageLoss === 0 ? 100 : 100 - 100 / (1 + averageGain / averageLoss);

    values.push({
      time: Math.floor(candles[index].time / 1000) as UTCTimestamp,
      value: Number(rsi.toFixed(2))
    });
  }

  return values;
};
