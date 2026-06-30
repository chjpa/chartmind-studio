"use client";

import { useMemo, useState } from "react";
import type { ChartState, ChartStateUpdate, ExchangeId, Instrument, MarketType } from "@/lib/types/market";
import { formatTradingViewLikeSymbol, formatTradingViewMarketKind } from "@/lib/tradingview/symbolMapper";
import {
  formatRealtimeOHLCVCapability,
  getInstrumentCapabilities,
  getIntervalCapabilities,
  getUnsupportedIntervalMessage,
  isIntervalSupported
} from "@/lib/market/exchangeCapabilities";
import {
  getExchangeOption,
  getInstruments,
  providerNotImplementedMessage
} from "@/lib/market/exchangeRegistry";
import { internalIntervals, intervalLabels, type InternalInterval } from "@/lib/market/timeframeMapper";

type MarketSelectorProps = {
  chartState: ChartState;
  onSelectInstrument: (instrument: Instrument) => void;
  onUpdateChartState: (update: ChartStateUpdate) => void;
};

const formatUserNotice = (message: string) =>
  message.replaceAll("provider", "연결").replaceAll("Provider", "연결").replaceAll("fallback", "기본 안내");

const marketFilters: Array<{ id: "all" | MarketType; label: string }> = [
  { id: "all", label: "전체" },
  { id: "spot", label: "현물" },
  { id: "linear_perp", label: "무기한" },
  { id: "inverse_perp", label: "코인 선물" },
  { id: "dated_future", label: "만기 선물" }
];

const formatExchangeLabel = (exchange: ExchangeId) => getExchangeOption(exchange)?.label ?? exchange;
const formatMarketLabel = (instrument: Pick<Instrument, "marketType">) => formatTradingViewMarketKind(instrument);

export function MarketSelector({ chartState, onSelectInstrument, onUpdateChartState }: MarketSelectorProps) {
  const [symbolQuery, setSymbolQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [marketFilter, setMarketFilter] = useState<"all" | MarketType>("all");
  const selectedExchangeOption = getExchangeOption(chartState.selectedExchange);
  const isProviderEnabled = selectedExchangeOption?.isProviderEnabled ?? false;
  const intervalCapabilities = getIntervalCapabilities(
    chartState.selectedInstrument.exchange,
    chartState.selectedInstrument.marketType
  );
  const instrumentCapabilities = getInstrumentCapabilities(chartState.selectedInstrument);
  const supportedIntervalSet = new Set(intervalCapabilities.map((capability) => capability.interval));
  const isSelectedIntervalSupported = isIntervalSupported(chartState.selectedInstrument, chartState.selectedInterval);
  const matchingInstruments = useMemo(
    () =>
      getInstruments({
        marketType: marketFilter === "all" ? undefined : marketFilter,
        query: symbolQuery
      }),
    [marketFilter, symbolQuery]
  );

  const handleIntervalChange = (interval: InternalInterval) => {
    if (!isIntervalSupported(chartState.selectedInstrument, interval)) {
      return;
    }

    onUpdateChartState({ selectedInterval: interval });
  };

  return (
    <section className="market-selector" aria-label="시장 선택">
      <div className="symbol-picker">
        <span>심볼</span>
        <button type="button" onClick={() => setIsSearchOpen(true)}>
          <strong>{formatTradingViewLikeSymbol(chartState.selectedInstrument)}</strong>
          <small>
            {formatExchangeLabel(chartState.selectedExchange)} · {formatMarketLabel(chartState.selectedInstrument)}
          </small>
        </button>
      </div>

      <label>
        <span>인터벌</span>
        <select
          value={chartState.selectedInterval}
          onChange={(event) => handleIntervalChange(event.target.value as InternalInterval)}
        >
          {internalIntervals.map((interval) => (
            <option
              key={interval}
              value={interval}
              disabled={!supportedIntervalSet.has(interval)}
            >
              {intervalLabels[interval]}
            </option>
          ))}
        </select>
      </label>

      {!isProviderEnabled ? (
        <p className="provider-notice">
          {formatUserNotice(selectedExchangeOption?.disabledReason ?? providerNotImplementedMessage)}
        </p>
      ) : null}

      {!isSelectedIntervalSupported ? (
        <p className="provider-notice">
          {formatUserNotice(getUnsupportedIntervalMessage(chartState.selectedInstrument, chartState.selectedInterval))}
        </p>
      ) : null}

      <div className="selected-instrument">
        <span>선택한 종목</span>
        <strong>
          {formatTradingViewLikeSymbol(chartState.selectedInstrument)} · {formatExchangeLabel(chartState.selectedExchange)} ·{" "}
          {formatMarketLabel(chartState.selectedInstrument)}
        </strong>
      </div>

      <div className="capability-panel" aria-label="현재 종목 데이터 지원 범위">
        <span>데이터 지원 범위</span>
        <dl>
          <div>
            <dt>과거 캔들</dt>
            <dd>{instrumentCapabilities.historicalOHLCV ? "지원" : "미지원"}</dd>
          </div>
          <div>
            <dt>실시간</dt>
            <dd>{formatRealtimeOHLCVCapability(instrumentCapabilities.realtimeOHLCV)}</dd>
          </div>
          <div>
            <dt>호가창</dt>
            <dd>{instrumentCapabilities.orderbook ? "지원" : "미지원"}</dd>
          </div>
          <div>
            <dt>체결</dt>
            <dd>{instrumentCapabilities.trades ? "지원" : "미지원"}</dd>
          </div>
          <div>
            <dt>펀딩비</dt>
            <dd>{instrumentCapabilities.fundingRate ? "지원" : "지원 예정"}</dd>
          </div>
          <div>
            <dt>미결제약정</dt>
            <dd>{instrumentCapabilities.openInterest ? "지원" : "미지원"}</dd>
          </div>
        </dl>
      </div>

      {isSearchOpen ? (
        <div className="symbol-search-backdrop" role="presentation">
          <section className="symbol-search-dialog" role="dialog" aria-modal="true" aria-labelledby="symbol-search-title">
            <div className="symbol-search-header">
              <h2 id="symbol-search-title">심볼 찾기</h2>
              <button type="button" aria-label="닫기" onClick={() => setIsSearchOpen(false)}>
                ×
              </button>
            </div>

            <label className="symbol-search-input">
              <span>검색어</span>
              <input
                autoFocus
                type="search"
                value={symbolQuery}
                onChange={(event) => setSymbolQuery(event.target.value)}
                placeholder="BTCUSDT, BTC/USDT, Binance, 선물"
              />
            </label>

            <div className="symbol-search-filters" aria-label="시장 필터">
              {marketFilters.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  className={marketFilter === filter.id ? "active" : undefined}
                  onClick={() => setMarketFilter(filter.id)}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="symbol-search-results" aria-label="심볼 검색 결과">
              {matchingInstruments.map((instrument) => (
                <button
                  key={instrument.id}
                  type="button"
                  className={instrument.id === chartState.selectedInstrument.id ? "selected" : undefined}
                  onClick={() => {
                    onSelectInstrument(instrument);
                    setIsSearchOpen(false);
                  }}
                >
                  <strong>{formatTradingViewLikeSymbol(instrument)}</strong>
                  <span>{instrument.description}</span>
                  <small>
                    {formatExchangeLabel(instrument.exchange)} · {formatMarketLabel(instrument)}
                  </small>
                </button>
              ))}
              {matchingInstruments.length === 0 ? <p>검색 결과가 없습니다.</p> : null}
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}
