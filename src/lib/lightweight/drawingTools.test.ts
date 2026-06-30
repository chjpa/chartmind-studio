import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  defaultFavoriteToolIds,
  drawingToolGroups,
  findDrawingTool,
  getDefaultToolForGroup,
  toggleFavoriteTool
} from "./drawingTools.ts";

describe("drawingTools", () => {
  it("작도 도구를 TradingView식 그룹으로 제공한다", () => {
    const groupIds = drawingToolGroups.map((group) => group.id);

    assert.ok(groupIds.includes("lines"));
    assert.ok(groupIds.includes("fibonacci"));
    assert.ok(groupIds.includes("patterns"));
    assert.ok(groupIds.includes("annotations"));
    assert.ok(drawingToolGroups.some((group) => group.sections.some((section) => section.tools.length > 5)));
  });

  it("도구 id로 도구 정보를 찾는다", () => {
    const tool = findDrawingTool("parallelChannel");

    assert.equal(tool?.label, "평행 채널");
    assert.equal(tool?.favoriteEnabled, true);
  });

  it("도구 그룹 아이콘을 바로 누르면 각 그룹의 첫 번째 도구를 기본 선택한다", () => {
    assert.equal(getDefaultToolForGroup("cursor")?.id, "cursor");
    assert.equal(getDefaultToolForGroup("lines")?.id, "trendline");
    assert.equal(getDefaultToolForGroup("fibonacci")?.id, "fibonacciRetracement");
    assert.equal(getDefaultToolForGroup("brush")?.id, "brush");
    assert.equal(getDefaultToolForGroup("favorites"), null);
  });

  it("십자선 도구는 커서 모양 선택지를 제공한다", () => {
    const cursorGroup = drawingToolGroups.find((group) => group.id === "cursor");
    const cursorTools = cursorGroup?.sections.flatMap((section) => section.tools) ?? [];

    assert.deepEqual(
      cursorTools.map((tool) => tool.id),
      ["cursor", "cursorDot", "cursorArrow", "cursorDemo", "eraser"]
    );
    assert.deepEqual(
      cursorTools.map((tool) => tool.label),
      ["크로스", "점", "화살표", "데모", "지우개"]
    );
    assert.ok(cursorTools.every((tool) => tool.favoriteEnabled === false));
  });

  it("즐겨찾기 도구를 추가하고 제거한다", () => {
    const added = toggleFavoriteTool(["trendline"], "parallelChannel");
    const removed = toggleFavoriteTool(added, "trendline");

    assert.deepEqual(added, ["trendline", "parallelChannel"]);
    assert.deepEqual(removed, ["parallelChannel"]);
  });

  it("기본 즐겨찾기에 자주 쓰는 도구가 포함된다", () => {
    assert.ok(defaultFavoriteToolIds.includes("trendline"));
    assert.ok(defaultFavoriteToolIds.includes("fibonacciRetracement"));
    assert.ok(defaultFavoriteToolIds.includes("longPosition"));
  });
});
