"use client";

import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState
} from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  LineSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time
} from "lightweight-charts";

import {
  applyDrawingClick,
  cloneDrawing,
  createPreviewDrawing,
  estimatePreviewTime,
  getParallelChannelGeometry,
  findNearestDrawing,
  getRayEndpoint,
  isCursorTool,
  moveDrawing,
  removeDrawingById,
  shouldReturnToDefaultTool,
  updateDrawingStyle,
  updateDrawingPoint,
  type ChartTool,
  type DrawingIntervalVisibility,
  type DrawingDraft,
  type DrawingLineStyle,
  type DrawingPoint,
  type DrawingViewport,
  type LightweightDrawing
} from "@/lib/lightweight/chartDrawings";
import { formatTradingViewLikeSymbol } from "@/lib/tradingview/symbolMapper";
import {
  calculateRsi,
  createVolumeBars,
  type ChartIndicator
} from "@/lib/lightweight/indicators";
import type { IndicatorPaneMode } from "@/lib/lightweight/indicatorPane";
import { toIntervalSeconds } from "@/lib/market/timeframeMapper";
import { fetchCandlesForChart, toCandlestickData } from "@/lib/lightweight/ohlcvClient";
import {
  chartDrawingToLightweightDrawing,
  deleteDrawingForChart,
  fetchDrawingsForChart,
  lightweightDrawingToChartDrawing,
  saveDrawingForChart
} from "@/lib/lightweight/drawingPersistence";
import { streamingRouter } from "@/lib/market/streamingRouter";
import type { CandleSummary } from "@/lib/types/ai";
import type { ChartDrawing } from "@/lib/types/drawings";
import { defaultInstrument, type Candle, type ChartInterval, type Instrument } from "@/lib/types/market";

type LightweightChartProps = {
  instrument?: Instrument;
  interval?: ChartInterval;
  activeTool?: ChartTool;
  indicators?: ChartIndicator[];
  indicatorPaneMode?: IndicatorPaneMode;
  isLongPressValueTooltipEnabled?: boolean;
  onCurrentPriceChange?: (price: number | null) => void;
  onCandleSummaryChange?: (summary: CandleSummary) => void;
  onDrawingsChange?: (drawings: ChartDrawing[]) => void;
  onDrawingCreated?: (drawingId: string) => void;
  selectedDrawingId?: string | null;
  onDrawingSelected?: (drawingId: string | null) => void;
  onToolComplete?: () => void;
};

type HoverInfo = {
  x: number;
  y: number;
  price: number;
  timeText: string;
  candle?: Candle;
};

type ResolvedDrawingPoint = DrawingPoint & {
  resolvedX: number;
  resolvedY: number;
};

