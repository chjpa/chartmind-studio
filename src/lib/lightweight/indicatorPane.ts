import type { ChartIndicator } from "./indicators";

export type IndicatorPaneMode = "normal" | "collapsed" | "maximized";

export type IndicatorPaneAction =
  | "moveUp"
  | "moveDown"
  | "remove"
  | "collapse"
  | "maximize"
  | "restore";

type IndicatorPaneZoneStyleParams = {
  index: number;
  count: number;
  mode: IndicatorPaneMode;
};

type IndicatorPaneZoneStyle = {
  top: string;
  height: string;
};

export const reorderIndicatorPane = (
  indicators: ChartIndicator[],
  direction: "up" | "down",
  indicator?: ChartIndicator
): ChartIndicator[] => {
  if (indicators.length < 2) {
    return indicators;
  }

  if (indicator) {
    const currentIndex = indicators.indexOf(indicator);

    if (currentIndex === -1) {
      return indicators;
    }

    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (targetIndex < 0 || targetIndex >= indicators.length) {
      return indicators;
    }

    const nextIndicators = [...indicators];
    nextIndicators[currentIndex] = indicators[targetIndex] as ChartIndicator;
    nextIndicators[targetIndex] = indicator;

    return nextIndicators;
  }

  return direction === "up" ? [...indicators].reverse() : [...indicators].reverse();
};

export const applyIndicatorPaneAction = ({
  action,
  indicators,
  mode,
  indicator
}: {
  action: IndicatorPaneAction;
  indicators: ChartIndicator[];
  mode: IndicatorPaneMode;
  indicator?: ChartIndicator;
}): { indicators: ChartIndicator[]; mode: IndicatorPaneMode } => {
  switch (action) {
    case "moveUp":
      return { indicators: reorderIndicatorPane(indicators, "up", indicator), mode };
    case "moveDown":
      return { indicators: reorderIndicatorPane(indicators, "down", indicator), mode };
    case "remove":
      return { indicators: indicator ? indicators.filter((currentIndicator) => currentIndicator !== indicator) : [], mode: "normal" };
    case "collapse":
      return { indicators, mode: "collapsed" };
    case "maximize":
      return { indicators, mode: "maximized" };
    case "restore":
      return { indicators, mode: "normal" };
  }
};

export const createIndicatorPaneZoneStyle = ({
  index,
  count,
  mode
}: IndicatorPaneZoneStyleParams): IndicatorPaneZoneStyle => {
  const safeCount = Math.max(1, count);
  const safeIndex = Math.max(0, Math.min(index, safeCount - 1));
  const panePercentByMode: Record<IndicatorPaneMode, { main: number; indicators: number }> = {
    normal: { main: 72, indicators: 28 },
    collapsed: { main: 92, indicators: 8 },
    maximized: { main: 24, indicators: 76 }
  };
  const panePercent = panePercentByMode[mode];
  const height = panePercent.indicators / safeCount;
  const top = panePercent.main + height * safeIndex;

  return {
    top: `${formatPercent(top)}%`,
    height: `${formatPercent(height)}%`
  };
};

const formatPercent = (value: number) => Number(value.toFixed(4)).toString();
