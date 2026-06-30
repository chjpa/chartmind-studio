import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { applyIndicatorPaneAction, createIndicatorPaneZoneStyle, reorderIndicatorPane } from "./indicatorPane.ts";

describe("indicatorPane", () => {
  it("페인 위/아래 이동은 보조 지표 순서를 바꾼다", () => {
    assert.deepEqual(reorderIndicatorPane(["volume", "rsi"], "up"), ["rsi", "volume"]);
    assert.deepEqual(reorderIndicatorPane(["volume", "rsi"], "down"), ["rsi", "volume"]);
  });

  it("페인 조작 액션은 지표 목록과 표시 모드를 갱신한다", () => {
    assert.deepEqual(
      applyIndicatorPaneAction({ action: "collapse", indicators: ["volume", "rsi"], mode: "normal" }),
      { indicators: ["volume", "rsi"], mode: "collapsed" }
    );
    assert.deepEqual(
      applyIndicatorPaneAction({ action: "maximize", indicators: ["volume"], mode: "collapsed" }),
      { indicators: ["volume"], mode: "maximized" }
    );
    assert.deepEqual(
      applyIndicatorPaneAction({ action: "restore", indicators: ["volume"], mode: "maximized" }),
      { indicators: ["volume"], mode: "normal" }
    );
    assert.deepEqual(
      applyIndicatorPaneAction({ action: "remove", indicators: ["volume", "rsi"], mode: "maximized" }),
      { indicators: [], mode: "normal" }
    );
  });

  it("특정 보조 지표 페인 조작은 선택한 지표에만 적용된다", () => {
    assert.deepEqual(
      applyIndicatorPaneAction({ action: "remove", indicators: ["volume", "rsi"], indicator: "volume", mode: "normal" }),
      { indicators: ["rsi"], mode: "normal" }
    );
    assert.deepEqual(
      applyIndicatorPaneAction({ action: "moveUp", indicators: ["volume", "rsi"], indicator: "rsi", mode: "normal" }),
      { indicators: ["rsi", "volume"], mode: "normal" }
    );
    assert.deepEqual(
      applyIndicatorPaneAction({ action: "moveDown", indicators: ["volume", "rsi"], indicator: "volume", mode: "normal" }),
      { indicators: ["rsi", "volume"], mode: "normal" }
    );
  });

  it("보조 지표별 hover 영역은 차트 아래쪽 지표 페인 안에서 순서대로 나뉜다", () => {
    assert.deepEqual(createIndicatorPaneZoneStyle({ index: 0, count: 2, mode: "normal" }), {
      top: "72%",
      height: "14%"
    });
    assert.deepEqual(createIndicatorPaneZoneStyle({ index: 1, count: 2, mode: "normal" }), {
      top: "86%",
      height: "14%"
    });
    assert.deepEqual(createIndicatorPaneZoneStyle({ index: 0, count: 1, mode: "collapsed" }), {
      top: "92%",
      height: "8%"
    });
  });
});