export function LightweightChart({
  instrument = defaultInstrument,
  interval = "60",
  activeTool = "cursor",
  indicators = [],
  indicatorPaneMode = "normal",
  isLongPressValueTooltipEnabled = true,
  onCurrentPriceChange,
  onCandleSummaryChange,
  onDrawingsChange,
  onDrawingCreated,
  selectedDrawingId = null,
  onDrawingSelected,
  onToolComplete
}: LightweightChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const rsiSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const onCurrentPriceChangeRef = useRef(onCurrentPriceChange);
  const onCandleSummaryChangeRef = useRef(onCandleSummaryChange);
  const onDrawingsChangeRef = useRef(onDrawingsChange);
  const onDrawingCreatedRef = useRef(onDrawingCreated);
  const onDrawingSelectedRef = useRef(onDrawingSelected);
  const onToolCompleteRef = useRef(onToolComplete);
  const activeToolRef = useRef(activeTool);
  const selectedDrawingIdRef = useRef<string | null>(selectedDrawingId);
  const candleByTimeRef = useRef(new Map<number, Candle>());
  const candlesRef = useRef<Candle[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [isValueTooltipVisible, setIsValueTooltipVisible] = useState(false);
  const [drawings, setDrawings] = useState<LightweightDrawing[]>([]);
  const [draft, setDraft] = useState<DrawingDraft | null>(null);
  const [draftPreviewPoint, setDraftPreviewPoint] = useState<DrawingPoint | null>(null);
  const [chartViewport, setChartViewport] = useState<DrawingViewport>({ width: 0, height: 0 });
  const [, forceDrawingRender] = useState(0);
  const drawingsRef = useRef<LightweightDrawing[]>([]);
  const draftRef = useRef<DrawingDraft | null>(null);
  const draggingPointRef = useRef<{ drawingId: string; pointIndex: number } | null>(null);
  const draggingDrawingRef = useRef<{ drawingId: string; previousPoint: DrawingPoint } | null>(null);
  const valueTooltipTimerRef = useRef<number | null>(null);
  const lastChartClickAtRef = useRef(0);
  const commitDrawingPointRef = useRef<(point: DrawingPoint) => void>(() => undefined);
  const indicatorSignature = indicators.join("|");

  useEffect(() => {
    onCurrentPriceChangeRef.current = onCurrentPriceChange;
  }, [onCurrentPriceChange]);

  useEffect(() => {
    onCandleSummaryChangeRef.current = onCandleSummaryChange;
  }, [onCandleSummaryChange]);

  useEffect(() => {
    onDrawingsChangeRef.current = onDrawingsChange;
  }, [onDrawingsChange]);

  useEffect(() => {
    onDrawingCreatedRef.current = onDrawingCreated;
  }, [onDrawingCreated]);

  useEffect(() => {
    onDrawingSelectedRef.current = onDrawingSelected;
  }, [onDrawingSelected]);

  useEffect(() => {
    onToolCompleteRef.current = onToolComplete;
  }, [onToolComplete]);

  useEffect(() => {
    selectedDrawingIdRef.current = selectedDrawingId;
  }, [selectedDrawingId]);

  useEffect(() => {
    if (activeToolRef.current !== activeTool) {
      draftRef.current = null;
      setDraft(null);
      setDraftPreviewPoint(null);
    }

    activeToolRef.current = activeTool;
  }, [activeTool]);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const chartIndicatorsForEffect = (indicatorSignature ? indicatorSignature.split("|") : []) as ChartIndicator[];
    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0c1219" },
        textColor: "#9aa8b8"
      },
      grid: {
        vertLines: { color: "rgba(148, 163, 184, 0.08)" },
        horzLines: { color: "rgba(148, 163, 184, 0.08)" }
      },
      rightPriceScale: {
        borderColor: "#263241"
      },
      timeScale: {
        borderColor: "#263241",
        timeVisible: true,
        secondsVisible: false
      },
      crosshair: createCrosshairOptions(activeToolRef.current)
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#26a69a",
      borderUpColor: "#26a69a",
      wickUpColor: "#26a69a",
      downColor: "#ef5350",
      borderDownColor: "#ef5350",
      wickDownColor: "#ef5350"
    });
    let nextPaneIndex = 1;

    if (chartIndicatorsForEffect.includes("volume")) {
      volumeSeriesRef.current = chart.addSeries(
        HistogramSeries,
        {
          priceFormat: { type: "volume" },
          priceScaleId: "right"
        },
        nextPaneIndex
      );
      nextPaneIndex += 1;
    }

    if (chartIndicatorsForEffect.includes("rsi")) {
      const rsiSeries = chart.addSeries(
        LineSeries,
        {
          color: "#8f63d9",
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: true,
          priceScaleId: "right"
        },
        nextPaneIndex
      );
      rsiSeries.createPriceLine({
        price: 70,
        color: "rgba(226, 232, 240, 0.62)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false
      });
      rsiSeries.createPriceLine({
        price: 30,
        color: "rgba(226, 232, 240, 0.62)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false
      });
      rsiSeriesRef.current = rsiSeries;
    }

    chartRef.current = chart;
    seriesRef.current = series;
    setChartViewport({
      width: container.clientWidth,
      height: container.clientHeight
    });

    const resizeObserver = new ResizeObserver(() => {
      setChartViewport({
        width: container.clientWidth,
        height: container.clientHeight
      });
      forceDrawingRender((tick) => tick + 1);
    });

    resizeObserver.observe(container);

    applyPaneStretchFactors(chart, chartIndicatorsForEffect.length, indicatorPaneMode);

    const handleCrosshairMove = (param: { point?: { x: number; y: number }; time?: Time }) => {
      if (!param.point) {
        setHoverInfo(null);
        setIsValueTooltipVisible(false);
        setDraftPreviewPoint(null);
        return;
      }

      const price = series.coordinateToPrice(param.point.y);

      if (price === null) {
        setHoverInfo(null);
        setIsValueTooltipVisible(false);
        setDraftPreviewPoint(null);
        return;
      }

      const rawTime = param.time ?? chart.timeScale().coordinateToTime(param.point.x);
      const logical = chart.timeScale().coordinateToLogical(param.point.x);
      const time = estimatePreviewTime({
        time: typeof rawTime === "number" ? rawTime : null,
        logical: typeof logical === "number" ? logical : null,
        candleTimes: candlesRef.current.map((candle) => Math.floor(candle.time / 1000)),
        intervalSeconds: toIntervalSeconds(interval)
      });
      const candle = typeof time === "number" ? candleByTimeRef.current.get(time) : undefined;

      setHoverInfo({
        x: param.point.x,
        y: param.point.y,
        price,
        timeText: formatChartTime(time as Time | null),
        candle
      });

      if (time !== null && draftRef.current && draftRef.current.type === activeToolRef.current) {
        setDraftPreviewPoint({
          x: param.point.x,
          y: param.point.y,
          time,
          price
        });
      } else {
        setDraftPreviewPoint(null);
      }
    };

    const handleVisibleRangeChange = () => {
      forceDrawingRender((tick) => tick + 1);
    };

    const handleClick = (param: { point?: { x: number; y: number }; time?: Time }) => {
      if (!param.point) {
        return;
      }

      const price = series.coordinateToPrice(param.point.y);
      const rawTime = param.time ?? chart.timeScale().coordinateToTime(param.point.x);
      const logical = chart.timeScale().coordinateToLogical(param.point.x);
      const time = estimatePreviewTime({
        time: typeof rawTime === "number" ? rawTime : null,
        logical: typeof logical === "number" ? logical : null,
        candleTimes: candlesRef.current.map((candle) => Math.floor(candle.time / 1000)),
        intervalSeconds: toIntervalSeconds(interval)
      });

      if (price === null || time === null) {
        return;
      }

      const point: DrawingPoint = {
        x: param.point.x,
        y: param.point.y,
        time,
        price
      };

      lastChartClickAtRef.current = window.performance.now();
      commitDrawingPointRef.current(point);
    };

    chart.subscribeCrosshairMove(handleCrosshairMove);
    chart.subscribeClick(handleClick);
    chart.timeScale().subscribeVisibleLogicalRangeChange(handleVisibleRangeChange);

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      chart.unsubscribeClick(handleClick);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleVisibleRangeChange);
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      volumeSeriesRef.current = null;
      rsiSeriesRef.current = null;
      clearValueTooltipTimer(valueTooltipTimerRef);
    };
  }, [indicatorPaneMode, indicatorSignature, instrument, interval]);

  useEffect(() => {
    chartRef.current?.applyOptions({
      crosshair: createCrosshairOptions(activeTool)
    });
  }, [activeTool]);

  useEffect(
    () => () => {
      clearValueTooltipTimer(valueTooltipTimerRef);
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    let didFitContent = false;
    let subscriptionId: string | null = null;

    const applyCandles = (candles: Candle[], options: { shouldFitContent?: boolean } = {}) => {
      const series = seriesRef.current;

      if (!series || candles.length === 0) {
        setStatus(candles.length === 0 ? "empty" : "error");
        onCurrentPriceChangeRef.current?.(null);
        onCandleSummaryChangeRef.current?.(null);
        return;
      }

      candlesRef.current = [...candles].sort((left, right) => left.time - right.time);
      candleByTimeRef.current = new Map(candlesRef.current.map((candle) => [Math.floor(candle.time / 1000), candle]));
      series.setData(toCandlestickData(candlesRef.current));
      volumeSeriesRef.current?.setData(createVolumeBars(candlesRef.current));
      rsiSeriesRef.current?.setData(calculateRsi(candlesRef.current));

      if (options.shouldFitContent) {
        chartRef.current?.timeScale().fitContent();
      }

      const currentPrice = candlesRef.current.at(-1)?.close ?? null;
      onCurrentPriceChangeRef.current?.(currentPrice);
      onCandleSummaryChangeRef.current?.(createCandleSummary(candlesRef.current));
      setStatus("ready");
      forceDrawingRender((tick) => tick + 1);
    };

    const applyStreamingCandle = (candle: Candle) => {
      if (cancelled) {
        return;
      }

      const previousCandles = candlesRef.current;
      const lastCandle = previousCandles.at(-1);
      const nextCandles =
        lastCandle && candle.time === lastCandle.time
          ? [...previousCandles.slice(0, -1), candle]
          : [...previousCandles.filter((item) => item.time < candle.time), candle].slice(-500);

      applyCandles(nextCandles);
    };

    const loadCandles = async () => {
      if (!didFitContent) {
        setStatus("loading");
      }
      setErrorMessage(null);

      try {
        const candles = await fetchCandlesForChart({
          instrumentId: instrument.id,
          interval,
          limit: 500
        });

        if (cancelled) {
          return;
        }

        applyCandles(candles, { shouldFitContent: !didFitContent });
        didFitContent = true;
      } catch (error) {
        if (!cancelled) {
          setStatus("error");
          onCurrentPriceChangeRef.current?.(null);
          onCandleSummaryChangeRef.current?.(null);
          setErrorMessage(error instanceof Error ? error.message : "캔들 데이터를 불러오지 못했습니다.");
        }
      }
    };

    const start = async () => {
      await loadCandles();

      if (cancelled) {
        return;
      }

      try {
        const handle = await streamingRouter.subscribeOHLCV({ instrument, interval }, applyStreamingCandle);
        if (cancelled) {
          await streamingRouter.unsubscribeOHLCV(handle.id);
          return;
        }
        subscriptionId = handle.id;
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "실시간 캔들 구독을 시작하지 못했습니다.");
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (subscriptionId) {
        void streamingRouter.unsubscribeOHLCV(subscriptionId);
      }
    };
  }, [instrument, interval]);

  useEffect(() => {
    let cancelled = false;

    const loadDrawings = async () => {
      try {
        const savedDrawings = await fetchDrawingsForChart({
          instrumentId: instrument.id,
          interval
        });

        if (cancelled) {
          return;
        }

        const loadedDrawings = savedDrawings.map(chartDrawingToLightweightDrawing);
        drawingsRef.current = loadedDrawings;
        setDrawings(loadedDrawings);
        onDrawingsChangeRef.current?.(savedDrawings);
        forceDrawingRender((tick) => tick + 1);
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "저장된 작도를 불러오지 못했습니다.");
        }
      }
    };

    draftRef.current = null;
    drawingsRef.current = [];
    void loadDrawings();

    return () => {
      cancelled = true;
    };
  }, [instrument.id, interval]);

  const visibleDraft = draft?.type === activeTool ? draft : null;
  const visibleDraftDrawing = visibleDraft ? createPreviewDrawing(visibleDraft, draftPreviewPoint) : null;
  const activeCandle = hoverInfo?.candle;
  const chartSymbol = formatTradingViewLikeSymbol(instrument);
  const selectedDrawing = drawings.find((drawing) => drawing.id === selectedDrawingId) ?? null;
  const isCursorValueTooltipTool = cursorValueTooltipTools.has(activeTool);
  const shouldShowValueTooltip = Boolean(
    hoverInfo && isLongPressValueTooltipEnabled && isValueTooltipVisible && isCursorValueTooltipTool
  );
  const cursorMarker = getCursorMarker(activeTool);
  const resolveDrawingPoint = (point: DrawingPoint): ResolvedDrawingPoint => {
    const timeCoordinate = chartRef.current?.timeScale().timeToCoordinate(point.time as Time);
    const priceCoordinate = seriesRef.current?.priceToCoordinate(point.price);

    return {
      ...point,
      resolvedX: timeCoordinate ?? point.x,
      resolvedY: priceCoordinate ?? point.y
    };
  };

  const createPointFromPointer = (
    event: Pick<ReactPointerEvent<HTMLElement | SVGElement> | ReactMouseEvent<HTMLDivElement>, "clientX" | "clientY">
  ): DrawingPoint | null => {
    const container = containerRef.current;
    const chart = chartRef.current;
    const series = seriesRef.current;

    if (!container || !chart || !series) {
      return null;
    }

    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const price = series.coordinateToPrice(y);
    const rawTime = chart.timeScale().coordinateToTime(x);
    const logical = chart.timeScale().coordinateToLogical(x);
    const time = estimatePreviewTime({
      time: typeof rawTime === "number" ? rawTime : null,
      logical: typeof logical === "number" ? logical : null,
      candleTimes: candlesRef.current.map((candle) => Math.floor(candle.time / 1000)),
      intervalSeconds: toIntervalSeconds(interval)
    });

    if (price === null || time === null) {
      return null;
    }

    return { x, y, time, price };
  };

  const publishDrawings = (nextDrawings: LightweightDrawing[]) => {
    onDrawingsChangeRef.current?.(
      nextDrawings.map((drawing) => lightweightDrawingToChartDrawing({ drawing, instrument, interval }))
    );
  };

  const persistDrawing = (drawing: LightweightDrawing) => {
    const chartDrawing = lightweightDrawingToChartDrawing({
      drawing,
      instrument,
      interval
    });

    void saveDrawingForChart({ drawing: chartDrawing }).catch((error) => {
      setErrorMessage(error instanceof Error ? error.message : "수정한 작도를 저장하지 못했습니다.");
    });
  };

  const commitDrawingPoint = (point: DrawingPoint) => {
    const currentDrawings = drawingsRef.current;
    const tool = activeToolRef.current;

    if (isCursorTool(tool) && tool !== "eraser") {
      const selectedDrawing = findNearestDrawing(currentDrawings, point);
      const nextDrawingId = selectedDrawing?.id ?? null;

      selectedDrawingIdRef.current = nextDrawingId;
      onDrawingSelectedRef.current?.(nextDrawingId);
      return;
    }

    const result = applyDrawingClick({
      tool,
      drawings: currentDrawings,
      draft: draftRef.current,
      point
    });
    const completedDrawing = result.drawings.length > currentDrawings.length ? result.drawings.at(-1) : null;
    const removedDrawingIds = currentDrawings
      .filter((drawing) => !result.drawings.some((nextDrawing) => nextDrawing.id === drawing.id))
      .map((drawing) => drawing.id);
    const shouldCompleteTool = shouldReturnToDefaultTool({
      tool,
      previousDrawingCount: currentDrawings.length,
      result
    });

    draftRef.current = result.draft;
    drawingsRef.current = result.drawings;
    setDraft(result.draft);
    setDraftPreviewPoint(null);
    setDrawings(result.drawings);
    publishDrawings(result.drawings);

    for (const drawingId of removedDrawingIds) {
      void deleteDrawingForChart({ drawingId }).catch((error) => {
        setErrorMessage(error instanceof Error ? error.message : "작도를 삭제하지 못했습니다.");
      });
    }

    if (completedDrawing) {
      onDrawingCreatedRef.current?.(completedDrawing.id);
      const chartDrawing = lightweightDrawingToChartDrawing({
        drawing: completedDrawing,
        instrument,
        interval
      });

      void saveDrawingForChart({ drawing: chartDrawing })
        .then((savedDrawing) => {
          onDrawingsChangeRef.current?.([
            ...result.drawings.slice(0, -1).map((drawing) =>
              lightweightDrawingToChartDrawing({ drawing, instrument, interval })
            ),
            savedDrawing
          ]);
        })
        .catch((error) => {
          setErrorMessage(error instanceof Error ? error.message : "작도를 저장하지 못했습니다.");
        });
    }

    if (shouldCompleteTool) {
      onToolCompleteRef.current?.();
    }
  };

  useEffect(() => {
    commitDrawingPointRef.current = commitDrawingPoint;
  });

  const publishAndPersistDrawings = (nextDrawings: LightweightDrawing[], changedDrawing?: LightweightDrawing) => {
    drawingsRef.current = nextDrawings;
    setDrawings(nextDrawings);
    publishDrawings(nextDrawings);
    forceDrawingRender((tick) => tick + 1);

    if (changedDrawing) {
      persistDrawing(changedDrawing);
    }
  };

  const updateSelectedDrawingStyle = (style: Parameters<typeof updateDrawingStyle>[2]) => {
    const drawingId = selectedDrawingIdRef.current;

    if (!drawingId) {
      return;
    }

    const nextDrawings = updateDrawingStyle(drawingsRef.current, drawingId, style);
    const changedDrawing = nextDrawings.find((drawing) => drawing.id === drawingId);
    publishAndPersistDrawings(nextDrawings, changedDrawing);
  };

  const deleteSelectedDrawing = () => {
    const drawingId = selectedDrawingIdRef.current;

    if (!drawingId) {
      return;
    }

    const nextDrawings = removeDrawingById(drawingsRef.current, drawingId);
    drawingsRef.current = nextDrawings;
    setDrawings(nextDrawings);
    publishDrawings(nextDrawings);
    selectedDrawingIdRef.current = null;
    onDrawingSelectedRef.current?.(null);
    void deleteDrawingForChart({ drawingId }).catch((error) => {
      setErrorMessage(error instanceof Error ? error.message : "작도를 삭제하지 못했습니다.");
    });
  };

  const cloneSelectedDrawing = () => {
    const drawingId = selectedDrawingIdRef.current;

    if (!drawingId) {
      return;
    }

    const nextDrawings = cloneDrawing(drawingsRef.current, drawingId);
    const clonedDrawing = nextDrawings.at(-1);
    publishAndPersistDrawings(nextDrawings, clonedDrawing);

    if (clonedDrawing) {
      selectedDrawingIdRef.current = clonedDrawing.id;
      onDrawingSelectedRef.current?.(clonedDrawing.id);
    }
  };

  const copySelectedDrawing = () => {
    if (!selectedDrawing) {
      return;
    }

    void window.navigator.clipboard?.writeText(JSON.stringify(selectedDrawing, null, 2)).catch(() => {
      setErrorMessage("작도 정보를 클립보드에 복사하지 못했습니다.");
    });
  };

  const handleDrawingHandlePointerDown = (
    event: ReactPointerEvent<SVGCircleElement>,
    drawingId: string,
    pointIndex: number
  ) => {
    event.stopPropagation();
    clearValueTooltipTimer(valueTooltipTimerRef);
    setIsValueTooltipVisible(false);
    selectedDrawingIdRef.current = drawingId;
    draggingPointRef.current = { drawingId, pointIndex };
    onDrawingSelectedRef.current?.(drawingId);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleSelectedDrawingPointerDown = (
    event: ReactPointerEvent<SVGGElement>,
    drawing: LightweightDrawing
  ) => {
    if (drawing.style?.isLocked) {
      return;
    }

    const point = createPointFromPointer(event);

    if (!point) {
      return;
    }

    event.stopPropagation();
    clearValueTooltipTimer(valueTooltipTimerRef);
    setIsValueTooltipVisible(false);
    selectedDrawingIdRef.current = drawing.id;
    draggingDrawingRef.current = { drawingId: drawing.id, previousPoint: point };
    onDrawingSelectedRef.current?.(drawing.id);
  };

  const handleDrawingDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const draggingPoint = draggingPointRef.current;

    if (!draggingPoint) {
      return;
    }

    const point = createPointFromPointer(event);

    if (!point) {
      return;
    }

    const nextDrawings = updateDrawingPoint(
      drawingsRef.current,
      draggingPoint.drawingId,
      draggingPoint.pointIndex,
      point
    );

    drawingsRef.current = nextDrawings;
    setDrawings(nextDrawings);
    publishDrawings(nextDrawings);
    forceDrawingRender((tick) => tick + 1);
  };

  const handleDrawingBodyDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const draggingDrawing = draggingDrawingRef.current;

    if (!draggingDrawing) {
      return;
    }

    const point = createPointFromPointer(event);

    if (!point) {
      return;
    }

    const nextDrawings = moveDrawing(drawingsRef.current, draggingDrawing.drawingId, {
      timeDelta: point.time - draggingDrawing.previousPoint.time,
      priceDelta: point.price - draggingDrawing.previousPoint.price,
      xDelta: point.x - draggingDrawing.previousPoint.x,
      yDelta: point.y - draggingDrawing.previousPoint.y
    });

    draggingDrawingRef.current = {
      drawingId: draggingDrawing.drawingId,
      previousPoint: point
    };
    drawingsRef.current = nextDrawings;
    setDrawings(nextDrawings);
    publishDrawings(nextDrawings);
    forceDrawingRender((tick) => tick + 1);
  };

  const updateDraftPreviewFromPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const currentDraft = draftRef.current;

    if (!currentDraft || currentDraft.type !== activeToolRef.current) {
      setDraftPreviewPoint(null);
      return;
    }

    const point = createPointFromPointer(event);

    if (!point) {
      setDraftPreviewPoint(null);
      return;
    }

    setDraftPreviewPoint(point);
  };

  const handleChartPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    handleDrawingDragMove(event);
    handleDrawingBodyDragMove(event);

    if (!draggingPointRef.current && !draggingDrawingRef.current) {
      updateDraftPreviewFromPointer(event);
    }
  };

  const finishDrawingDrag = () => {
    const draggingPoint = draggingPointRef.current;
    const draggingDrawing = draggingDrawingRef.current;

    if (!draggingPoint && !draggingDrawing) {
      return;
    }

    const updatedDrawing = drawingsRef.current.find(
      (drawing) => drawing.id === (draggingPoint?.drawingId ?? draggingDrawing?.drawingId)
    );
    draggingPointRef.current = null;
    draggingDrawingRef.current = null;

    if (updatedDrawing) {
      persistDrawing(updatedDrawing);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isLongPressValueTooltipEnabled || !isCursorValueTooltipTool || event.button !== 0) {
      return;
    }

    clearValueTooltipTimer(valueTooltipTimerRef);
    valueTooltipTimerRef.current = window.setTimeout(() => {
      setIsValueTooltipVisible(true);
    }, 420);
  };

  const hideValueTooltip = () => {
    clearValueTooltipTimer(valueTooltipTimerRef);
    setIsValueTooltipVisible(false);
  };

  const handleShellClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (window.performance.now() - lastChartClickAtRef.current < 80) {
      return;
    }

    if (!draftRef.current || isCursorTool(activeToolRef.current)) {
      return;
    }

    const point = createPointFromPointer(event);

    if (!point) {
      return;
    }

    commitDrawingPointRef.current(point);
  };

  return (
    <div
      className={`lightweight-chart-shell ${getCursorShellClass(activeTool)}`}
      onPointerDown={handlePointerDown}
      onPointerMoveCapture={handleChartPointerMove}
      onClick={handleShellClick}
      onPointerUp={() => {
        finishDrawingDrag();
        hideValueTooltip();
      }}
      onPointerLeave={() => {
        setDraftPreviewPoint(null);
        hideValueTooltip();
      }}
      onPointerCancel={() => {
        finishDrawingDrag();
        hideValueTooltip();
      }}
    >
      <div ref={containerRef} className="lightweight-chart" aria-label={`${chartSymbol} 캔들 차트`} />
      {activeCandle ? (
        <div className="chart-ohlc-strip" aria-label="커서 위치 캔들 정보">
          <strong>{chartSymbol}</strong>
          <span>{hoverInfo?.timeText}</span>
          <span>시 {formatPrice(activeCandle.open)}</span>
          <span>고 {formatPrice(activeCandle.high)}</span>
          <span>저 {formatPrice(activeCandle.low)}</span>
          <span>종 {formatPrice(activeCandle.close)}</span>
          <span className={activeCandle.close >= activeCandle.open ? "positive" : "negative"}>
            {formatCandleChange(activeCandle)}
          </span>
        </div>
      ) : null}
      <svg className="chart-drawing-layer" aria-hidden="true">
        {drawings.filter((drawing) => drawing.style?.isVisible !== false).map((drawing) => (
          <g
            key={drawing.id}
            className={drawing.id === selectedDrawingId ? "selected-drawing" : undefined}
            style={createDrawingStyleVariables(drawing)}
            onPointerDown={
              drawing.id === selectedDrawingId
                ? (event) => handleSelectedDrawingPointerDown(event, drawing)
                : undefined
            }
          >
            {drawing.id === selectedDrawingId && !drawing.style?.isLocked ? (
              <DrawingMoveHitArea drawing={drawing} resolvePoint={resolveDrawingPoint} viewport={chartViewport} />
            ) : null}
            <DrawingShape drawing={drawing} resolvePoint={resolveDrawingPoint} viewport={chartViewport} />
            {drawing.id === selectedDrawingId && !drawing.style?.isLocked ? (
              <DrawingSelectionHandles
                drawing={drawing}
                resolvePoint={resolveDrawingPoint}
                onHandlePointerDown={handleDrawingHandlePointerDown}
              />
            ) : null}
          </g>
        ))}
        {visibleDraftDrawing ? (
          <DraftShape drawing={visibleDraftDrawing} resolvePoint={resolveDrawingPoint} viewport={chartViewport} />
        ) : null}
      </svg>
      {selectedDrawing ? (
        <SelectedDrawingToolbar
          drawing={selectedDrawing}
          position={createSelectedDrawingToolbarPosition(selectedDrawing, chartViewport)}
          onStyleChange={updateSelectedDrawingStyle}
          onClone={cloneSelectedDrawing}
          onCopy={copySelectedDrawing}
          onDelete={deleteSelectedDrawing}
        />
      ) : null}
      {hoverInfo && !shouldShowValueTooltip ? (
        <div
          className="chart-hover-tooltip"
          style={{
            left: hoverInfo.x + 12,
            top: Math.max(hoverInfo.y - 52, 8)
          }}
        >
          <strong>{formatPrice(hoverInfo.price)}</strong>
          <span>{hoverInfo.timeText}</span>
        </div>
      ) : null}
      {hoverInfo && cursorMarker ? (
        <div
          className={`chart-cursor-marker ${cursorMarker.className}`}
          style={{
            left: hoverInfo.x,
            top: hoverInfo.y
          }}
          aria-hidden="true"
        >
          {cursorMarker.label}
        </div>
      ) : null}
      {hoverInfo && shouldShowValueTooltip ? (
        <div
          className="chart-value-tooltip"
          style={{
            left: hoverInfo.x + 14,
            top: Math.max(hoverInfo.y - 136, 8)
          }}
          role="status"
          aria-label="값 툴팁"
        >
          {activeCandle ? (
            <>
              <span>
                <strong>열기</strong>
                {formatPrice(activeCandle.open)}
              </span>
              <span>
                <strong>고가</strong>
                {formatPrice(activeCandle.high)}
              </span>
              <span>
                <strong>저가</strong>
                {formatPrice(activeCandle.low)}
              </span>
              <span>
                <strong>닫기</strong>
                {formatPrice(activeCandle.close)}
              </span>
              <span className={activeCandle.close >= activeCandle.open ? "positive" : "negative"}>
                <strong>변화</strong>
                {formatCandleChange(activeCandle)}
              </span>
              <span>
                <strong>볼륨</strong>
                {formatVolume(activeCandle.volume)}
              </span>
            </>
          ) : (
            <>
              <span>
                <strong>가격</strong>
                {formatPrice(hoverInfo.price)}
              </span>
              <span>
                <strong>시간</strong>
                {hoverInfo.timeText}
              </span>
            </>
          )}
        </div>
      ) : null}
      {status !== "ready" && (
        <div className="chart-overlay" role={status === "error" ? "alert" : "status"}>
          {status === "loading" && <span>캔들 데이터를 불러오는 중입니다.</span>}
          {status === "empty" && <span>표시할 캔들 데이터가 없습니다.</span>}
          {status === "error" && <span>{errorMessage ?? "캔들 데이터를 불러오지 못했습니다."}</span>}
        </div>
      )}
    </div>
  );
}

