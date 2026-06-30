import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";

const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const chartWorkspaceSource = fs.readFileSync(new URL("./ChartWorkspace.tsx", import.meta.url), "utf8");
const lightweightChartSource = fs.readFileSync(new URL("./LightweightChart.tsx", import.meta.url), "utf8");
const aiChatPanelSource = fs.readFileSync(new URL("./AiChatPanel.tsx", import.meta.url), "utf8");
const homeSource = fs.readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");

describe("chart workspace styles", () => {
  it("작도 도구 메뉴는 왼쪽 도구바 바로 옆의 작은 팝업으로 표시된다", () => {
    assert.match(css, /\.chart-workspace-grid\s*\{[\s\S]*?position:\s*relative/);
    assert.match(css, /\.drawing-tool-menu\s*\{[\s\S]*?left:\s*calc\(var\(--chart-side-toolbar-width\) \+ 8px\)/);
    assert.match(css, /\.drawing-tool-menu\s*\{[\s\S]*?top:\s*var\(--drawing-menu-top,\s*8px\)/);
    assert.match(css, /\.drawing-tool-menu\s*\{[\s\S]*?width:\s*min\(300px,/);
  });

  it("도구 아이콘은 기본 도구를 선택하고 hover 펼침 버튼으로 목록을 연다", () => {
    assert.match(css, /\.chart-side-toolbar-item\s*\{/);
    assert.match(css, /\.chart-side-toolbar-expand\s*\{[\s\S]*?opacity:\s*0/);
    assert.match(css, /\.chart-side-toolbar-item:hover \.chart-side-toolbar-expand\s*\{[\s\S]*?opacity:\s*1/);
    assert.match(chartWorkspaceSource, /getDefaultToolForGroup/);
    assert.match(chartWorkspaceSource, /className="chart-side-toolbar-expand"/);
    assert.match(chartWorkspaceSource, /setOpenToolGroupId\(group\.id\)/);
  });

  it("작도 도구 메뉴 안의 버튼은 전역 버튼 스타일을 덮어쓴다", () => {
    const globalButtonIndex = css.indexOf("button {\n  width: 100%;");
    const menuButtonIndex = css.indexOf(".drawing-tool-menu button,");

    assert.ok(globalButtonIndex > -1);
    assert.ok(menuButtonIndex > globalButtonIndex);
    assert.match(css, /\.drawing-tool-menu button,[\s\S]*?width:\s*auto;/);
    assert.match(css, /\.drawing-tool-menu button,[\s\S]*?background:\s*transparent;/);
  });

  it("커서 값 툴팁과 커서 모양 오버레이 스타일이 있다", () => {
    assert.match(css, /\.cursor-tooltip-toggle\s*\{/);
    assert.match(css, /\.cursor-tooltip-switch\s*\{/);
    assert.match(css, /\.chart-value-tooltip\s*\{/);
    assert.match(css, /\.chart-cursor-marker\s*\{/);
  });

  it("즐겨찾기 도구는 차트 위 플로팅 툴바로 표시된다", () => {
    assert.match(css, /\.favorite-tool-floating-panel\s*\{/);
    assert.match(css, /\.favorite-tool-floating-panel\s*\{[\s\S]*?position:\s*absolute/);
    assert.match(css, /\.favorite-tool-button\s*\{/);
    assert.match(css, /\.favorite-tool-handle\s*\{[\s\S]*?cursor:\s*grab/);
    assert.match(css, /\.favorite-tool-handle\s*\{[\s\S]*?touch-action:\s*none/);
    assert.match(chartWorkspaceSource, /createFloatingPanelDragPosition/);
    assert.match(chartWorkspaceSource, /onPointerDown=\{handleDragStart\}/);
    assert.match(css, /\.drawing-tool-favorite\s*\{[\s\S]*?justify-self:\s*center/);
    assert.match(css, /\.drawing-tool-favorite-icon\s*\{[\s\S]*?width:\s*22px/);
    assert.match(css, /\.drawing-tool-favorite\.active \.drawing-tool-favorite-icon path\s*\{[\s\S]*?fill:\s*currentColor/);
  });

  it("즐겨찾기 도구는 hydration 이후에 브라우저 저장 값을 읽는다", () => {
    assert.match(chartWorkspaceSource, /useState<ChartTool\[\]>\(defaultFavoriteToolIds\)/);
    assert.match(chartWorkspaceSource, /setHasLoadedFavoriteTools\(true\)/);
    assert.match(chartWorkspaceSource, /if \(!hasLoadedFavoriteTools\)/);
  });

  it("지표 버튼은 내용 크기에 맞고 선택 지표 칩을 옆에 나열하지 않는다", () => {
    assert.match(css, /\.indicator-launcher\s*\{[\s\S]*?flex:\s*0 0 auto/);
    assert.match(css, /\.indicator-launcher > button\s*\{[\s\S]*?width:\s*auto/);
    assert.doesNotMatch(chartWorkspaceSource, /active-indicator-list/);
  });

  it("보조 지표 페인 조작 아이콘은 보조 지표 페인 hover 시에만 보인다", () => {
    assert.match(css, /\.indicator-pane-controls\s*\{[\s\S]*?opacity:\s*0/);
    assert.match(css, /\.indicator-pane-hover-zone:hover \.indicator-pane-controls\s*\{[\s\S]*?opacity:\s*1/);
    assert.doesNotMatch(css, /\.chart-canvas-area:hover \.indicator-pane-controls\s*\{/);
    assert.match(chartWorkspaceSource, /aria-label="보조 지표 페인 조작"/);
    assert.match(chartWorkspaceSource, /indicator-pane-hover-zone/);
    assert.match(chartWorkspaceSource, /createIndicatorPaneZoneStyle/);
    assert.match(chartWorkspaceSource, /panelIndicators\.map/);
    assert.match(chartWorkspaceSource, /aria-label=\{`\$\{getIndicatorLabel\(indicator\)\} 페인 조작 영역`\}/);
    assert.match(chartWorkspaceSource, /applyIndicatorPaneAction/);
    assert.match(chartWorkspaceSource, /onClick=\{\(\) => onAction\(control\.action,\s*indicator\)\}/);
    assert.match(css, /\.indicator-pane-hover-zone\s*\{[\s\S]*?height:\s*var\(--indicator-pane-height\)/);
    assert.match(css, /\.indicator-pane-controls\s*\{[\s\S]*?top:\s*6px/);
    assert.match(css, /\.indicator-pane-controls\s*\{[\s\S]*?right:\s*72px/);
  });

  it("보조 지표 상태는 전역 state가 아니라 차트 패널 상태를 사용한다", () => {
    assert.doesNotMatch(chartWorkspaceSource, /useState<ChartIndicator\[\]>\(\["volume", "rsi"\]\)/);
    assert.match(chartWorkspaceSource, /panel\.selectedIndicators/);
    assert.doesNotMatch(chartWorkspaceSource, /activeIndicators\.join\("-"\)/);
  });

  it("차트는 작도 저장소와 streamingRouter를 사용한다", () => {
    assert.match(lightweightChartSource, /fetchDrawingsForChart/);
    assert.match(lightweightChartSource, /saveDrawingForChart/);
    assert.match(lightweightChartSource, /streamingRouter\.subscribeOHLCV/);
    assert.doesNotMatch(lightweightChartSource, /window\.setInterval\(loadCandles/);
  });

  it("AI 패널은 실제 차트 작도와 캔들 요약을 받는다", () => {
    assert.match(homeSource, /drawingsByScope/);
    assert.match(homeSource, /candleSummaryByChartId/);
    assert.match(chartWorkspaceSource, /onDrawingsChange/);
    assert.match(chartWorkspaceSource, /onCandleSummaryChange/);
    assert.match(aiChatPanelSource, /drawings\s*\n/);
    assert.match(aiChatPanelSource, /candleSummary\s*,/);
    assert.doesNotMatch(aiChatPanelSource, /drawings:\s*\[\]/);
    assert.doesNotMatch(aiChatPanelSource, /candleSummary:\s*null/);
  });

  it("작도 생성 알림은 setDrawings updater 내부에서 부모 state를 갱신하지 않는다", () => {
    assert.doesNotMatch(lightweightChartSource, /setDrawings\(\(currentDrawings\)[\s\S]*?onDrawingCreatedRef\.current/);
    assert.match(lightweightChartSource, /drawingsRef\.current/);
  });

  it("선택된 작도는 핸들을 표시하고 드래그 수정 후 같은 저장소에 저장한다", () => {
    assert.match(lightweightChartSource, /selectedDrawingId\?: string \| null/);
    assert.match(chartWorkspaceSource, /selectedDrawingId=\{panel\.selectedDrawingId\}/);
    assert.match(chartWorkspaceSource, /onDrawingSelected=\{\(drawingId\) => onUpdateChartState/);
    assert.match(lightweightChartSource, /DrawingSelectionHandles/);
    assert.match(lightweightChartSource, /updateDrawingPoint/);
    assert.match(lightweightChartSource, /persistDrawing\(updatedDrawing\)/);
    assert.match(css, /\.drawing-handle\s*\{[\s\S]*?cursor:\s*grab/);
    assert.match(css, /\.selected-drawing \.drawing-line/);
  });

  it("선택된 작도 본체를 드래그하면 도형 전체 위치를 옮길 수 있다", () => {
    assert.match(lightweightChartSource, /moveDrawing/);
    assert.match(lightweightChartSource, /draggingDrawingRef/);
    assert.match(lightweightChartSource, /handleSelectedDrawingPointerDown/);
    assert.match(lightweightChartSource, /moveDrawing\(/);
    assert.match(css, /\.selected-drawing\s*\{[\s\S]*?pointer-events:\s*auto/);
    assert.match(css, /\.drawing-move-hit-area\s*\{[\s\S]*?cursor:\s*move/);
  });

  it("RSI 30/70 기준선은 중복 라벨과 흰색 가격 박스를 만들지 않는다", () => {
    assert.match(lightweightChartSource, /rsiSeries\.createPriceLine\(\{[\s\S]*?price:\s*70,[\s\S]*?axisLabelVisible:\s*false/);
    assert.match(lightweightChartSource, /rsiSeries\.createPriceLine\(\{[\s\S]*?price:\s*30,[\s\S]*?axisLabelVisible:\s*false/);
    assert.doesNotMatch(lightweightChartSource, /title:\s*"70"/);
    assert.doesNotMatch(lightweightChartSource, /title:\s*"30"/);
  });

  it("작도 초안은 마우스 위치를 따라가고 레이는 실제 차트 폭 기준으로 연장된다", () => {
    assert.match(lightweightChartSource, /draftPreviewPoint/);
    assert.match(lightweightChartSource, /setDraftPreviewPoint/);
    assert.match(lightweightChartSource, /updateDraftPreviewFromPointer/);
    assert.match(lightweightChartSource, /onPointerMoveCapture=\{handleChartPointerMove\}/);
    assert.match(lightweightChartSource, /createPreviewDrawing/);
    assert.match(lightweightChartSource, /getRayEndpoint/);
    assert.match(lightweightChartSource, /viewport=\{chartViewport\}/);
    assert.match(css, /\.drawing-draft \.drawing-line/);
  });

  it("평행 채널은 고정 폭이 아니라 세 번째 점 기준으로 렌더링한다", () => {
    assert.match(lightweightChartSource, /getParallelChannelGeometry/);
    assert.match(lightweightChartSource, /const rawChannelPoint = drawing\.points\[2\]/);
    assert.doesNotMatch(lightweightChartSource, /const offset = drawing\.type\.includes\("Channel"\)/);
  });

  it("선택 작도 편집 툴바는 스타일, 잠금, 알림, 삭제, 복제, 복사, 숨김, 인터벌 가시성을 제공한다", () => {
    assert.match(lightweightChartSource, /selected-drawing-toolbar/);
    assert.match(lightweightChartSource, /선 색/);
    assert.match(lightweightChartSource, /텍스트 색/);
    assert.match(lightweightChartSource, /선 굵기/);
    assert.match(lightweightChartSource, /선 종류/);
    assert.match(lightweightChartSource, /설정/);
    assert.match(lightweightChartSource, /잠금/);
    assert.match(lightweightChartSource, /얼러트/);
    assert.match(lightweightChartSource, /삭제/);
    assert.match(lightweightChartSource, /클론/);
    assert.match(lightweightChartSource, /카피/);
    assert.match(lightweightChartSource, /감추기/);
    assert.match(lightweightChartSource, /인터벌 가시성/);
    assert.match(css, /\.selected-drawing-toolbar\s*\{/);
  });
});
