export type ChartTool = string;

export type DrawingPoint = {
  time: number;
  price: number;
  x: number;
  y: number;
};

export type DrawingLineStyle = "solid" | "dashed" | "dotted";

export type DrawingIntervalVisibility = "currentOnly" | "currentAndAbove" | "currentAndBelow" | "all";

export type LightweightDrawingStyle = {
  lineColor?: string;
  textColor?: string;
  lineWidth?: 1 | 2 | 3 | 4;
  lineStyle?: DrawingLineStyle;
  isLocked?: boolean;
  isAlertEnabled?: boolean;
  isVisible?: boolean;
  intervalVisibility?: DrawingIntervalVisibility;
};

export type LightweightDrawing = {
  id: string;
  type: ChartTool;
  points: DrawingPoint[];
  levels?: number[];
  label?: string;
  style?: LightweightDrawingStyle;
};

export type DrawingDraft = {
  type: ChartTool;
  points: DrawingPoint[];
};

export type DrawingViewport = {
  width: number;
  height: number;
};

export type DrawingMoveDelta = {
  timeDelta: number;
  priceDelta: number;
  xDelta: number;
  yDelta: number;
};

export type ParallelChannelGeometry = {
  baseStart: Pick<DrawingPoint, "x" | "y">;
  baseEnd: Pick<DrawingPoint, "x" | "y">;
  offsetStart: Pick<DrawingPoint, "x" | "y">;
  offsetEnd: Pick<DrawingPoint, "x" | "y">;
};

type ApplyDrawingClickParams = {
  tool: ChartTool;
  drawings: LightweightDrawing[];
  draft: DrawingDraft | null;
  point: DrawingPoint;
};

type ShouldReturnToDefaultToolParams = {
  tool: ChartTool;
  previousDrawingCount: number;
  result: {
    drawings: LightweightDrawing[];
    draft: DrawingDraft | null;
  };
};

export const defaultChartTool: ChartTool = "cursor";

export const createDrawingId = (prefix: LightweightDrawing["type"]) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const cursorTools = new Set(["cursor", "cursorDot", "cursorArrow", "cursorDemo", "eraser"]);

const noopTools = new Set([
  "cursor",
  "cursorDot",
  "cursorArrow",
  "cursorDemo",
  "compare",
  "lockDrawings",
  "hideDrawings",
  "hideIndicators",
  "hideAll",
  "weakMagnet",
  "strongMagnet",
  "zoom"
]);

export const isCursorTool = (tool: ChartTool) => cursorTools.has(tool);

const singlePointTools = new Set(["horizontal", "horizontalRay", "vertical", "crossLine", "alert", "anchoredVwap"]);

const labelByTool = new Map<ChartTool, string>([
  ["text", "텍스트"],
  ["note", "노트"],
  ["priceNote", "$"],
  ["pin", "핀"],
  ["table", "표"],
  ["callout", "말풍선"],
  ["comment", "코멘트"],
  ["priceLabel", "가격"],
  ["flagMark", "⚑"],
  ["image", "이미지"],
  ["post", "포스트"],
  ["idea", "아이디어"],
  ["emojiSmile", "😀"],
  ["emojiHeart", "♡"],
  ["emojiFlag", "⚑"],
  ["emojiRocket", "🚀"],
  ["emojiLight", "💡"],
  ["arrowMarker", "➚"],
  ["arrow", "➜"],
  ["upArrow", "⇧"],
  ["downArrow", "⇩"]
]);

const fibonacciLevelTools = new Set([
  "fibonacci",
  "fibonacciRetracement",
  "trendBasedFibExtension",
  "fibonacciTimeZone",
  "fibonacciSpeedResistanceFan",
  "trendBasedFibTime",
  "fibonacciSpeedResistanceArc"
]);

const requiredPointCountByTool = new Map<ChartTool, number>([
  ["xabcdPattern", 5],
  ["cypherPattern", 5],
  ["headAndShoulders", 5],
  ["abcdPattern", 4],
  ["threeDrivesPattern", 5],
  ["elliottImpulseWave", 5],
  ["elliottCorrectionWave", 3],
  ["elliottTriangleWave", 5],
  ["elliottDoubleCombo", 3],
  ["elliottTripleCombo", 5],
  ["trianglePattern", 3],
  ["triangle", 3],
  ["polyline", 3],
  ["path", 3],
  ["cyclicLines", 3],
  ["timeCycles", 3],
  ["sineLine", 3],
  ["pitchfork", 3],
  ["schiffPitchfork", 3],
  ["modifiedSchiffPitchfork", 3],
  ["insidePitchfork", 3],
  ["parallelChannel", 3],
  ["fibonacciChannel", 3],
  ["trendBasedFibExtension", 3],
  ["trendBasedFibTime", 3]
]);