const createCrosshairOptions = (activeTool: ChartTool) => {
  const isCrossVisible = activeTool === "cursor";

  return {
    mode: CrosshairMode.Normal,
    vertLine: {
      visible: isCrossVisible,
      labelVisible: isCrossVisible
    },
    horzLine: {
      visible: isCrossVisible,
      labelVisible: isCrossVisible
    }
  };
};

const applyPaneStretchFactors = (
  chart: IChartApi,
  indicatorCount: number,
  mode: IndicatorPaneMode
) => {
  const panes = chart.panes();

  if (indicatorCount === 0) {
    panes[0]?.setStretchFactor(1);
    return;
  }

  if (mode === "collapsed") {
    panes[0]?.setStretchFactor(0.92);
    panes.slice(1).forEach((pane) => pane.setStretchFactor(0.04));
    return;
  }

  if (mode === "maximized") {
    panes[0]?.setStretchFactor(0.24);
    panes.slice(1).forEach((pane) => pane.setStretchFactor(0.76 / indicatorCount));
    return;
  }

  panes[0]?.setStretchFactor(0.72);
  panes.slice(1).forEach((pane) => pane.setStretchFactor(0.28 / indicatorCount));
};

const clearValueTooltipTimer = (timerRef: { current: number | null }) => {
  if (timerRef.current !== null) {
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }
};

