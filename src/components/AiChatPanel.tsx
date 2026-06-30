"use client";

import type { ChartState } from "@/lib/types/market";
import { buildChartContext } from "@/lib/ai/chartContext";
import type { AiChatMessage, CandleSummary, ChatResponsePayload } from "@/lib/types/ai";
import type { ChartDrawing } from "@/lib/types/drawings";
import { useState } from "react";

type AiChatPanelProps = {
  chartState: ChartState;
  candleSummary: CandleSummary;
  drawings: ChartDrawing[];
};

export function AiChatPanel({ chartState, candleSummary, drawings }: AiChatPanelProps) {
  const [userMessage, setUserMessage] = useState("");
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const chartContext = buildChartContext({
    chartState,
    candleSummary,
    drawings
  });
  const realtimeText =
    chartContext.capabilities.realtimeOHLCV === "websocket"
      ? "빠른 실시간 갱신"
      : chartContext.capabilities.realtimeOHLCV === "polling"
        ? "주기적 갱신"
      : "미지원";
  const currentDrawingCount = chartContext.userDrawings.length + chartContext.engineDrawings.length;

  const sendMessage = async () => {
    const trimmedMessage = userMessage.trim();

    if (!trimmedMessage || isSending) {
      return;
    }

    const nextUserMessage: AiChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmedMessage,
      createdAt: new Date().toISOString()
    };

    setMessages((currentMessages) => [...currentMessages, nextUserMessage]);
    setUserMessage("");
    setErrorMessage(null);
    setIsSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          userMessage: trimmedMessage,
          instrumentId: chartContext.instrumentId,
          exchange: chartContext.exchange,
          marketType: chartContext.marketType,
          displaySymbol: chartContext.displaySymbol,
          interval: chartContext.interval,
          currentPrice: chartContext.currentPrice,
          selectedDrawingId: chartContext.selectedDrawingId,
          drawings,
          candleSummary: chartContext.candleSummary,
          capabilities: chartContext.capabilities,
          analysisResult: null,
          derivativesContext: chartContext.derivativesContext
        })
      });
      const payload = await response.json() as ChatResponsePayload | { error?: string };

      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload && payload.error ? payload.error : "AI 응답을 받지 못했습니다.");
      }

      const chatResponse = payload as ChatResponsePayload;
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: chatResponse.assistantMessage,
          createdAt: new Date().toISOString()
        }
      ]);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "AI 응답을 받지 못했습니다.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <aside className="workspace-panel ai-panel" aria-labelledby="ai-chat-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">AI</p>
          <h2 id="ai-chat-title">AI 채팅 패널</h2>
        </div>
      </div>

      <div className="chat-placeholder">
        <p>현재 차트 컨텍스트</p>
        <span>
          현재 {chartContext.availableMarketInfo.instrumentIdentity} {chartContext.interval} 상태를 이후 AI 요청에
          전달합니다. 차트 고유 기준은 내부에서 안전하게 구분합니다. 실시간: {realtimeText}, 펀딩비:{" "}
          {chartContext.capabilities.fundingRate ? "지원" : "지원 예정"}, 미결제약정:{" "}
          {chartContext.capabilities.openInterest ? "지원" : "미지원"}, 작도: {currentDrawingCount}개
        </span>
      </div>

      <div className="chat-message-list" aria-label="AI 대화 내용">
        {messages.length === 0 ? <p>현재 차트 기준으로 질문을 입력해봐.</p> : null}
        {messages.map((message) => (
          <article key={message.id} className={`chat-message ${message.role}`}>
            <span>{message.role === "user" ? "주인님" : "AI"}</span>
            <p>{message.content}</p>
          </article>
        ))}
      </div>

      {errorMessage ? <p className="chat-error" role="alert">{errorMessage}</p> : null}

      <label className="chat-input-label" htmlFor="chat-input">
        메시지
      </label>
      <textarea
        id="chat-input"
        value={userMessage}
        placeholder="이 차트 기준으로 롱/숏 시나리오를 물어보세요."
        onChange={(event) => setUserMessage(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            void sendMessage();
          }
        }}
      />
      <button type="button" disabled={isSending || userMessage.trim().length === 0} onClick={() => void sendMessage()}>
        {isSending ? "전송 중" : "전송"}
      </button>
    </aside>
  );
}
