import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createFileDrawingRepository } from "./drawingRepository.ts";
import type { ChartDrawing } from "../types/drawings.ts";

const createDrawing = (override: Partial<ChartDrawing>): ChartDrawing => ({
  id: "drawing-1",
  instrumentId: "binance:spot:BTC/USDT",
  exchange: "binance",
  marketType: "spot",
  symbol: "BTCUSDT",
  interval: "60",
  source: "user",
  type: "trendline",
  points: [
    { time: 1710000000000, price: 100 },
    { time: 1710003600000, price: 110 }
  ],
  properties: {},
  role: "analysis",
  label: "사용자 추세선",
  userModified: true,
  createdAt: "2026-05-11T00:00:00.000Z",
  updatedAt: "2026-05-11T00:00:00.000Z",
  ...override
});

const withTempFile = (run: (filePath: string) => void) => {
  const directory = mkdtempSync(join(tmpdir(), "chartmind-drawings-"));

  try {
    run(join(directory, "drawings.json"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

describe("fileDrawingRepository", () => {
  it("파일에 저장한 작도를 새 repository 인스턴스에서도 읽는다", () => {
    withTempFile((filePath) => {
      const firstRepository = createFileDrawingRepository(filePath);
      firstRepository.save(createDrawing({ id: "persisted-line" }));

      const secondRepository = createFileDrawingRepository(filePath);

      assert.deepEqual(
        secondRepository.list("binance:spot:BTC/USDT", "60").map((drawing) => drawing.id),
        ["persisted-line"]
      );
    });
  });

  it("삭제와 clear도 파일에 반영한다", () => {
    withTempFile((filePath) => {
      const repository = createFileDrawingRepository(filePath);
      repository.save(createDrawing({ id: "delete-me" }));

      assert.equal(repository.delete("delete-me"), true);
      assert.deepEqual(repository.list("binance:spot:BTC/USDT", "60"), []);

      repository.save(createDrawing({ id: "clear-me" }));
      repository.clear();

      assert.deepEqual(JSON.parse(readFileSync(filePath, "utf8")), []);
    });
  });

  it("손상된 파일이 있어도 저장 요청으로 복구할 수 있다", () => {
    withTempFile((filePath) => {
      writeFileSync(filePath, "{잘못된 JSON");
      const repository = createFileDrawingRepository(filePath);

      repository.save(createDrawing({ id: "recovered-line" }));

      assert.deepEqual(
        repository.list("binance:spot:BTC/USDT", "60").map((drawing) => drawing.id),
        ["recovered-line"]
      );
    });
  });
});