const getCursorShellClass = (activeTool: ChartTool) => {
  if (activeTool === "cursorArrow") {
    return "cursor-arrow";
  }

  if (activeTool === "eraser") {
    return "cursor-eraser";
  }

  return "cursor-crosshair";
};

const getCursorMarker = (activeTool: ChartTool): { className: string; label: string } | null => {
  if (activeTool === "cursorDot") {
    return { className: "dot", label: "" };
  }

  if (activeTool === "cursorArrow") {
    return { className: "arrow", label: "↖" };
  }

  if (activeTool === "cursorDemo") {
    return { className: "demo", label: "▷" };
  }

  if (activeTool === "eraser") {
    return { className: "eraser", label: "▱" };
  }

  return null;
};

const cursorValueTooltipTools = new Set<ChartTool>(["cursor", "cursorDot", "cursorArrow", "cursorDemo"]);

const lineStyleDashMap: Record<DrawingLineStyle, string> = {
  solid: "none",
  dashed: "7 5",
  dotted: "2 5"
};

const intervalVisibilityOptions: Array<{ value: DrawingIntervalVisibility; label: string }> = [
  { value: "currentOnly", label: "현재 인터벌만" },
  { value: "currentAndAbove", label: "현재 인터벌 이상" },
  { value: "currentAndBelow", label: "현재 인터벌 이하" },
  { value: "all", label: "모든 인터벌" }
];

