import type { ChartDrawing } from "../types/drawings.ts";
import type { ChartInterval, Instrument } from "../types/market.ts";
import type {
  DrawingIntervalVisibility,
  DrawingLineStyle,
  LightweightDrawing,
  LightweightDrawingStyle
} from "./chartDrawings.ts";

type FetchLikeResponse = {
  ok: boolean;
  json: () => Promise<unknown>;
};

type FetchLike = (input: string, init?: RequestInit) => Promise<FetchLikeResponse>;

type LightweightDrawingToChartDrawingParams = {
  drawing: LightweightDrawing;
  instrument: Instrument;
  interval: ChartInterval | string;
};

type FetchDrawingsForChartParams = {
  instrumentId: string;
  interval: ChartInterval | string;
  fetcher?: FetchLike;
};

type SaveDrawingForChartParams = {
  drawing: ChartDrawing;
  fetcher?: FetchLike;
};

type DeleteDrawingForChartParams = {
  drawingId: string;
  fetcher?: FetchLike;
};

const oneSecondInMs = 1000;

const toStoredTime = (time: number) =>
  time > 10_000_000_000 ? time : time * oneSecondInMs;

const toChartTime = (time: number) =>
  time > 10_000_000_000 ? Math.floor(time / oneSecondInMs) : time;

const toChartDrawingType = (type: string): ChartDrawing["type"] => {
  if (type === "horizontal" || type === "horizontalRay" || type === "alert") {
    return "horizontalLine";
  }

  if (type === "rectangle" || type === "priceRange" || type === "datePriceRange") {
    return "priceZone";
  }

  if (type === "text" || type === "note" || type.endsWith("Note") || type.startsWith("emoji")) {
    return "text";
  }

  return "trendline";
};

const parseLevels = (value: unknown) => {
  if (typeof value !== "string") {
    return undefined;
  }

  try {
    const parsedValue = JSON.parse(value) as unknown;

    return Array.isArray(parsedValue) && parsedValue.every((level) => typeof level === "number")
      ? parsedValue
      : undefined;
  } catch {
    return undefined;
  }
};

const parseLineWidth = (value: unknown): LightweightDrawingStyle["lineWidth"] | undefined =>
  value === 1 || value === 2 || value === 3 || value === 4 ? value : undefined;

const parseLineStyle = (value: unknown): DrawingLineStyle | undefined =>
  value === "solid" || value === "dashed" || value === "dotted" ? value : undefined;

const parseIntervalVisibility = (value: unknown): DrawingIntervalVisibility | undefined =>
  value === "currentOnly" || value === "currentAndAbove" || value === "currentAndBelow" || value === "all"
    ? value
    : undefined;

const parseDrawingStyle = (properties: ChartDrawing["properties"]): LightweightDrawingStyle | undefined => {
  const style: LightweightDrawingStyle = {};

  if (typeof properties.lineColor === "string") {
    style.lineColor = properties.lineColor;
  }

  if (typeof properties.textColor === "string") {
    style.textColor = properties.textColor;
  }

  const lineWidth = parseLineWidth(properties.lineWidth);
  if (lineWidth) {
    style.lineWidth = lineWidth;
  }

  const lineStyle = parseLineStyle(properties.lineStyle);
  if (lineStyle) {
    style.lineStyle = lineStyle;
  }

  if (typeof properties.isLocked === "boolean") {
    style.isLocked = properties.isLocked;
  }

  if (typeof properties.isAlertEnabled === "boolean") {
    style.isAlertEnabled = properties.isAlertEnabled;
  }

  if (typeof properties.isVisible === "boolean") {
    style.isVisible = properties.isVisible;
  }

  const intervalVisibility = parseIntervalVisibility(properties.intervalVisibility);
  if (intervalVisibility) {
    style.intervalVisibility = intervalVisibility;
  }

  return Object.keys(style).length > 0 ? style : undefined;
};

