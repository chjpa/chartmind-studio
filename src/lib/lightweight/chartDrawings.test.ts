import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyDrawingClick,
  createPreviewDrawing,
  createDrawingId,
  findNearestDrawing,
  getParallelChannelGeometry,
  getRayEndpoint,
  estimatePreviewTime,
  cloneDrawing,
  moveDrawing,
  removeDrawingById,
  shouldReturnToDefaultTool,
  updateDrawingStyle,
  updateDrawingPoint,
  type ChartTool
} from "./chartDrawings.ts";
import { allDrawingTools } from "./drawingTools.ts";

const point = (time: number, price: number, x = time / 10, y = price / 10) => ({ time, price, x, y });

describe("chartDrawings", () => {
  it("추세선은 두 번 클릭하면 선 하나를 만든다", () => {
    const first = applyDrawingClick({
      tool: "trendline",
      drawings: [],
      draft: null,
      point: point(1000, 100)
    });
    const second = applyDrawingClick({
      tool: "trendline",
      drawings: first.drawings,
      draft: first.draft,
      point: point(2000, 110)
    });

    assert.equal(first.drawings.length, 0);
    assert.equal(first.draft?.type, "trendline");
    assert.equal(second.drawings.length, 1);
    assert.equal(second.drawings[0]?.type, "trendline");
    assert.equal(second.draft, null);
  });

  it("수평선은 한 번 클릭하면 가격선을 만든다", () => {
    const result = applyDrawingClick({
      tool: "horizontal",
      drawings: [],
      draft: null,
      point: point(1000, 101.5)
    });

    assert.equal(result.drawings.length, 1);
    assert.equal(result.drawings[0]?.type, "horizontal");
    assert.equal(result.drawings[0]?.points[0]?.price, 101.5);
  });

  it("수직선은 한 번 클릭하면 시간선을 만든다", () => {
    const result = applyDrawingClick({
      tool: "vertical",
      drawings: [],
      draft: null,
      point: point(1000, 101.5)
    });

    assert.equal(result.drawings.length, 1);
    assert.equal(result.drawings[0]?.type, "vertical");
    assert.equal(result.drawings[0]?.points[0]?.time, 1000);
  });

  it("사각형과 가격 범위는 두 번 클릭하면 영역 도형을 만든다", () => {
    for (const tool of ["rectangle", "priceRange"] satisfies ChartTool[]) {
      const first = applyDrawingClick({
        tool,
        drawings: [],
        draft: null,
        point: point(1000, 100)
      });
      const second = applyDrawingClick({
        tool,
        drawings: first.drawings,
        draft: first.draft,
        point: point(2000, 120)
      });

      assert.equal(second.drawings.length, 1);
      assert.equal(second.drawings[0]?.type, tool);
      assert.equal(second.drawings[0]?.points.length, 2);
    }
  });

  it("피보나치는 두 번 클릭하면 되돌림 묶음을 만든다", () => {
    const first = applyDrawingClick({
      tool: "fibonacciRetracement",
      drawings: [],
      draft: null,
      point: point(1000, 100)
    });
    const second = applyDrawingClick({
      tool: "fibonacciRetracement",
      drawings: first.drawings,
      draft: first.draft,
      point: point(2000, 120)
    });

    assert.equal(second.drawings.length, 1);
    assert.equal(second.drawings[0]?.type, "fibonacciRetracement");
    assert.deepEqual(second.drawings[0]?.levels, [0, 0.382, 0.5, 0.618, 1]);
  });

  it("측정 도구는 두 번 클릭으로 기본 도형을 만든다", () => {
    for (const tool of ["longPosition", "datePriceRange"] satisfies ChartTool[]) {
      const first = applyDrawingClick({
        tool,
        drawings: [],
        draft: null,
        point: point(1000, 100)
      });
      const second = applyDrawingClick({
        tool,
        drawings: first.drawings,
        draft: first.draft,
        point: point(2000, 110)
      });

      assert.equal(second.drawings.length, 1);
      assert.equal(second.drawings[0]?.type, tool);
    }
  });

  it("평행 채널은 기준선 두 점 이후 세 번째 점으로 폭을 확정한다", () => {
    const first = applyDrawingClick({
      tool: "parallelChannel",
      drawings: [],
      draft: null,
      point: point(1000, 100, 100, 100)
    });
    const second = applyDrawingClick({
      tool: "parallelChannel",
      drawings: first.drawings,
      draft: first.draft,
      point: point(2000, 110, 220, 140)
    });
    const third = applyDrawingClick({
      tool: "parallelChannel",
      drawings: second.drawings,
      draft: second.draft,
      point: point(2100, 120, 210, 190)
    });

    assert.equal(first.drawings.length, 0);
    assert.equal(first.draft?.points.length, 1);
    assert.equal(second.drawings.length, 0);
    assert.equal(second.draft?.points.length, 2);
    assert.equal(third.drawings.length, 1);
    assert.equal(third.drawings[0]?.type, "parallelChannel");
    assert.equal(third.drawings[0]?.points.length, 3);
    assert.equal(third.draft, null);
  });

  it("텍스트와 아이콘 도구는 한 번 클릭으로 라벨 도형을 만든다", () => {
    const result = applyDrawingClick({
      tool: "emojiRocket",
      drawings: [],
      draft: null,
      point: point(1000, 100)
    });

    assert.equal(result.drawings.length, 1);
    assert.equal(result.drawings[0]?.type, "emojiRocket");
    assert.equal(result.drawings[0]?.label, "🚀");
  });

  it("커서 계열과 비교 도구는 클릭으로 도형을 만들지 않는다", () => {
    for (const tool of ["cursor", "cursorDot", "cursorArrow", "cursorDemo", "eraser", "compare", "lockDrawings"] satisfies ChartTool[]) {
      const result = applyDrawingClick({
        tool,
        drawings: [],
        draft: null,
        point: point(1000, 100)
      });

      assert.deepEqual(result, { drawings: [], draft: null });
    }
  });

  it("지우개는 클릭 위치에서 가장 가까운 도형을 삭제한다", () => {
    const drawings = [
      { id: "near-line", type: "trendline", points: [point(1000, 100, 10, 10), point(2000, 110, 20, 20)] },
      { id: "far-line", type: "trendline", points: [point(9000, 900, 900, 900), point(9500, 950, 950, 950)] }
    ];
    const result = applyDrawingClick({
      tool: "eraser",
      drawings,
      draft: null,
      point: point(1010, 101, 11, 11)
    });

    assert.deepEqual(result.drawings.map((drawing) => drawing.id), ["far-line"]);
  });

  it("전체 삭제 도구는 현재 차트의 도형을 모두 삭제한다", () => {
    const result = applyDrawingClick({
      tool: "deleteDrawings",
      drawings: [
        { id: "line", type: "trendline", points: [point(1000, 100), point(2000, 110)] },
        { id: "box", type: "rectangle", points: [point(1000, 100), point(2000, 110)] }
      ],
      draft: null,
      point: point(1000, 100)
    });

    assert.deepEqual(result, { drawings: [], draft: null });
  });

  it("여러 점이 필요한 도구는 필요한 클릭 수가 채워지면 완성된다", () => {
    const pattern = clickTool("xabcdPattern", 5);
    const triangle = clickTool("triangle", 3);

    assert.equal(pattern.drawings.length, 1);
    assert.equal(pattern.drawings[0]?.points.length, 5);
    assert.equal(triangle.drawings.length, 1);
    assert.equal(triangle.drawings[0]?.points.length, 3);
  });

  it("도구별 필요한 클릭 수를 너무 빨리 완료하지 않는다", () => {
    assert.equal(clickTool("pitchfork", 2).draft?.points.length, 2);
    assert.equal(clickTool("pitchfork", 3).drawings[0]?.points.length, 3);
    assert.equal(clickTool("trendBasedFibExtension", 2).draft?.points.length, 2);
    assert.equal(clickTool("trendBasedFibExtension", 3).drawings[0]?.points.length, 3);
    assert.equal(clickTool("abcdPattern", 3).draft?.points.length, 3);
    assert.equal(clickTool("abcdPattern", 4).drawings[0]?.points.length, 4);
    assert.equal(clickTool("anchoredVwap", 1).drawings[0]?.points.length, 1);
  });

  it("도구 목록의 그리기 도구는 제한된 클릭 안에서 실제 도형을 만든다", () => {
    const controlTools = new Set([
      "cursor",
      "cursorDot",
      "cursorArrow",
      "cursorDemo",
      "eraser",
      "compare",
      "lockDrawings",
      "hideDrawings",
      "hideIndicators",
      "hideAll",
      "deleteDrawings",
      "weakMagnet",
      "strongMagnet",
      "zoom"
    ]);

    for (const drawingTool of allDrawingTools.filter((item) => !controlTools.has(item.id))) {
      const result = clickTool(drawingTool.id, 7);
      assert.equal(result.drawings.length, 1, `${drawingTool.label} 도구가 도형을 만들어야 합니다.`);
      assert.equal(result.drawings[0]?.type, drawingTool.id);
      assert.equal(result.draft, null);
    }
  });

  it("도형이 완성된 뒤에는 기본 커서 도구로 돌아가야 한다", () => {
    const first = applyDrawingClick({
      tool: "trendline",
      drawings: [],
      draft: null,
      point: point(1000, 100)
    });
    const second = applyDrawingClick({
      tool: "trendline",
      drawings: first.drawings,
      draft: first.draft,
      point: point(2000, 110)
    });
    const horizontal = applyDrawingClick({
      tool: "horizontal",
      drawings: [],
      draft: null,
      point: point(1000, 101.5)
    });
    const cursor = applyDrawingClick({
      tool: "cursor",
      drawings: [],
      draft: null,
      point: point(1000, 101.5)
    });

    assert.equal(shouldReturnToDefaultTool({ tool: "trendline", previousDrawingCount: 0, result: first }), false);
    assert.equal(shouldReturnToDefaultTool({ tool: "trendline", previousDrawingCount: 0, result: second }), true);
    assert.equal(shouldReturnToDefaultTool({ tool: "horizontal", previousDrawingCount: 0, result: horizontal }), true);
    assert.equal(shouldReturnToDefaultTool({ tool: "cursor", previousDrawingCount: 0, result: cursor }), false);
  });

  it("지우개와 전체 삭제를 사용한 뒤에도 기본 커서 도구로 돌아간다", () => {
    const eraserResult = applyDrawingClick({
      tool: "eraser",
      drawings: [{ id: "line", type: "trendline", points: [point(1000, 100), point(2000, 110)] }],
      draft: null,
      point: point(1000, 100)
    });
    const deleteResult = applyDrawingClick({
      tool: "deleteDrawings",
      drawings: [{ id: "line", type: "trendline", points: [point(1000, 100), point(2000, 110)] }],
      draft: null,
      point: point(1000, 100)
    });

    assert.equal(shouldReturnToDefaultTool({ tool: "eraser", previousDrawingCount: 1, result: eraserResult }), true);
    assert.equal(shouldReturnToDefaultTool({ tool: "deleteDrawings", previousDrawingCount: 1, result: deleteResult }), true);
  });

  it("커서 선택은 클릭 위치와 가까운 도형만 찾는다", () => {
    const drawings = [
      { id: "near-line", type: "trendline", points: [point(1000, 100, 10, 10), point(2000, 110, 40, 40)] },
      { id: "far-line", type: "trendline", points: [point(9000, 900, 900, 900), point(9500, 950, 950, 950)] }
    ];

    assert.equal(findNearestDrawing(drawings, point(1010, 101, 22, 22))?.id, "near-line");
    assert.equal(findNearestDrawing(drawings, point(1010, 101, 500, 500)), null);
  });

  it("핸들 드래그는 선택한 도형의 특정 점만 교체한다", () => {
    const drawings = [
      { id: "line", type: "trendline", points: [point(1000, 100, 10, 10), point(2000, 110, 20, 20)] },
      { id: "box", type: "rectangle", points: [point(3000, 120, 30, 30), point(4000, 130, 40, 40)] }
    ];
    const nextPoint = point(2500, 115, 25, 25);
    const updated = updateDrawingPoint(drawings, "line", 1, nextPoint);

    assert.deepEqual(updated[0]?.points, [point(1000, 100, 10, 10), nextPoint]);
    assert.deepEqual(updated[1], drawings[1]);
    assert.notEqual(updated, drawings);
  });

  it("선택한 작도 전체를 드래그하면 모든 지점이 같은 차이만큼 이동한다", () => {
    const drawings = [
      { id: "line", type: "trendline", points: [point(1000, 100, 10, 10), point(2000, 110, 20, 20)] },
      { id: "box", type: "rectangle", points: [point(3000, 120, 30, 30), point(4000, 130, 40, 40)] }
    ];
    const updated = moveDrawing(drawings, "line", {
      timeDelta: 60,
      priceDelta: 5,
      xDelta: 12,
      yDelta: -8
    });

    assert.deepEqual(updated[0]?.points, [
      point(1060, 105, 22, 2),
      point(2060, 115, 32, 12)
    ]);
    assert.deepEqual(updated[1], drawings[1]);
    assert.notEqual(updated, drawings);
  });

  it("작도 초안은 첫 지점과 현재 마우스 지점을 함께 보여준다", () => {
    const firstPoint = point(1000, 100, 10, 10);
    const previewPoint = point(2000, 110, 40, 40);
    const preview = createPreviewDrawing({ type: "trendline", points: [firstPoint] }, previewPoint);

    assert.equal(preview.type, "trendline");
    assert.deepEqual(preview.points, [firstPoint, previewPoint]);
    assert.equal(preview.id, "__draft__");
  });

  it("피보나치 초안도 마우스 지점까지 레벨을 미리 보여준다", () => {
    const preview = createPreviewDrawing(
      { type: "fibonacciRetracement", points: [point(1000, 100, 10, 10)] },
      point(2000, 120, 60, 60)
    );

    assert.deepEqual(preview.levels, [0, 0.382, 0.5, 0.618, 1]);
  });

  it("평행 채널 초안은 두 번째 점 이후 마우스 지점을 채널 폭으로 미리 보여준다", () => {
    const firstPoint = point(1000, 100, 100, 100);
    const secondPoint = point(2000, 110, 220, 140);
    const previewPoint = point(2100, 120, 210, 190);
    const preview = createPreviewDrawing(
      { type: "parallelChannel", points: [firstPoint, secondPoint] },
      previewPoint
    );

    assert.equal(preview.type, "parallelChannel");
    assert.deepEqual(preview.points, [firstPoint, secondPoint, previewPoint]);
  });

  it("평행 채널 폭은 기준선에 수직이 아니라 y축 방향 이동으로 계산한다", () => {
    const geometry = getParallelChannelGeometry(
      { x: 100, y: 100 },
      { x: 220, y: 140 },
      { x: 210, y: 190 }
    );

    assert.equal(Math.round(geometry.offsetStart.x), 100);
    assert.equal(Math.round(geometry.offsetStart.y), 153);
    assert.equal(Math.round(geometry.offsetEnd.x), 220);
    assert.equal(Math.round(geometry.offsetEnd.y), 193);
    assert.equal(Math.round(getPointToLineDistance({ x: 210, y: 190 }, geometry.offsetStart, geometry.offsetEnd)), 0);
  });

  it("레이는 두 번째 지점을 지나는 방향으로 차트 끝까지 연장된다", () => {
    assert.deepEqual(
      getRayEndpoint({ x: 100, y: 100 }, { x: 200, y: 150 }, { width: 500, height: 320 }),
      { x: 500, y: 300 }
    );
    assert.deepEqual(
      getRayEndpoint({ x: 100, y: 100 }, { x: 50, y: 75 }, { width: 500, height: 320 }),
      { x: 0, y: 50 }
    );
    assert.deepEqual(
      getRayEndpoint({ x: 100, y: 100 }, { x: 100, y: 140 }, { width: 500, height: 320 }),
      { x: 100, y: 320 }
    );
  });

  it("마지막 캔들 오른쪽에서도 논리 좌표로 작도 미리보기 시간을 추정한다", () => {
    assert.equal(estimatePreviewTime({ time: null, logical: 12.4, candleTimes: [1000, 1060, 1120], intervalSeconds: 60 }), 1744);
    assert.equal(estimatePreviewTime({ time: null, logical: -2, candleTimes: [1000, 1060, 1120], intervalSeconds: 60 }), 880);
    assert.equal(estimatePreviewTime({ time: 1120, logical: null, candleTimes: [1000, 1060, 1120], intervalSeconds: 60 }), 1120);
  });

  it("선택한 작도의 스타일과 상태를 바꿀 수 있다", () => {
    const drawings = [
      { id: "trendline-1", type: "trendline", points: [point(1000, 100), point(2000, 110)] }
    ];
    const result = updateDrawingStyle(drawings, "trendline-1", {
      lineColor: "#ffdf00",
      textColor: "#38bdf8",
      lineWidth: 3,
      lineStyle: "dashed",
      isLocked: true,
      isAlertEnabled: true,
      isVisible: false,
      intervalVisibility: "currentAndAbove"
    });

    assert.deepEqual(result[0]?.style, {
      lineColor: "#ffdf00",
      textColor: "#38bdf8",
      lineWidth: 3,
      lineStyle: "dashed",
      isLocked: true,
      isAlertEnabled: true,
      isVisible: false,
      intervalVisibility: "currentAndAbove"
    });
  });

  it("선택한 작도를 삭제하거나 복제할 수 있다", () => {
    const drawings = [
      { id: "trendline-1", type: "trendline", points: [point(1000, 100), point(2000, 110)] }
    ];
    const cloned = cloneDrawing(drawings, "trendline-1");

    assert.equal(cloned.length, 2);
    assert.notEqual(cloned[1]?.id, "trendline-1");
    assert.equal(cloned[1]?.type, "trendline");
    assert.deepEqual(removeDrawingById(cloned, "trendline-1").map((drawing) => drawing.id), [cloned[1]?.id]);
  });

  it("도형 id는 prefix를 포함한다", () => {
    assert.match(createDrawingId("trendline"), /^trendline-/);
  });
});

const clickTool = (tool: ChartTool, clickCount: number) => {
  let drawings: ReturnType<typeof applyDrawingClick>["drawings"] = [];
  let draft: ReturnType<typeof applyDrawingClick>["draft"] = null;
  let result: ReturnType<typeof applyDrawingClick> = { drawings, draft };

  for (let index = 0; index < clickCount; index += 1) {
    result = applyDrawingClick({
      tool,
      drawings,
      draft,
      point: point(1000 + index * 1000, 100 + index * 5, 100 + index * 20, 100 + index * 16)
    });
    drawings = result.drawings;
    draft = result.draft;

    if (result.drawings.length > 0 && result.draft === null) {
      return result;
    }
  }

  return result;
};

const getPointToLineDistance = (
  point: { x: number; y: number },
  start: { x: number; y: number },
  end: { x: number; y: number }
) => {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const denominator = Math.hypot(deltaX, deltaY);

  if (denominator === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  return Math.abs(deltaY * point.x - deltaX * point.y + end.x * start.y - end.y * start.x) / denominator;
};