const createDrawingStyleVariables = (drawing: LightweightDrawing): CSSProperties => ({
  "--drawing-line-color": drawing.style?.lineColor,
  "--drawing-text-color": drawing.style?.textColor,
  "--drawing-line-width": drawing.style?.lineWidth,
  "--drawing-line-dash": drawing.style?.lineStyle ? lineStyleDashMap[drawing.style.lineStyle] : undefined
} as CSSProperties);

const createSelectedDrawingToolbarPosition = (
  drawing: LightweightDrawing,
  viewport: DrawingViewport
) => {
  const firstPoint = drawing.points[0];
  const secondPoint = drawing.points[1];
  const centerX = secondPoint ? firstPoint.x + (secondPoint.x - firstPoint.x) * 0.5 : firstPoint?.x ?? 0;
  const centerY = secondPoint ? firstPoint.y + (secondPoint.y - firstPoint.y) * 0.5 : firstPoint?.y ?? 0;

  return {
    left: Math.max(12, Math.min(centerX - 260, Math.max(12, viewport.width - 548))),
    top: Math.max(12, Math.min(centerY - 76, Math.max(12, viewport.height - 64)))
  };
};

function SelectedDrawingToolbar({
  drawing,
  position,
  onStyleChange,
  onClone,
  onCopy,
  onDelete
}: {
  drawing: LightweightDrawing;
  position: { left: number; top: number };
  onStyleChange: (style: Parameters<typeof updateDrawingStyle>[2]) => void;
  onClone: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  const lineColor = drawing.style?.lineColor ?? "#f6c85f";
  const textColor = drawing.style?.textColor ?? "#eef5ff";
  const lineWidth = drawing.style?.lineWidth ?? 2;
  const lineStyle = drawing.style?.lineStyle ?? "solid";
  const intervalVisibility = drawing.style?.intervalVisibility ?? "all";

  return (
    <div
      className="selected-drawing-toolbar"
      style={{ left: position.left, top: position.top }}
      aria-label="선택 작도 편집"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <label title="선 색">
        <span>선 색</span>
        <input
          type="color"
          aria-label="선 색"
          value={lineColor}
          onChange={(event) => onStyleChange({ lineColor: event.target.value })}
        />
      </label>
      <label title="텍스트 색">
        <span>텍스트 색</span>
        <input
          type="color"
          aria-label="텍스트 색"
          value={textColor}
          onChange={(event) => onStyleChange({ textColor: event.target.value })}
        />
      </label>
      <label title="선 굵기">
        <span>선 굵기</span>
        <select
          aria-label="선 굵기"
          value={lineWidth}
          onChange={(event) => onStyleChange({ lineWidth: Number(event.target.value) as 1 | 2 | 3 | 4 })}
        >
          {[1, 2, 3, 4].map((width) => (
            <option key={width} value={width}>{width}px</option>
          ))}
        </select>
      </label>
      <label title="선 종류">
        <span>선 종류</span>
        <select
          aria-label="선 종류"
          value={lineStyle}
          onChange={(event) => onStyleChange({ lineStyle: event.target.value as DrawingLineStyle })}
        >
          <option value="solid">라인</option>
          <option value="dashed">대쉬 라인</option>
          <option value="dotted">도트 라인</option>
        </select>
      </label>
      <label title="인터벌 가시성">
        <span>인터벌 가시성</span>
        <select
          aria-label="인터벌 가시성"
          value={intervalVisibility}
          onChange={(event) => onStyleChange({ intervalVisibility: event.target.value as DrawingIntervalVisibility })}
        >
          {intervalVisibilityOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
      <button type="button" aria-label="설정" title="설정">⚙</button>
      <button
        type="button"
        aria-label="잠금"
        title="잠금"
        className={drawing.style?.isLocked ? "active" : undefined}
        onClick={() => onStyleChange({ isLocked: !drawing.style?.isLocked })}
      >
        🔒
      </button>
      <button
        type="button"
        aria-label="얼러트"
        title="얼러트"
        className={drawing.style?.isAlertEnabled ? "active" : undefined}
        onClick={() => onStyleChange({ isAlertEnabled: !drawing.style?.isAlertEnabled })}
      >
        ⏰
      </button>
      <button type="button" aria-label="클론" title="클론" onClick={onClone}>⧉</button>
      <button type="button" aria-label="카피" title="카피" onClick={onCopy}>⎘</button>
      <button
        type="button"
        aria-label="감추기"
        title="감추기"
        onClick={() => onStyleChange({ isVisible: drawing.style?.isVisible === false })}
      >
        ◉
      </button>
      <button type="button" aria-label="삭제" title="삭제" onClick={onDelete}>⌫</button>
    </div>
  );
}

const formatPrice = (price: number) =>
  new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: price >= 100 ? 2 : 6
  }).format(price);

