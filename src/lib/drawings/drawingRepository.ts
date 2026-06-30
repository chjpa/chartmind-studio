import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ChartDrawing } from "../types/drawings.ts";

export type DrawingRepository = {
  list(instrumentId: string, interval: string): ChartDrawing[];
  save(drawing: ChartDrawing): ChartDrawing;
  replaceEngineDrawings(instrumentId: string, interval: string, drawings: ChartDrawing[]): ChartDrawing[];
  delete(id: string): boolean;
  clear(): void;
};

const createDrawingScopeKey = (instrumentId: string, interval: string) => `${instrumentId}|${interval}`;

const normalizeDrawingSource = (previousDrawing: ChartDrawing | undefined, drawing: ChartDrawing): ChartDrawing =>
  previousDrawing?.source === "engine" && drawing.userModified
    ? { ...drawing, source: "engine_modified_by_user" }
    : drawing;

export const createDrawingRepository = (): DrawingRepository => {
  const drawingsByScope = new Map<string, Map<string, ChartDrawing>>();
  const scopeByDrawingId = new Map<string, string>();

  const saveDrawing = (drawing: ChartDrawing): ChartDrawing => {
    const scopeKey = createDrawingScopeKey(drawing.instrumentId, drawing.interval);
    const previousScopeKey = scopeByDrawingId.get(drawing.id);
    const previousDrawing = previousScopeKey ? drawingsByScope.get(previousScopeKey)?.get(drawing.id) : undefined;
    const normalizedDrawing = normalizeDrawingSource(previousDrawing, drawing);

    if (previousScopeKey && previousScopeKey !== scopeKey) {
      drawingsByScope.get(previousScopeKey)?.delete(drawing.id);
    }

    const scopedDrawings = drawingsByScope.get(scopeKey) ?? new Map<string, ChartDrawing>();
    scopedDrawings.set(normalizedDrawing.id, normalizedDrawing);
    drawingsByScope.set(scopeKey, scopedDrawings);
    scopeByDrawingId.set(normalizedDrawing.id, scopeKey);

    return normalizedDrawing;
  };

  return {
    list(instrumentId, interval) {
      return Array.from(drawingsByScope.get(createDrawingScopeKey(instrumentId, interval))?.values() ?? []);
    },
    save(drawing) {
      return saveDrawing(drawing);
    },
    replaceEngineDrawings(instrumentId, interval, drawings) {
      const scopeKey = createDrawingScopeKey(instrumentId, interval);
      const scopedDrawings = drawingsByScope.get(scopeKey) ?? new Map<string, ChartDrawing>();

      for (const drawing of scopedDrawings.values()) {
        if (drawing.source === "engine") {
          scopedDrawings.delete(drawing.id);
          scopeByDrawingId.delete(drawing.id);
        }
      }

      drawingsByScope.set(scopeKey, scopedDrawings);

      return drawings
        .filter((drawing) => drawing.instrumentId === instrumentId && drawing.interval === interval)
        .filter((drawing) => !scopedDrawings.has(drawing.id))
        .map((drawing) => saveDrawing({ ...drawing, source: "engine", userModified: false }));
    },
    delete(id) {
      const scopeKey = scopeByDrawingId.get(id);

      if (!scopeKey) {
        return false;
      }

      const scopedDrawings = drawingsByScope.get(scopeKey);
      const deleted = scopedDrawings?.delete(id) ?? false;
      scopeByDrawingId.delete(id);

      return deleted;
    },
    clear() {
      drawingsByScope.clear();
      scopeByDrawingId.clear();
    }
  };
};

const readDrawingsFromFile = (filePath: string): ChartDrawing[] => {
  if (!existsSync(filePath)) {
    return [];
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed as ChartDrawing[];
};

const writeDrawingsToFile = (filePath: string, drawings: ChartDrawing[]) => {
  mkdirSync(dirname(filePath), { recursive: true });

  const temporaryFilePath = `${filePath}.tmp`;
  writeFileSync(temporaryFilePath, `${JSON.stringify(drawings, null, 2)}\n`);
  renameSync(temporaryFilePath, filePath);
};

export const createFileDrawingRepository = (filePath: string): DrawingRepository => {
  const saveDrawing = (drawing: ChartDrawing): ChartDrawing => {
    const drawings = readDrawingsFromFile(filePath);
    const previousDrawing = drawings.find((item) => item.id === drawing.id);
    const normalizedDrawing = normalizeDrawingSource(previousDrawing, drawing);
    const nextDrawings = drawings.filter((item) => item.id !== drawing.id);

    nextDrawings.push(normalizedDrawing);
    writeDrawingsToFile(filePath, nextDrawings);

    return normalizedDrawing;
  };

  return {
    list(instrumentId, interval) {
      return readDrawingsFromFile(filePath).filter(
        (drawing) => drawing.instrumentId === instrumentId && drawing.interval === interval
      );
    },
    save(drawing) {
      return saveDrawing(drawing);
    },
    replaceEngineDrawings(instrumentId, interval, drawings) {
      const currentDrawings = readDrawingsFromFile(filePath);
      const scopedDrawings = currentDrawings.filter(
        (drawing) => drawing.instrumentId === instrumentId && drawing.interval === interval
      );
      const drawingIdsToReplace = new Set(
        scopedDrawings.filter((drawing) => drawing.source === "engine").map((drawing) => drawing.id)
      );
      const keptDrawings = currentDrawings.filter((drawing) => !drawingIdsToReplace.has(drawing.id));
      const keptScopedDrawingIds = new Set(
        keptDrawings
          .filter((drawing) => drawing.instrumentId === instrumentId && drawing.interval === interval)
          .map((drawing) => drawing.id)
      );
      const insertedDrawings = drawings
        .filter((drawing) => drawing.instrumentId === instrumentId && drawing.interval === interval)
        .filter((drawing) => !keptScopedDrawingIds.has(drawing.id))
        .map((drawing) => ({ ...drawing, source: "engine" as const, userModified: false }));

      writeDrawingsToFile(filePath, [...keptDrawings, ...insertedDrawings]);

      return insertedDrawings;
    },
    delete(id) {
      const drawings = readDrawingsFromFile(filePath);
      const nextDrawings = drawings.filter((drawing) => drawing.id !== id);
      const deleted = nextDrawings.length !== drawings.length;

      if (deleted) {
        writeDrawingsToFile(filePath, nextDrawings);
      }

      return deleted;
    },
    clear() {
      writeDrawingsToFile(filePath, []);
    }
  };
};

export const drawingRepository =
  process.env.NODE_ENV === "test"
    ? createDrawingRepository()
    : createFileDrawingRepository(process.env.DRAWINGS_FILE_PATH ?? join(process.cwd(), "data", "drawings.json"));
