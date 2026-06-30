"use client";

import { AiChatPanel } from "@/components/AiChatPanel";
import { AppHeader } from "@/components/AppHeader";
import { ChartWorkspace } from "@/components/ChartWorkspace";
import { PreferencesPanel } from "@/components/PreferencesPanel";
import { ScenarioPanel } from "@/components/ScenarioPanel";
import type { CandleSummary } from "@/lib/types/ai";
import type { ChartDrawing } from "@/lib/types/drawings";
import type { ChartPanelState } from "@/lib/types/market";
import { useChartStore } from "@/store/chartStore";
import { useMemo, useState } from "react";

const createDrawingScopeKey = (panel: ChartPanelState) =>
  `${panel.selectedInstrument.id}|${panel.selectedInterval}`;

export default function Home() {
  const { chartState, multiChartState, selectChart, selectInstrument, setLayout, updateState } = useChartStore();
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [drawingsByScope, setDrawingsByScope] = useState<Record<string, ChartDrawing[]>>({});
  const [candleSummaryByChartId, setCandleSummaryByChartId] = useState<Record<string, CandleSummary>>({});
  const allDrawings = useMemo(() => Object.values(drawingsByScope).flat(), [drawingsByScope]);
  const activeCandleSummary = candleSummaryByChartId[chartState.chartId] ?? null;

  return (
    <div className="app-page">
      <AppHeader onOpenPreferences={() => setIsPreferencesOpen(true)} />
      <main className="app-shell">
        <ChartWorkspace
          multiChartState={multiChartState}
          activeChartState={chartState}
          onSelectChart={selectChart}
          onSelectInstrument={selectInstrument}
          onSetLayout={setLayout}
          onUpdateChartState={updateState}
          onDrawingsChange={(_chartId, panel, drawings) => {
            const scopeKey = createDrawingScopeKey(panel);

            setDrawingsByScope((currentDrawingsByScope) => ({
              ...currentDrawingsByScope,
              [scopeKey]: drawings
            }));
          }}
          onCandleSummaryChange={(chartId, candleSummary) => {
            setCandleSummaryByChartId((currentSummaryByChartId) => ({
              ...currentSummaryByChartId,
              [chartId]: candleSummary
            }));
          }}
        />
        <div className="side-column">
          <AiChatPanel chartState={chartState} candleSummary={activeCandleSummary} drawings={allDrawings} />
          <ScenarioPanel />
        </div>
      </main>
      {isPreferencesOpen ? <PreferencesPanel onClose={() => setIsPreferencesOpen(false)} /> : null}
    </div>
  );
}