const formatVolume = (volume: number) =>
  new Intl.NumberFormat("ko-KR", {
    notation: volume >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: 2
  }).format(volume);

const formatChartTime = (time: Time | null): string => {
  if (typeof time === "number") {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(new Date(time * 1000));
  }

  if (typeof time === "string") {
    return time;
  }

  if (time && typeof time === "object") {
    return `${time.year}-${String(time.month).padStart(2, "0")}-${String(time.day).padStart(2, "0")}`;
  }

  return "시간 범위 밖";
};

function DrawingShape({
  drawing,
  resolvePoint,
  viewport
}: {
  drawing: LightweightDrawing;
  resolvePoint: (point: DrawingPoint) => ResolvedDrawingPoint;
  viewport: DrawingViewport;
}) {
  if (drawing.label) {
    const rawPoint = drawing.points[0];

    if (!rawPoint) {
      return null;
    }

    const point = resolvePoint(rawPoint);

    return (
      <g className={`drawing-label-group ${drawing.type}`}>
        <rect x={point.resolvedX + 8} y={point.resolvedY - 28} rx="4" width={Math.max(48, drawing.label.length * 14)} height="24" />
        <text x={point.resolvedX + 18} y={point.resolvedY - 11}>{drawing.label}</text>
      </g>
    );
  }

  if (drawing.type === "horizontal" || drawing.type === "alert") {
    const rawPoint = drawing.points[0];

    if (!rawPoint) {
      return null;
    }

    const point = resolvePoint(rawPoint);

    return <line x1="0" x2="100%" y1={point.resolvedY} y2={point.resolvedY} className={`drawing-line ${drawing.type}`} />;
  }

  if (drawing.type === "horizontalRay") {
    const rawPoint = drawing.points[0];

    if (!rawPoint) {
      return null;
    }

    const point = resolvePoint(rawPoint);

    return <line x1={point.resolvedX} x2="100%" y1={point.resolvedY} y2={point.resolvedY} className="drawing-line horizontal-ray" />;
  }

  if (drawing.type === "vertical") {
    const rawPoint = drawing.points[0];

    if (!rawPoint) {
      return null;
    }

    const point = resolvePoint(rawPoint);

    return <line x1={point.resolvedX} x2={point.resolvedX} y1="0" y2="100%" className="drawing-line vertical" />;
  }

  if (drawing.type === "crossLine") {
    const rawPoint = drawing.points[0];

    if (!rawPoint) {
      return null;
    }

    const point = resolvePoint(rawPoint);

    return (
      <g className="cross-line">
        <line x1="0" x2="100%" y1={point.resolvedY} y2={point.resolvedY} />
        <line x1={point.resolvedX} x2={point.resolvedX} y1="0" y2="100%" />
      </g>
    );
  }

  if (areaDrawingTypes.has(drawing.type)) {
    const [rawStart, rawEnd] = drawing.points;

    if (!rawStart || !rawEnd) {
      return null;
    }

    const start = resolvePoint(rawStart);
    const end = resolvePoint(rawEnd);
    const x = Math.min(start.resolvedX, end.resolvedX);
    const y = Math.min(start.resolvedY, end.resolvedY);
    const width = Math.abs(end.resolvedX - start.resolvedX);
    const height = Math.abs(end.resolvedY - start.resolvedY);

    if (drawing.type === "rotatedRectangle") {
      const centerX = x + width / 2;
      const centerY = y + height / 2;
      const slant = Math.min(width, height) * 0.18;

      return (
        <polygon
          points={`${x + slant},${y} ${x + width},${y + slant} ${x + width - slant},${y + height} ${x},${y + height - slant}`}
          className={`drawing-area ${drawing.type}`}
          transform={`rotate(-8 ${centerX} ${centerY})`}
        />
      );
    }

    return (
      <g className={`drawing-box-group ${drawing.type}`}>
        <rect x={x} y={y} width={width} height={height} className={`drawing-area ${drawing.type}`} />
        {positionDrawingTypes.has(drawing.type) ? (
          <text x={x + 8} y={y + 18} className="drawing-position-label">
            {drawing.type === "longPosition" ? "매수" : drawing.type === "shortPosition" ? "매도" : drawing.type}
          </text>
        ) : null}
      </g>
    );
  }

  if (drawing.levels) {
    const [rawStart, rawEnd] = drawing.points;

    if (!rawStart || !rawEnd) {
      return null;
    }

    const start = resolvePoint(rawStart);
    const end = resolvePoint(rawEnd);

    return (
      <g className="fibonacci-lines">
        {drawing.levels?.map((level) => {
          const y = start.resolvedY + (end.resolvedY - start.resolvedY) * level;

          return (
            <g key={level}>
              <line x1={Math.min(start.resolvedX, end.resolvedX)} x2={Math.max(start.resolvedX, end.resolvedX)} y1={y} y2={y} />
              <text x={Math.max(start.resolvedX, end.resolvedX) + 6} y={y + 4}>
                {(level * 100).toFixed(1)}%
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  const [rawStart, rawEnd] = drawing.points;

  if (!rawStart || !rawEnd) {
    return null;
  }

  const start = resolvePoint(rawStart);
  const end = resolvePoint(rawEnd);

  if (drawing.type === "ray") {
    const rayEnd = getRayEndpoint(
      { x: start.resolvedX, y: start.resolvedY },
      { x: end.resolvedX, y: end.resolvedY },
      viewport
    );

    return <line x1={start.resolvedX} y1={start.resolvedY} x2={rayEnd.x} y2={rayEnd.y} className="drawing-line ray" />;
  }

  if (channelDrawingTypes.has(drawing.type)) {
    const rawChannelPoint = drawing.points[2];

    if (!rawChannelPoint && drawing.type === "parallelChannel") {
      return <line x1={start.resolvedX} y1={start.resolvedY} x2={end.resolvedX} y2={end.resolvedY} className="drawing-line" />;
    }

    const channelPoint = rawChannelPoint
      ? resolvePoint(rawChannelPoint)
      : {
          ...end,
          resolvedX: end.resolvedX,
          resolvedY: end.resolvedY + 16
        };
    const channel = getParallelChannelGeometry(
      { x: start.resolvedX, y: start.resolvedY },
      { x: end.resolvedX, y: end.resolvedY },
      { x: channelPoint.resolvedX, y: channelPoint.resolvedY }
    );

    return (
      <g className={`drawing-channel ${drawing.type}`}>
        <line x1={channel.baseStart.x} y1={channel.baseStart.y} x2={channel.baseEnd.x} y2={channel.baseEnd.y} />
        <line x1={channel.offsetStart.x} y1={channel.offsetStart.y} x2={channel.offsetEnd.x} y2={channel.offsetEnd.y} />
        <polygon points={`${channel.baseStart.x},${channel.baseStart.y} ${channel.baseEnd.x},${channel.baseEnd.y} ${channel.offsetEnd.x},${channel.offsetEnd.y} ${channel.offsetStart.x},${channel.offsetStart.y}`} />
      </g>
    );
  }

  if (fanDrawingTypes.has(drawing.type)) {
    const midX = start.resolvedX + (end.resolvedX - start.resolvedX) * 0.45;

    return (
      <g className={`drawing-fan ${drawing.type}`}>
        <line x1={start.resolvedX} y1={start.resolvedY} x2={end.resolvedX} y2={end.resolvedY} />
        <line x1={start.resolvedX} y1={start.resolvedY} x2={midX} y2={end.resolvedY} />
        <line x1={start.resolvedX} y1={start.resolvedY} x2={end.resolvedX} y2={start.resolvedY + (end.resolvedY - start.resolvedY) * 0.35} />
      </g>
    );
  }

  if (curveDrawingTypes.has(drawing.type)) {
    if (ellipseDrawingTypes.has(drawing.type)) {
      const centerX = start.resolvedX + (end.resolvedX - start.resolvedX) / 2;
      const centerY = start.resolvedY + (end.resolvedY - start.resolvedY) / 2;
      const radiusX = Math.max(2, Math.abs(end.resolvedX - start.resolvedX) / 2);
      const radiusY =
        drawing.type === "circle"
          ? radiusX
          : Math.max(2, Math.abs(end.resolvedY - start.resolvedY) / 2);

      return (
        <ellipse
          cx={centerX}
          cy={centerY}
          rx={radiusX}
          ry={radiusY}
          className={`drawing-ellipse ${drawing.type}`}
        />
      );
    }

    const controlX = start.resolvedX + (end.resolvedX - start.resolvedX) * 0.5;
    const controlY = Math.min(start.resolvedY, end.resolvedY) - 48;

    return <path d={`M ${start.resolvedX} ${start.resolvedY} Q ${controlX} ${controlY} ${end.resolvedX} ${end.resolvedY}`} className="drawing-line curve" />;
  }

  if (patternDrawingTypes.has(drawing.type)) {
    const points = drawing.points.map(resolvePoint);

    if (points.length <= 2) {
      return (
        <polyline
          points={points.map((point) => `${point.resolvedX},${point.resolvedY}`).join(" ")}
          className="drawing-line pattern"
          fill="none"
        />
      );
    }

    if (points.length > 2) {
      const pointList = points.map((point) => `${point.resolvedX},${point.resolvedY}`).join(" ");
      const shouldClose = closedPatternDrawingTypes.has(drawing.type);

      return (
        <g className={`drawing-pattern-group ${drawing.type}`}>
          <polyline
            points={shouldClose ? `${pointList} ${points[0]?.resolvedX},${points[0]?.resolvedY}` : pointList}
            className="drawing-line pattern"
            fill="none"
          />
          {points.map((point, index) => (
            <circle key={`${drawing.id}-${index}`} cx={point.resolvedX} cy={point.resolvedY} r="3" className="drawing-node" />
          ))}
        </g>
      );
    }

    const midX = start.resolvedX + (end.resolvedX - start.resolvedX) * 0.5;
    const topY = Math.min(start.resolvedY, end.resolvedY) - 28;
    const bottomY = Math.max(start.resolvedY, end.resolvedY) + 18;

    return (
      <polyline
        points={`${start.resolvedX},${end.resolvedY} ${midX - 28},${topY} ${midX},${bottomY} ${midX + 28},${topY} ${end.resolvedX},${end.resolvedY}`}
        className="drawing-line pattern"
        fill="none"
      />
    );
  }

  return <line x1={start.resolvedX} y1={start.resolvedY} x2={end.resolvedX} y2={end.resolvedY} className={`drawing-line ${drawing.type}`} />;
}

function DraftShape({
  drawing,
  resolvePoint,
  viewport
}: {
  drawing: LightweightDrawing;
  resolvePoint: (point: DrawingPoint) => ResolvedDrawingPoint;
  viewport: DrawingViewport;
}) {
  const points = drawing.points.map(resolvePoint);

  return (
    <g className="drawing-draft">
      <DrawingShape drawing={drawing} resolvePoint={resolvePoint} viewport={viewport} />
      {points.map((point, index) => (
        <circle
          key={`${point.time}-${point.price}-${index}`}
          cx={point.resolvedX}
          cy={point.resolvedY}
          r="4"
          className="drawing-draft-point"
        />
      ))}
    </g>
  );
}

function DrawingMoveHitArea({
  drawing,
  resolvePoint,
  viewport
}: {
  drawing: LightweightDrawing;
  resolvePoint: (point: DrawingPoint) => ResolvedDrawingPoint;
  viewport: DrawingViewport;
}) {
  const points = drawing.points.map(resolvePoint);
  const firstPoint = points[0];

  if (!firstPoint) {
    return null;
  }

  if (drawing.type === "horizontal" || drawing.type === "alert") {
    return (
      <line
        x1={0}
        y1={firstPoint.resolvedY}
        x2={viewport.width}
        y2={firstPoint.resolvedY}
        className="drawing-move-hit-area"
      />
    );
  }

  if (drawing.type === "horizontalRay") {
    return (
      <line
        x1={firstPoint.resolvedX}
        y1={firstPoint.resolvedY}
        x2={viewport.width}
        y2={firstPoint.resolvedY}
        className="drawing-move-hit-area"
      />
    );
  }

  if (drawing.type === "vertical") {
    return (
      <line
        x1={firstPoint.resolvedX}
        y1={0}
        x2={firstPoint.resolvedX}
        y2={viewport.height}
        className="drawing-move-hit-area"
      />
    );
  }

  if (drawing.type === "crossLine") {
    return (
      <g>
        <line
          x1={0}
          y1={firstPoint.resolvedY}
          x2={viewport.width}
          y2={firstPoint.resolvedY}
          className="drawing-move-hit-area"
        />
        <line
          x1={firstPoint.resolvedX}
          y1={0}
          x2={firstPoint.resolvedX}
          y2={viewport.height}
          className="drawing-move-hit-area"
        />
      </g>
    );
  }

  if (points.length === 1) {
    return <circle cx={firstPoint.resolvedX} cy={firstPoint.resolvedY} r="16" className="drawing-move-hit-area" />;
  }

  return (
    <polyline
      points={points.map((point) => `${point.resolvedX},${point.resolvedY}`).join(" ")}
      className="drawing-move-hit-area"
      fill="none"
    />
  );
}

function DrawingSelectionHandles({
  drawing,
  resolvePoint,
  onHandlePointerDown
}: {
  drawing: LightweightDrawing;
  resolvePoint: (point: DrawingPoint) => ResolvedDrawingPoint;
  onHandlePointerDown: (event: ReactPointerEvent<SVGCircleElement>, drawingId: string, pointIndex: number) => void;
}) {
  return (
    <g className="drawing-selection-handles">
      {drawing.points.map((point, index) => {
        const resolvedPoint = resolvePoint(point);

        return (
          <circle
            key={`${drawing.id}-handle-${index}`}
            cx={resolvedPoint.resolvedX}
            cy={resolvedPoint.resolvedY}
            r="6"
            className="drawing-handle"
            onPointerDown={(event) => onHandlePointerDown(event, drawing.id, index)}
          />
        );
      })}
    </g>
  );
}

const areaDrawingTypes = new Set([
  "rectangle",
  "rotatedRectangle",
  "priceRange",
  "datePriceRange",
  "gannBox",
  "gannSquareFixed",
  "gannSquare",
  "longPosition",
  "shortPosition",
  "fixedRangeVolumeProfile",
  "fixedVolumeProfile",
  "barPattern",
  "forecast"
]);

const positionDrawingTypes = new Set(["longPosition", "shortPosition"]);

const channelDrawingTypes = new Set([
  "parallelChannel",
  "regressionTrend",
  "flatTopBottom",
  "disjointChannel",
  "fibonacciChannel"
]);

const fanDrawingTypes = new Set([
  "gannFan",
  "pitchfan",
  "pitchfork",
  "schiffPitchfork",
  "modifiedSchiffPitchfork",
  "insidePitchfork",
  "fibonacciSpeedResistanceFan"
]);

const curveDrawingTypes = new Set([
  "arc",
  "curve",
  "doubleCurve",
  "circle",
  "ellipse",
  "path",
  "brush",
  "highlighter",
  "sineLine",
  "fibonacciCircle",
  "fibonacciSpiral",
  "fibonacciSpeedResistanceArc",
  "fibonacciWedge",
  "projection"
]);

const ellipseDrawingTypes = new Set(["circle", "ellipse", "fibonacciCircle"]);

const patternDrawingTypes = new Set([
  "xabcdPattern",
  "cypherPattern",
  "headAndShoulders",
  "abcdPattern",
  "trianglePattern",
  "threeDrivesPattern",
  "elliottImpulseWave",
  "elliottCorrectionWave",
  "elliottTriangleWave",
  "elliottDoubleCombo",
  "elliottTripleCombo",
  "cyclicLines",
  "timeCycles",
  "polyline",
  "triangle",
  "anchoredVwap",
  "dateRange",
  "ghostFeed"
]);

const closedPatternDrawingTypes = new Set([
  "xabcdPattern",
  "cypherPattern",
  "headAndShoulders",
  "abcdPattern",
  "trianglePattern",
  "triangle",
  "elliottTriangleWave"
]);

const formatCandleChange = (candle: Candle) => {
  const change = candle.close - candle.open;
  const percent = candle.open === 0 ? 0 : (change / candle.open) * 100;
  const sign = change >= 0 ? "+" : "";

  return `${sign}${formatPrice(change)} (${sign}${percent.toFixed(2)}%)`;
};

const createCandleSummary = (candles: Candle[]): CandleSummary => {
  if (candles.length === 0) {
    return null;
  }

  const latest = candles.at(-1);
  const first = candles[0];
  const high = Math.max(...candles.map((candle) => candle.high));
  const low = Math.min(...candles.map((candle) => candle.low));
  const change = latest && first ? latest.close - first.open : 0;
  const flatThreshold = (high - low) * 0.05;

  return {
    latestClose: latest?.close,
    high,
    low,
    candleCount: candles.length,
    trend: Math.abs(change) <= flatThreshold ? "sideways" : change > 0 ? "up" : "down"
  };
};
