import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createFloatingPanelDragPosition } from "./floatingPanel.ts";

describe("floatingPanel", () => {
  it("포인터 위치와 드래그 시작 오프셋으로 차트 안의 플로팅 위치를 계산한다", () => {
    assert.deepEqual(
      createFloatingPanelDragPosition({
        pointer: { clientX: 300, clientY: 160 },
        containerRect: { left: 100, top: 50, width: 600, height: 400 },
        panelSize: { width: 180, height: 44 },
        dragOffset: { x: 20, y: 12 }
      }),
      { x: 180, y: 98 }
    );
  });

  it("플로팅 패널이 차트 영역 밖으로 완전히 밀려나지 않게 제한한다", () => {
    assert.deepEqual(
      createFloatingPanelDragPosition({
        pointer: { clientX: 40, clientY: 20 },
        containerRect: { left: 100, top: 50, width: 300, height: 200 },
        panelSize: { width: 180, height: 44 },
        dragOffset: { x: 20, y: 12 }
      }),
      { x: 8, y: 8 }
    );
    assert.deepEqual(
      createFloatingPanelDragPosition({
        pointer: { clientX: 900, clientY: 400 },
        containerRect: { left: 100, top: 50, width: 300, height: 200 },
        panelSize: { width: 180, height: 44 },
        dragOffset: { x: 20, y: 12 }
      }),
      { x: 112, y: 148 }
    );
  });
});