const getRequiredPointCount = (tool: ChartTool) => requiredPointCountByTool.get(tool) ?? 2;

export const applyDrawingClick = ({
  tool,
  drawings,
  draft,
  point
}: ApplyDrawingClickParams): { drawings: LightweightDrawing[]; draft: DrawingDraft | null } => {
  if (tool === "deleteDrawings") {
    return { drawings: [], draft: null };
  }

  if (tool === "eraser") {
    return {
      drawings: eraseNearestDrawing(drawings, point),
      draft: null
    };
  }

  if (noopTools.has(tool)) {
    return { drawings, draft: null };
  }

  if (singlePointTools.has(tool)) {
    return {
      drawings: [
        ...drawings,
        {
          id: createDrawingId(tool),
          type: tool,
          points: [point]
        }
      ],
      draft: null
    };
  }

  const label = labelByTool.get(tool);

  if (label) {
    return {
      drawings: [
        ...drawings,
        {
          id: createDrawingId(tool),
          type: tool,
          points: [point],
          label
        }
      ],
      draft: null
    };
  }

  if (!draft || draft.type !== tool) {
    return {
      drawings,
      draft: {
        type: tool,
        points: [point]
      }
    };
  }

  const nextPoints = [...draft.points, point];
  const requiredPointCount = getRequiredPointCount(tool);

  if (nextPoints.length < requiredPointCount) {
    return {
      drawings,
      draft: {
        type: tool,
        points: nextPoints
      }
    };
  }

  return {
    drawings: [
      ...drawings,
      {
        id: createDrawingId(tool),
        type: tool,
        points: nextPoints,
        levels: fibonacciLevelTools.has(tool) ? [0, 0.382, 0.5, 0.618, 1] : undefined
      }
    ],
    draft: null
  };
};

export const shouldReturnToDefaultTool = ({
  tool,
  previousDrawingCount,
  result
}: ShouldReturnToDefaultToolParams) => {
  if ((tool === "eraser" || tool === "deleteDrawings") && result.drawings.length < previousDrawingCount) {
    return true;
  }

  return !isCursorTool(tool) && result.draft === null && result.drawings.length > previousDrawingCount;
};

export const findNearestDrawing = (
  drawings: LightweightDrawing[],
  point: DrawingPoint,
  threshold = 36
): LightweightDrawing | null => {
  const nearest = drawings
    .map((drawing) => ({
      drawing,
      distance: getDrawingDistance(drawing, point)
    }))
    .sort((left, right) => left.distance - right.distance)[0];

  if (!nearest || nearest.distance > threshold) {
    return null;
  }

  return nearest.drawing;
};

export const updateDrawingPoint = (
  drawings: LightweightDrawing[],
  drawingId: string,
  pointIndex: number,
  point: DrawingPoint
): LightweightDrawing[] =>
  drawings.map((drawing) => {
    if (drawing.id !== drawingId) {
      return drawing;
    }

    return {
      ...drawing,
      points: drawing.points.map((currentPoint, index) => (index === pointIndex ? point : currentPoint))
    };
  });

export const moveDrawing = (
  drawings: LightweightDrawing[],
  drawingId: string,
  delta: DrawingMoveDelta
): LightweightDrawing[] =>
  drawings.map((drawing) => {
    if (drawing.id !== drawingId) {
      return drawing;
    }

    return {
      ...drawing,
      points: drawing.points.map((point) => ({
        ...point,
        time: point.time + delta.timeDelta,
        price: point.price + delta.priceDelta,
        x: point.x + delta.xDelta,
        y: point.y + delta.yDelta
      }))
    };
  });

export const updateDrawingStyle = (
  drawings: LightweightDrawing[],
  drawingId: string,
  style: LightweightDrawingStyle
): LightweightDrawing[] =>
  drawings.map((drawing) => {
    if (drawing.id !== drawingId) {
      return drawing;
    }

    return {
      ...drawing,
      style: {
        ...drawing.style,
        ...style
      }
    };
  });

export const removeDrawingById = (drawings: LightweightDrawing[], drawingId: string): LightweightDrawing[] =>
  drawings.filter((drawing) => drawing.id !== drawingId);

export const cloneDrawing = (drawings: LightweightDrawing[], drawingId: string): LightweightDrawing[] => {
  const sourceDrawing = drawings.find((drawing) => drawing.id === drawingId);

  if (!sourceDrawing) {
    return drawings;
  }

  return [
    ...drawings,
    {
      ...sourceDrawing,
      id: createDrawingId(sourceDrawing.type),
      points: sourceDrawing.points.map((point) => ({ ...point }))
    }
  ];
};