export const lightweightDrawingToChartDrawing = ({
  drawing,
  instrument,
  interval
}: LightweightDrawingToChartDrawingParams): ChartDrawing => {
  const now = new Date().toISOString();

  return {
    id: drawing.id,
    instrumentId: instrument.id,
    exchange: instrument.exchange,
    marketType: instrument.marketType,
    symbol: instrument.symbol,
    interval,
    source: "user",
    type: toChartDrawingType(drawing.type),
    points: drawing.points.map((point) => ({
      time: toStoredTime(point.time),
      price: point.price
    })),
    properties: {
      lightweightType: drawing.type,
      levels: drawing.levels ? JSON.stringify(drawing.levels) : null,
      lineColor: drawing.style?.lineColor ?? null,
      textColor: drawing.style?.textColor ?? null,
      lineWidth: drawing.style?.lineWidth ?? null,
      lineStyle: drawing.style?.lineStyle ?? null,
      isLocked: drawing.style?.isLocked ?? null,
      isAlertEnabled: drawing.style?.isAlertEnabled ?? null,
      isVisible: drawing.style?.isVisible ?? null,
      intervalVisibility: drawing.style?.intervalVisibility ?? null
    },
    role: "analysis",
    label: drawing.label,
    userModified: true,
    createdAt: now,
    updatedAt: now
  };
};

export const chartDrawingToLightweightDrawing = (drawing: ChartDrawing): LightweightDrawing => {
  const lightweightType =
    typeof drawing.properties.lightweightType === "string"
      ? drawing.properties.lightweightType
      : drawing.type === "horizontalLine"
        ? "horizontal"
        : drawing.type === "priceZone"
          ? "rectangle"
          : drawing.type;
  const parsedLevels = parseLevels(drawing.properties.levels);
  const parsedStyle = parseDrawingStyle(drawing.properties);

  return {
    id: drawing.id,
    type: lightweightType,
    points: drawing.points.map((point) => ({
      time: toChartTime(point.time),
      price: point.price,
      x: 0,
      y: 0
    })),
    levels: parsedLevels,
    label: drawing.label,
    style: parsedStyle
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isChartDrawing = (value: unknown): value is ChartDrawing => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.instrumentId === "string" &&
    typeof value.exchange === "string" &&
    typeof value.marketType === "string" &&
    typeof value.symbol === "string" &&
    typeof value.interval === "string" &&
    typeof value.source === "string" &&
    typeof value.type === "string" &&
    Array.isArray(value.points) &&
    isRecord(value.properties)
  );
};

const readErrorMessage = async (response: FetchLikeResponse, fallback: string) => {
  const payload = await response.json().catch(() => null);

  if (isRecord(payload) && typeof payload.error === "string") {
    return payload.error;
  }

  return fallback;
};

export const fetchDrawingsForChart = async ({
  instrumentId,
  interval,
  fetcher = fetch
}: FetchDrawingsForChartParams): Promise<ChartDrawing[]> => {
  const params = new URLSearchParams({
    instrumentId,
    interval
  });
  const response = await fetcher(`/api/drawings?${params.toString()}`);

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, "저장된 작도를 불러오지 못했습니다."));
  }

  const payload = await response.json();

  if (!Array.isArray(payload) || !payload.every(isChartDrawing)) {
    throw new Error("저장된 작도 데이터 형식이 올바르지 않습니다.");
  }

  return payload;
};

export const saveDrawingForChart = async ({
  drawing,
  fetcher = fetch
}: SaveDrawingForChartParams): Promise<ChartDrawing> => {
  const response = await fetcher("/api/drawings", {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(drawing)
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, "작도를 저장하지 못했습니다."));
  }

  const payload = await response.json();

  if (!isChartDrawing(payload)) {
    throw new Error("저장된 작도 응답 형식이 올바르지 않습니다.");
  }

  return payload;
};

export const deleteDrawingForChart = async ({
  drawingId,
  fetcher = fetch
}: DeleteDrawingForChartParams): Promise<void> => {
  const params = new URLSearchParams({
    id: drawingId
  });
  const response = await fetcher(`/api/drawings?${params.toString()}`, {
    method: "DELETE"
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, "작도를 삭제하지 못했습니다."));
  }
};
