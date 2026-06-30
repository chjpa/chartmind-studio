import type {
  ChartPanelState,
  ChartStateUpdate,
  Instrument,
  MultiChartLayout,
  MultiChartState
} from "@/lib/types/market";
import type { CandleSummary } from "@/lib/types/ai";
import type { ChartDrawing } from "@/lib/types/drawings";
import { type CSSProperties, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { exchangeOptions } from "@/lib/market/exchangeRegistry";
import { intervalLabels } from "@/lib/market/timeframeMapper";
import {
  formatInstrumentBadgeLabel,
  formatInstrumentIdentity,
  formatInstrumentPair,
  formatTradingViewMarketKind
} from "@/lib/tradingview/symbolMapper";
import { defaultChartTool, type ChartTool } from "@/lib/lightweight/chartDrawings";
import {
  defaultFavoriteToolIds,
  drawingToolGroups,
  favoriteStorageKey,
  findDrawingTool,
  getDefaultToolForGroup,
  toggleFavoriteTool,
  type DrawingTool,
  type DrawingToolGroup
} from "@/lib/lightweight/drawingTools";
import {
  chartIndicators,
  isChartIndicator,
  searchChartIndicators,
  type ChartIndicator,
  type ChartIndicatorCatalogItem
} from "@/lib/lightweight/indicators";
import {
  applyIndicatorPaneAction,
  createIndicatorPaneZoneStyle,
  type IndicatorPaneAction,
  type IndicatorPaneMode
} from "@/lib/lightweight/indicatorPane";
import {
  createFloatingPanelDragPosition,
  type FloatingPanelPosition
} from "@/lib/lightweight/floatingPanel";
import { LightweightChart } from "./LightweightChart";
import { MarketSelector } from "./MarketSelector";

type ChartWorkspaceProps = {
  multiChartState: MultiChartState;
  activeChartState: ChartPanelState;
  onSelectChart: (chartId: string) => void;
  onSelectInstrument: (instrument: Instrument, chartId?: string) => void;
  onSetLayout: (layout: MultiChartLayout) => void;
  onUpdateChartState: (update: ChartStateUpdate, chartId?: string) => void;
  onDrawingsChange?: (chartId: string, panel: ChartPanelState, drawings: ChartDrawing[]) => void;
  onCandleSummaryChange?: (chartId: string, summary: CandleSummary) => void;
};

const layoutOptions: Array<{ id: MultiChartLayout; label: string }> = [
  { id: "single", label: "1분할" },
  { id: "double", label: "2분할" },
  { id: "quad", label: "4분할" }
];

const indicatorCategoryOptions: Array<{ id: "all" | ChartIndicatorCatalogItem["category"]; label: string }> = [
  { id: "all", label: "전체" },
  { id: "indicator", label: "지표" },
  { id: "strategy", label: "전략" },
  { id: "profile", label: "프로파일" },
  { id: "pattern", label: "패턴" }
];

const getExchangeLabel = (panel: ChartPanelState) =>
  exchangeOptions.find((exchange) => exchange.id === panel.selectedExchange)?.label ?? panel.selectedExchange;

const getMarketTypeLabel = (panel: ChartPanelState) =>
  formatTradingViewMarketKind(panel.selectedInstrument);

const createPriceText = (panel: ChartPanelState) =>
  panel.currentPrice === null
    ? "현재 가격 대기 중"
    : `${panel.currentPrice.toLocaleString()} ${panel.selectedInstrument.quote}`;

const createPanelLabel = (panel: ChartPanelState) =>
  `${formatInstrumentIdentity(panel.selectedInstrument)} · ${intervalLabels[panel.selectedInterval]}`;

const getIndicatorLabel = (indicator: ChartIndicator) =>
  chartIndicators.find((item) => item.id === indicator)?.label ?? indicator;

export function ChartWorkspace({
  multiChartState,
  activeChartState,
  onSelectChart,
  onSelectInstrument,
  onSetLayout,
  onUpdateChartState,
  onDrawingsChange,
  onCandleSummaryChange
}: ChartWorkspaceProps) {
  const badgeKind = activeChartState.selectedInstrument.marketType === "spot" ? "spot" : "futures";
  const [activeTool, setActiveTool] = useState<ChartTool>(defaultChartTool);
  const [openToolGroupId, setOpenToolGroupId] = useState<DrawingToolGroup["id"] | null>(null);
  const [favoriteToolIds, setFavoriteToolIds] = useState<ChartTool[]>(defaultFavoriteToolIds);
  const [hasLoadedFavoriteTools, setHasLoadedFavoriteTools] = useState(false);
  const [isFavoritePanelVisible, setIsFavoritePanelVisible] = useState(true);
  const [favoritePanelPosition, setFavoritePanelPosition] = useState<FloatingPanelPosition | null>(null);
  const [indicatorPaneMode, setIndicatorPaneMode] = useState<IndicatorPaneMode>("normal");
  const [isLongPressValueTooltipEnabled, setIsLongPressValueTooltipEnabled] = useState(true);
  const [isIndicatorSearchOpen, setIsIndicatorSearchOpen] = useState(false);
  const [indicatorQuery, setIndicatorQuery] = useState("");
  const [indicatorCategory, setIndicatorCategory] = useState<"all" | ChartIndicatorCatalogItem["category"]>("all");
  const activeIndicators = activeChartState.selectedIndicators.filter(isChartIndicator);
  const favoriteTools = useMemo(
    () => favoriteToolIds.map((toolId) => findDrawingTool(toolId)).filter((tool): tool is DrawingTool => Boolean(tool)),
    [favoriteToolIds]
  );
  const openToolGroupIndex = drawingToolGroups.findIndex((group) => group.id === openToolGroupId);
  const drawingToolMenuStyle =
    openToolGroupIndex >= 0
      ? ({
          "--drawing-menu-top": `${8 + openToolGroupIndex * 37}px`
        } as CSSProperties)
      : undefined;
  const searchedIndicators = useMemo(
    () => searchChartIndicators(indicatorQuery, indicatorCategory === "all" ? undefined : indicatorCategory),
    [indicatorCategory, indicatorQuery]
  );
  const activeToolLabel = findDrawingTool(activeTool)?.label ?? activeTool;

  const toggleIndicator = (indicator: ChartIndicator) => {
    const nextIndicators = activeIndicators.includes(indicator)
      ? activeIndicators.filter((currentIndicator) => currentIndicator !== indicator)
      : [...activeIndicators, indicator];

    onUpdateChartState({ selectedIndicators: nextIndicators }, activeChartState.chartId);
    setIndicatorPaneMode("normal");
  };

  const selectTool = (toolId: ChartTool) => {
    setActiveTool(toolId);
    setOpenToolGroupId(null);
  };

  const returnToDefaultTool = () => {
    setActiveTool(defaultChartTool);
    setOpenToolGroupId(null);
  };

  const toggleFavorite = (toolId: ChartTool) => {
    setFavoriteToolIds((currentFavoriteToolIds) => toggleFavoriteTool(currentFavoriteToolIds, toolId));
    setIsFavoritePanelVisible(true);
  };

  const toggleIndicatorFromCatalog = (indicator: ChartIndicatorCatalogItem) => {
    if (!indicator.isEnabled || !isChartIndicator(indicator.id)) {
      return;
    }

    toggleIndicator(indicator.id);
  };

  const handleIndicatorPaneAction = (action: IndicatorPaneAction, indicator?: ChartIndicator) => {
    const nextState = applyIndicatorPaneAction({
      action,
      indicators: activeIndicators,
      mode: indicatorPaneMode,
      indicator
    });

    onUpdateChartState({ selectedIndicators: nextState.indicators }, activeChartState.chartId);
    setIndicatorPaneMode(nextState.mode);
  };

  useEffect(() => {
    let isMounted = true;

    window.setTimeout(() => {
      if (!isMounted) {
        return;
      }

      setFavoriteToolIds(readFavoriteToolIds());
      setHasLoadedFavoriteTools(true);
    }, 0);

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hasLoadedFavoriteTools) {
      return;
    }

    window.localStorage.setItem(favoriteStorageKey, JSON.stringify(favoriteToolIds));
  }, [favoriteToolIds, hasLoadedFavoriteTools]);

  return (
    <section className="workspace-panel chart-panel" aria-labelledby="chart-workspace-title">
      <div className="chart-symbol-bar">
        <div>
          <span className={`market-badge ${badgeKind}`}>{formatInstrumentBadgeLabel(activeChartState.selectedInstrument)}</span>
          <h1 id="chart-workspace-title">{formatInstrumentIdentity(activeChartState.selectedInstrument)}</h1>
        </div>
        <div className="chart-symbol-meta" aria-label="활성 차트 요약">
          <span>{getExchangeLabel(activeChartState)}</span>
          <span>{getMarketTypeLabel(activeChartState)}</span>
          <span>{intervalLabels[activeChartState.selectedInterval]}</span>
          <strong>{createPriceText(activeChartState)}</strong>
        </div>
      </div>

      <div className="chart-command-bar" aria-label="차트 설정">
        <div className="indicator-launcher" aria-label="보조 지표">
          <button type="button" onClick={() => setIsIndicatorSearchOpen(true)}>
            지표
          </button>
        </div>
        <div className="layout-switcher" aria-label="차트 분할">
          {layoutOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              className={multiChartState.layout === option.id ? "active" : undefined}
              onClick={() => onSetLayout(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {isIndicatorSearchOpen ? (
        <IndicatorSearchDialog
          indicators={searchedIndicators}
          activeIndicators={activeIndicators}
          query={indicatorQuery}
          category={indicatorCategory}
          onQueryChange={setIndicatorQuery}
          onCategoryChange={setIndicatorCategory}
          onToggleIndicator={toggleIndicatorFromCatalog}
          onClose={() => setIsIndicatorSearchOpen(false)}
        />
      ) : null}

      <div className="chart-workspace-grid">
        <nav className="chart-side-toolbar" aria-label="그리기 도구">
          {drawingToolGroups.map((group) => {
            const isGroupActive =
              (group.id === "favorites" && isFavoritePanelVisible && !openToolGroupId) ||
              openToolGroupId === group.id ||
              (!openToolGroupId && group.sections.some((section) => section.tools.some((tool) => tool.id === activeTool)));

            return (
              <div key={group.id} className="chart-side-toolbar-item">
                <button
                  type="button"
                  className={`chart-side-toolbar-main${isGroupActive ? " active" : ""}`}
                  aria-label={group.label}
                  title={group.label}
                  onClick={() => {
                    if (group.id === "favorites") {
                      setOpenToolGroupId(null);
                      setIsFavoritePanelVisible((isVisible) => !isVisible);
                      return;
                    }

                    const defaultTool = getDefaultToolForGroup(group.id);
                    if (defaultTool) {
                      selectTool(defaultTool.id);
                    }
                  }}
                >
                  {group.icon}
                </button>
                <button
                  type="button"
                  className="chart-side-toolbar-expand"
                  aria-label={`${group.label} 도구 목록 열기`}
                  title={`${group.label} 도구 목록`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setOpenToolGroupId(group.id);
                  }}
                >
                  ›
                </button>
              </div>
            );
          })}
        </nav>

        {openToolGroupId ? (
          <DrawingToolMenu
            group={drawingToolGroups.find((group) => group.id === openToolGroupId)}
            favoriteTools={favoriteTools}
            favoriteToolIds={favoriteToolIds}
            activeTool={activeTool}
            isLongPressValueTooltipEnabled={isLongPressValueTooltipEnabled}
            style={drawingToolMenuStyle}
            onSelectTool={selectTool}
            onToggleFavorite={toggleFavorite}
            onToggleLongPressValueTooltip={() => setIsLongPressValueTooltipEnabled((isEnabled) => !isEnabled)}
            onClose={() => setOpenToolGroupId(null)}
          />
        ) : null}

        <div className="chart-main-area" onPointerDown={() => setOpenToolGroupId(null)}>
          <MarketSelector
            chartState={activeChartState}
            onSelectInstrument={(instrument) => onSelectInstrument(instrument, activeChartState.chartId)}
            onUpdateChartState={(update) => onUpdateChartState(update, activeChartState.chartId)}
          />

          <div className="instrument-summary" aria-label="활성 차트 종목 정보">
            <dl>
              <div>
                <dt>거래소</dt>
                <dd>{getExchangeLabel(activeChartState)}</dd>
              </div>
              <div>
                <dt>시장 유형</dt>
                <dd>{formatTradingViewMarketKind(activeChartState.selectedInstrument)}</dd>
              </div>
              <div>
                <dt>거래쌍</dt>
                <dd>{formatInstrumentPair({ ...activeChartState.selectedInstrument, settle: undefined })}</dd>
              </div>
              <div>
                <dt>정산 통화</dt>
                <dd>{activeChartState.selectedInstrument.settle ?? "없음"}</dd>
              </div>
            </dl>
          </div>

          <div className={`multi-chart-grid ${multiChartState.layout}`} aria-label="멀티 차트">
            {multiChartState.panels.map((panel) => {
              const isActive = panel.chartId === multiChartState.activeChartId;
              const panelBadgeKind = panel.selectedInstrument.marketType === "spot" ? "spot" : "futures";
              const panelIndicators = panel.selectedIndicators.filter(isChartIndicator);

              return (
                <article
                  key={panel.chartId}
                  className={isActive ? "chart-tile active" : "chart-tile"}
                  aria-label={createPanelLabel(panel)}
                  onClick={() => onSelectChart(panel.chartId)}
                >
                  <div className="chart-tile-header">
                    <div>
                      <span className={`market-badge ${panelBadgeKind}`}>
                        {formatInstrumentBadgeLabel(panel.selectedInstrument)}
                      </span>
                      <strong>{formatInstrumentIdentity(panel.selectedInstrument)}</strong>
                    </div>
                    <span>{intervalLabels[panel.selectedInterval]}</span>
                  </div>
                  <div className="chart-canvas-area">
                    {isActive && isFavoritePanelVisible && favoriteTools.length > 0 ? (
                      <FavoriteToolFloatingPanel
                        tools={favoriteTools}
                        activeTool={activeTool}
                        position={favoritePanelPosition}
                        onSelectTool={selectTool}
                        onPositionChange={setFavoritePanelPosition}
                      />
                    ) : null}
                    {isActive
                      ? panelIndicators.map((indicator, index) => {
                          const zoneStyle = createIndicatorPaneZoneStyle({
                            index,
                            count: panelIndicators.length,
                            mode: indicatorPaneMode
                          });

                          return (
                            <div
                              key={indicator}
                              className="indicator-pane-hover-zone"
                              aria-label={`${getIndicatorLabel(indicator)} 페인 조작 영역`}
                              style={{
                                top: zoneStyle.top,
                                "--indicator-pane-height": zoneStyle.height
                              } as CSSProperties}
                            >
                              <IndicatorPaneControls indicator={indicator} onAction={handleIndicatorPaneAction} />
                            </div>
                          );
                        })
                      : null}
                    <LightweightChart
                      key={`${panel.chartId}:${panel.selectedInstrument.id}:${panel.selectedInterval}`}
                      instrument={panel.selectedInstrument}
                      interval={panel.selectedInterval}
                      activeTool={activeTool}
                      indicators={panelIndicators}
                      indicatorPaneMode={indicatorPaneMode}
                      isLongPressValueTooltipEnabled={isLongPressValueTooltipEnabled}
                      selectedDrawingId={panel.selectedDrawingId}
                      onCurrentPriceChange={(price) => onUpdateChartState({ currentPrice: price }, panel.chartId)}
                      onCandleSummaryChange={(summary) => onCandleSummaryChange?.(panel.chartId, summary)}
                      onDrawingsChange={(drawings) => onDrawingsChange?.(panel.chartId, panel, drawings)}
                      onDrawingCreated={(drawingId) => onUpdateChartState({ selectedDrawingId: drawingId }, panel.chartId)}
                      onDrawingSelected={(drawingId) => onUpdateChartState({ selectedDrawingId: drawingId }, panel.chartId)}
                      onToolComplete={returnToDefaultTool}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      <div className="chart-status-bar" aria-label="차트 상태">
        <span>활성 차트: {createPanelLabel(activeChartState)}</span>
        <span>선택 도형: {activeChartState.selectedDrawingId ?? "없음"}</span>
        <span>도구: {activeToolLabel}</span>
        <span>지표: {activeIndicators.map((indicator) => chartIndicators.find((item) => item.id === indicator)?.label).join(", ") || "없음"}</span>
      </div>
    </section>
  );
}

function IndicatorPaneControls({
  indicator,
  onAction
}: {
  indicator: ChartIndicator;
  onAction: (action: IndicatorPaneAction, indicator: ChartIndicator) => void;
}) {
  const controls = [
    { label: "페인 위로", icon: "↑", action: "moveUp" },
    { label: "페인 아래로", icon: "↓", action: "moveDown" },
    { label: "페인 지우기", icon: "⌫", action: "remove" },
    { label: "페인 접기", icon: "⌄", action: "collapse" },
    { label: "페인 최대화", icon: "⛶", action: "maximize" },
    { label: "페인 원래대로", icon: "▭", action: "restore" }
  ] satisfies Array<{ label: string; icon: string; action: IndicatorPaneAction }>;

  return (
    <div className="indicator-pane-controls" aria-label="보조 지표 페인 조작">
      {controls.map((control) => (
        <button
          key={control.label}
          type="button"
          aria-label={control.label}
          title={control.label}
          onClick={() => onAction(control.action, indicator)}
        >
          {control.icon}
        </button>
      ))}
    </div>
  );
}

type IndicatorSearchDialogProps = {
  indicators: ChartIndicatorCatalogItem[];
  activeIndicators: ChartIndicator[];
  query: string;
  category: "all" | ChartIndicatorCatalogItem["category"];
  onQueryChange: (query: string) => void;
  onCategoryChange: (category: "all" | ChartIndicatorCatalogItem["category"]) => void;
  onToggleIndicator: (indicator: ChartIndicatorCatalogItem) => void;
  onClose: () => void;
};

type FavoriteToolFloatingPanelProps = {
  tools: DrawingTool[];
  activeTool: ChartTool;
  position: FloatingPanelPosition | null;
  onSelectTool: (toolId: ChartTool) => void;
  onPositionChange: (position: FloatingPanelPosition) => void;
};

function FavoriteToolFloatingPanel({
  tools,
  activeTool,
  position,
  onSelectTool,
  onPositionChange
}: FavoriteToolFloatingPanelProps) {
  const panelRef = useRef<HTMLElement | null>(null);
  const dragOffsetRef = useRef<FloatingPanelPosition | null>(null);
  const panelStyle = position
    ? ({
        left: `${position.x}px`,
        top: `${position.y}px`,
        transform: "none"
      } as CSSProperties)
    : undefined;

  const handleDragStart = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const panel = panelRef.current;
    const container = panel?.parentElement;

    if (!panel || !container) {
      return;
    }

    const panelRect = panel.getBoundingClientRect();
    dragOffsetRef.current = {
      x: event.clientX - panelRect.left,
      y: event.clientY - panelRect.top
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const handleDragMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const panel = panelRef.current;
    const container = panel?.parentElement;
    const dragOffset = dragOffsetRef.current;

    if (!panel || !container || !dragOffset) {
      return;
    }

    const panelRect = panel.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    onPositionChange(
      createFloatingPanelDragPosition({
        pointer: event,
        containerRect,
        panelSize: {
          width: panelRect.width,
          height: panelRect.height
        },
        dragOffset
      })
    );
  };

  const handleDragEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragOffsetRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <aside
      ref={panelRef}
      className="favorite-tool-floating-panel"
      style={panelStyle}
      aria-label="즐겨찾기 작도 도구"
    >
      <button
        type="button"
        className="favorite-tool-handle"
        aria-label="즐겨찾기 도구 위치 이동"
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
      >
        ⋮⋮
      </button>
      {tools.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={activeTool === tool.id ? "favorite-tool-button active" : "favorite-tool-button"}
          aria-label={tool.label}
          title={tool.label}
          onClick={() => onSelectTool(tool.id)}
        >
          {tool.icon}
        </button>
      ))}
    </aside>
  );
}

function IndicatorSearchDialog({
  indicators,
  activeIndicators,
  query,
  category,
  onQueryChange,
  onCategoryChange,
  onToggleIndicator,
  onClose
}: IndicatorSearchDialogProps) {
  return (
    <div className="indicator-search-backdrop" role="presentation">
      <section className="indicator-search-dialog" role="dialog" aria-modal="true" aria-labelledby="indicator-search-title">
        <div className="indicator-search-header">
          <h2 id="indicator-search-title">인디케이터, 메트릭 및 스트래티지</h2>
          <button type="button" aria-label="닫기" onClick={onClose}>
            ×
          </button>
        </div>

        <label className="indicator-search-input">
          <span>찾기</span>
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="RSI, 거래량, MACD"
          />
        </label>

        <div className="indicator-search-body">
          <aside className="indicator-search-sidebar" aria-label="지표 분류">
            <span>퍼스널</span>
            <button type="button">즐겨찾기</button>
            <button type="button">내 스크립트</button>
            <button type="button">초대 전용</button>
            <span>빌트인</span>
            <button type="button" className="active">기술적 지표</button>
            <button type="button">펀더멘탈</button>
          </aside>

          <div className="indicator-search-main">
            <div className="indicator-search-tabs" aria-label="지표 유형">
              {indicatorCategoryOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={category === option.id ? "active" : undefined}
                  onClick={() => onCategoryChange(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="indicator-result-list" aria-label="지표 검색 결과">
              {indicators.map((indicator) => {
                const isActive = isChartIndicator(indicator.id) && activeIndicators.includes(indicator.id);

                return (
                  <button
                    key={indicator.id}
                    type="button"
                    className={isActive ? "active" : undefined}
                    disabled={!indicator.isEnabled}
                    onClick={() => onToggleIndicator(indicator)}
                  >
                    <span>
                      <strong>{indicator.label}</strong>
                      <small>{indicator.description}</small>
                    </span>
                    <em>{indicator.isEnabled ? (isActive ? "추가됨" : "추가") : "지원 예정"}</em>
                  </button>
                );
              })}
              {indicators.length === 0 ? <p>검색 결과가 없습니다.</p> : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

const readFavoriteToolIds = (): ChartTool[] => {
  if (typeof window === "undefined") {
    return defaultFavoriteToolIds;
  }

  const savedFavoriteToolIds = window.localStorage.getItem(favoriteStorageKey);

  if (!savedFavoriteToolIds) {
    return defaultFavoriteToolIds;
  }

  try {
    const parsedFavoriteToolIds = JSON.parse(savedFavoriteToolIds);

    if (Array.isArray(parsedFavoriteToolIds)) {
      return parsedFavoriteToolIds.filter((toolId): toolId is ChartTool => typeof toolId === "string");
    }
  } catch {
    window.localStorage.removeItem(favoriteStorageKey);
  }

  return defaultFavoriteToolIds;
};

type DrawingToolMenuProps = {
  group?: DrawingToolGroup;
  favoriteTools: DrawingTool[];
  favoriteToolIds: ChartTool[];
  activeTool: ChartTool;
  isLongPressValueTooltipEnabled: boolean;
  style?: CSSProperties;
  onSelectTool: (toolId: ChartTool) => void;
  onToggleFavorite: (toolId: ChartTool) => void;
  onToggleLongPressValueTooltip: () => void;
  onClose: () => void;
};

function DrawingToolMenu({
  group,
  favoriteTools,
  favoriteToolIds,
  activeTool,
  isLongPressValueTooltipEnabled,
  style,
  onSelectTool,
  onToggleFavorite,
  onToggleLongPressValueTooltip,
  onClose
}: DrawingToolMenuProps) {
  if (!group) {
    return null;
  }

  const sections =
    group.id === "favorites"
      ? [{ title: "즐겨찾기", tools: favoriteTools }]
      : group.sections;

  return (
    <aside className="drawing-tool-menu" style={style} aria-label={`${group.label} 도구 목록`}>
      <button type="button" className="drawing-tool-menu-close" aria-label="도구 메뉴 닫기" onClick={onClose}>
        ‹
      </button>
      {sections.map((section) => (
        <section key={section.title} className="drawing-tool-section">
          <h3>{section.title}</h3>
          {section.tools.length === 0 ? <p>즐겨찾기한 작도 도구가 없습니다.</p> : null}
          {section.tools.map((tool) => (
            <div key={tool.id} className={activeTool === tool.id ? "drawing-tool-row active" : "drawing-tool-row"}>
              <button type="button" className="drawing-tool-select" onClick={() => onSelectTool(tool.id)}>
                <span className="drawing-tool-icon">{tool.icon}</span>
                <span>{tool.label}</span>
                {tool.shortcut ? <small>{tool.shortcut}</small> : null}
              </button>
              {tool.favoriteEnabled ? (() => {
                const isFavorited = favoriteToolIds.includes(tool.id);

                return (
                <button
                  type="button"
                  className={isFavorited ? "drawing-tool-favorite active" : "drawing-tool-favorite"}
                  aria-label={`${tool.label} 즐겨찾기`}
                  aria-pressed={isFavorited}
                  onClick={() => onToggleFavorite(tool.id)}
                >
                  <svg className="drawing-tool-favorite-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 2.8l2.88 5.84 6.45.94-4.67 4.55 1.1 6.43L12 17.53l-5.76 3.03 1.1-6.43-4.67-4.55 6.45-.94L12 2.8z" />
                  </svg>
                </button>
                );
              })() : null}
            </div>
          ))}
        </section>
      ))}
      {group.id === "cursor" ? (
        <div className="cursor-tooltip-toggle">
          <span>길게 눌러 값 툴팁 표시</span>
          <button
            type="button"
            className="cursor-tooltip-switch"
            role="switch"
            aria-checked={isLongPressValueTooltipEnabled}
            onClick={onToggleLongPressValueTooltip}
          >
            <span />
          </button>
        </div>
      ) : null}
    </aside>
  );
}