export const createPreviewDrawing = (
  draft: DrawingDraft,
  previewPoint: DrawingPoint | null
): LightweightDrawing => {
  const points = previewPoint ? [...draft.points, previewPoint] : draft.points;

  return {
    id: "__draft__",
    type: draft.type,
    points,
    levels: fibonacciLevelTools.has(draft.type) && points.length >= 2 ? [0, 0.382, 0.5, 0.618, 1] : undefined
  };
};

export const getParallelChannelGeometry = (
  baseStart: Pick<DrawingPoint, "x" | "y">,
  baseEnd: Pick<DrawingPoint, "x" | "y">,
  throughPoint: Pick<DrawingPoint, "x" | "y">
): ParallelChannelGeometry => {
  const deltaX = baseEnd.x - baseStart.x;
  const deltaY = baseEnd.y - baseStart.y;

  if (deltaX === 0) {
    const offsetY = throughPoint.y - baseStart.y;

    return {
      baseStart,
      baseEnd,
      offsetStart: { x: baseStart.x, y: baseStart.y + offsetY },
      offsetEnd: { x: baseEnd.x, y: baseEnd.y + offsetY }
    };
  }

  const slope = deltaY / deltaX;
  const yOnBaseLineAtPointX = baseStart.y + slope * (throughPoint.x - baseStart.x);
  const offsetY = throughPoint.y - yOnBaseLineAtPointX;

  return {
    baseStart,
    baseEnd,
    offsetStart: { x: baseStart.x, y: baseStart.y + offsetY },
    offsetEnd: { x: baseEnd.x, y: baseEnd.y + offsetY }
  };
};

export const estimatePreviewTime = ({
  time,
  logical,
  candleTimes,
  intervalSeconds
}: {
  time: number | null;
  logical: number | null;
  candleTimes: number[];
  intervalSeconds: number;
}) => {
  if (time !== null) {
    return time;
  }

  if (logical === null || candleTimes.length === 0) {
    return null;
  }

  const firstTime = candleTimes[0] ?? 0;
  const lastTime = candleTimes.at(-1) ?? firstTime;
  const lastIndex = candleTimes.length - 1;

  if (logical <= 0) {
    return Math.round(firstTime + logical * intervalSeconds);
  }

  if (logical >= lastIndex) {
    return Math.round(lastTime + (logical - lastIndex) * intervalSeconds);
  }

  const lowerIndex = Math.floor(logical);
  const upperIndex = Math.ceil(logical);
  const lowerTime = candleTimes[lowerIndex] ?? firstTime;
  const upperTime = candleTimes[upperIndex] ?? lowerTime + intervalSeconds;

  return Math.round(lowerTime + (upperTime - lowerTime) * (logical - lowerIndex));
};

export const getRayEndpoint = (
  start: Pick<DrawingPoint, "x" | "y">,
  end: Pick<DrawingPoint, "x" | "y">,
  viewport: DrawingViewport
) => {
  const width = Math.max(0, viewport.width);
  const height = Math.max(0, viewport.height);

  if (end.x === start.x) {
    return {
      x: end.x,
      y: end.y >= start.y ? height : 0
    };
  }

  const edgeX = end.x >= start.x ? width : 0;
  const slope = (end.y - start.y) / (end.x - start.x);

  return {
    x: edgeX,
    y: start.y + slope * (edgeX - start.x)
  };
};

const eraseNearestDrawing = (drawings: LightweightDrawing[], point: DrawingPoint) => {
  const nearest = findNearestDrawing(drawings, point);

  if (!nearest) {
    return drawings;
  }

  return drawings.filter((drawing) => drawing.id !== nearest.id);
};

const getDrawingDistance = (drawing: LightweightDrawing, point: DrawingPoint) => {
  if (drawing.points.length === 0) {
    return Number.POSITIVE_INFINITY;
  }

  if (drawing.points.length === 1) {
    return getPointDistance(drawing.points[0], point);
  }

  return drawing.points.slice(1).reduce((nearestDistance, currentPoint, index) => {
    const previousPoint = drawing.points[index];

    if (!previousPoint) {
      return nearestDistance;
    }

    return Math.min(nearestDistance, getSegmentDistance(point, previousPoint, currentPoint));
  }, Number.POSITIVE_INFINITY);
};

const getPointDistance = (left: DrawingPoint, right: DrawingPoint) =>
  Math.hypot(left.x - right.x, left.y - right.y);

const getSegmentDistance = (point: DrawingPoint, start: DrawingPoint, end: DrawingPoint) => {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const segmentLengthSquared = deltaX * deltaX + deltaY * deltaY;

  if (segmentLengthSquared === 0) {
    return getPointDistance(point, start);
  }

  const ratio = Math.max(
    0,
    Math.min(1, ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) / segmentLengthSquared)
  );
  const projection = {
    ...point,
    x: start.x + ratio * deltaX,
    y: start.y + ratio * deltaY
  };

  return getPointDistance(point, projection);
};
