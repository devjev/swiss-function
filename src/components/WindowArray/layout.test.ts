import { createElement, Fragment } from "react";
import { describe, expect, it } from "vitest";
import type { StripModel } from "./layout";
import {
  bandLines,
  bandTracks,
  clampWidth,
  collectElements,
  crossTracks,
  duplicateIds,
  edgeWindow,
  findWindow,
  layoutTrackSize,
  lineSlot,
  moveByKey,
  neighbor,
  normalizeRowSizes,
  projectMove,
  resizeRowPair,
  rowTrack,
  slotsEqual,
  subrowCount,
  successor,
  transposeDir,
  windowsPerLine,
} from "./layout";

// [ col-a: [a1, a2] | col-b: [b1] | col-c: [c1, c2, c3] ]
const model: StripModel = {
  columns: [
    { id: "col-a", windowIds: ["a1", "a2"] },
    { id: "col-b", windowIds: ["b1"] },
    { id: "col-c", windowIds: ["c1", "c2", "c3"] },
  ],
};

const empty: StripModel = { columns: [] };

describe("collectElements", () => {
  function Wanted(_props: { id: string }): null {
    return null;
  }
  function Other(): null {
    return null;
  }

  it("collects matching children in order, skipping other types and non-elements", () => {
    const out = collectElements<{ id: string }>(
      [
        createElement(Wanted, { id: "1", key: "1" }),
        createElement(Other, { key: "x" }),
        "text",
        null,
        createElement(Wanted, { id: "2", key: "2" }),
      ],
      Wanted,
    );
    expect(out.map((el) => el.props.id)).toEqual(["1", "2"]);
  });

  it("flattens fragments (so consumers can group or .map children)", () => {
    const out = collectElements<{ id: string }>(
      createElement(Fragment, null, [
        createElement(Wanted, { id: "1", key: "1" }),
        createElement(Fragment, { key: "f" }, createElement(Wanted, { id: "2" })),
      ]),
      Wanted,
    );
    expect(out.map((el) => el.props.id)).toEqual(["1", "2"]);
  });
});

describe("duplicateIds", () => {
  it("finds ids used more than once across columns and windows", () => {
    expect(
      duplicateIds({
        columns: [
          { id: "a", windowIds: ["w1", "w2"] },
          { id: "b", windowIds: ["w1", "a"] },
        ],
      }),
    ).toEqual(["w1", "a"]);
  });

  it("is empty for unique ids", () => {
    expect(duplicateIds(model)).toEqual([]);
  });
});

describe("findWindow / edgeWindow", () => {
  it("locates windows by column and row", () => {
    expect(findWindow(model, "a1")).toEqual({ col: 0, row: 0 });
    expect(findWindow(model, "c3")).toEqual({ col: 2, row: 2 });
    expect(findWindow(model, "nope")).toBeNull();
  });

  it("finds the strip's first/last windows, skipping empty columns", () => {
    expect(edgeWindow(model, "first")).toBe("a1");
    expect(edgeWindow(model, "last")).toBe("c1");
    const withEmpty: StripModel = {
      columns: [{ id: "e", windowIds: [] }, ...model.columns],
    };
    expect(edgeWindow(withEmpty, "first")).toBe("a1");
    expect(edgeWindow(empty, "first")).toBeNull();
  });
});

describe("neighbor", () => {
  it("moves up/down within a column and stops at the edges", () => {
    expect(neighbor(model, "a1", "down")).toBe("a2");
    expect(neighbor(model, "a2", "up")).toBe("a1");
    expect(neighbor(model, "a1", "up")).toBeNull();
    expect(neighbor(model, "a2", "down")).toBeNull();
  });

  it("moves left/right with the row clamped to the target column", () => {
    expect(neighbor(model, "c3", "left")).toBe("b1"); // row 2 → clamped to 0
    expect(neighbor(model, "a2", "right")).toBe("b1");
    expect(neighbor(model, "b1", "right")).toBe("c1");
    expect(neighbor(model, "a1", "left")).toBeNull();
    expect(neighbor(model, "c1", "right")).toBeNull();
  });

  it("returns null on an empty strip or unknown id", () => {
    expect(neighbor(empty, "a1", "down")).toBeNull();
    expect(neighbor(model, "nope", "down")).toBeNull();
  });

  it("steps over a column that has no windows", () => {
    const gap: StripModel = {
      columns: [
        { id: "col-a", windowIds: ["a1"] },
        { id: "col-b", windowIds: [] },
        { id: "col-c", windowIds: ["c1"] },
      ],
    };
    expect(neighbor(gap, "a1", "right")).toBe("c1");
    expect(neighbor(gap, "c1", "left")).toBe("a1");
    expect(neighbor(gap, "c1", "right")).toBeNull();
  });
});

// A vertical band wraps its windows onto lines. In model terms left / right
// are then the keys that leave a line (Up / Down on screen).
describe("neighbor on a wrapped band", () => {
  // Two per line:  w1 w2      One per line:  w1
  //                w3 w4                     w2 ...
  //                w5
  //                x1 x2
  //                x3
  const bands: StripModel = {
    columns: [
      { id: "col-w", windowIds: ["w1", "w2", "w3", "w4", "w5"] },
      { id: "col-x", windowIds: ["x1", "x2", "x3"] },
    ],
  };

  it("goes one line down or up, the position on the line kept", () => {
    expect(neighbor(bands, "w1", "right", 2)).toBe("w3");
    expect(neighbor(bands, "w2", "right", 2)).toBe("w4");
    expect(neighbor(bands, "w4", "left", 2)).toBe("w2");
    // A short last line clamps the position.
    expect(neighbor(bands, "w4", "right", 2)).toBe("w5");
    expect(neighbor(bands, "w5", "left", 2)).toBe("w3");
  });

  it("leaves the band from its last line to the next band's first line", () => {
    expect(neighbor(bands, "w5", "right", 2)).toBe("x1");
    expect(neighbor(bands, "x3", "right", 2)).toBeNull();
  });

  it("leaves the band from its first line to the previous band's last line", () => {
    expect(neighbor(bands, "x1", "left", 2)).toBe("w5");
    expect(neighbor(bands, "x2", "left", 2)).toBe("w5");
    expect(neighbor(bands, "w1", "left", 2)).toBeNull();
  });

  it("with one window per line walks every window in order", () => {
    const order = ["w1", "w2", "w3", "w4", "w5", "x1", "x2", "x3"];
    for (let i = 0; i < order.length; i++) {
      expect(neighbor(bands, order[i] ?? "", "right", 1)).toBe(order[i + 1] ?? null);
      expect(neighbor(bands, order[i] ?? "", "left", 1)).toBe(order[i - 1] ?? null);
    }
  });

  it("still walks the band in order along a line and across the break", () => {
    expect(neighbor(bands, "w2", "down", 2)).toBe("w3");
    expect(neighbor(bands, "w3", "up", 2)).toBe("w2");
  });

  it("is the unwrapped step where the band fits on one line", () => {
    expect(neighbor(bands, "w3", "right", 5)).toBe("x3");
    expect(neighbor(bands, "w5", "right", 5)).toBe("x3");
    expect(neighbor(bands, "x1", "left", 5)).toBe("w1");
  });
});

describe("projectMove", () => {
  it("adjusts same-column indexes for the removal", () => {
    // c1 dropped below c2 (raw slot 2) lands at post-removal index 1.
    expect(projectMove(model, "c1", { kind: "cell", columnId: "col-c", index: 2 })).toEqual({
      windowId: "c1",
      from: { columnId: "col-c", index: 0 },
      to: { type: "cell", columnId: "col-c", index: 1 },
    });
  });

  it("nulls out identity drops (both flanking slots)", () => {
    expect(projectMove(model, "c2", { kind: "cell", columnId: "col-c", index: 1 })).toBeNull();
    expect(projectMove(model, "c2", { kind: "cell", columnId: "col-c", index: 2 })).toBeNull();
  });

  it("keeps cross-column indexes as-is, clamped to the target stack", () => {
    expect(projectMove(model, "a1", { kind: "cell", columnId: "col-c", index: 3 })).toEqual({
      windowId: "a1",
      from: { columnId: "col-a", index: 0 },
      to: { type: "cell", columnId: "col-c", index: 3 },
    });
    expect(projectMove(model, "a1", { kind: "cell", columnId: "col-c", index: 9 })).toEqual(
      expect.objectContaining({ to: { type: "cell", columnId: "col-c", index: 3 } }),
    );
  });

  it("shifts a new-column index past a source column the move empties", () => {
    // b1 is alone in column 1; gap 3 (after col-c) becomes index 2 once col-b is gone.
    expect(projectMove(model, "b1", { kind: "column", index: 3 })).toEqual({
      windowId: "b1",
      from: { columnId: "col-b", index: 0 },
      to: { type: "column", index: 2 },
    });
  });

  it("nulls out a single-window column dropped into its own flanking gaps", () => {
    expect(projectMove(model, "b1", { kind: "column", index: 1 })).toBeNull();
    expect(projectMove(model, "b1", { kind: "column", index: 2 })).toBeNull();
  });

  it("does not shift when the source column keeps other windows", () => {
    expect(projectMove(model, "a1", { kind: "column", index: 3 })).toEqual(
      expect.objectContaining({ to: { type: "column", index: 3 } }),
    );
  });

  it("returns null for unknown windows or target columns", () => {
    expect(projectMove(model, "nope", { kind: "column", index: 0 })).toBeNull();
    expect(projectMove(model, "a1", { kind: "cell", columnId: "nope", index: 0 })).toBeNull();
  });
});

describe("moveByKey", () => {
  it("reorders within the column and stops at the edges", () => {
    expect(moveByKey(model, "c2", "up")).toEqual(
      expect.objectContaining({ to: { type: "cell", columnId: "col-c", index: 0 } }),
    );
    expect(moveByKey(model, "c2", "down")).toEqual(
      expect.objectContaining({ to: { type: "cell", columnId: "col-c", index: 2 } }),
    );
    expect(moveByKey(model, "c1", "up")).toBeNull();
    expect(moveByKey(model, "c3", "down")).toBeNull();
  });

  it("moves into the adjacent column at the clamped row", () => {
    expect(moveByKey(model, "c3", "left")).toEqual(
      expect.objectContaining({ to: { type: "cell", columnId: "col-b", index: 1 } }),
    );
    expect(moveByKey(model, "a1", "right")).toEqual(
      expect.objectContaining({ to: { type: "cell", columnId: "col-b", index: 0 } }),
    );
  });

  it("breaks out into a new column at the strip's ends", () => {
    expect(moveByKey(model, "a1", "left")).toEqual(
      expect.objectContaining({ to: { type: "column", index: 0 } }),
    );
    // c-windows: source column keeps two others, so no index shift.
    expect(moveByKey(model, "c1", "right")).toEqual(
      expect.objectContaining({ to: { type: "column", index: 3 } }),
    );
    // b1 alone: breaking out to its own flanking gap is a no-op.
    expect(moveByKey(model, "b1", "left")).toEqual(
      expect.objectContaining({ to: { type: "cell", columnId: "col-a", index: 0 } }),
    );
  });
});

describe("moveByKey on a wrapped band", () => {
  const bands: StripModel = {
    columns: [
      { id: "col-w", windowIds: ["w1", "w2", "w3", "w4", "w5"] },
      { id: "col-x", windowIds: ["x1", "x2", "x3"] },
    ],
  };
  const to = (move: ReturnType<typeof moveByKey>) => move?.to ?? null;

  it("moves one line down or up inside the band", () => {
    // w1 w2 / w3 w4 / w5: w1 goes under w3's place, [w2 w3 / w1 w4 / w5].
    expect(to(moveByKey(bands, "w1", "right", 2))).toEqual({
      type: "cell",
      columnId: "col-w",
      index: 2,
    });
    expect(to(moveByKey(bands, "w4", "left", 2))).toEqual({
      type: "cell",
      columnId: "col-w",
      index: 1,
    });
    // Onto the short last line: the end of the band.
    expect(to(moveByKey(bands, "w4", "right", 2))).toEqual({
      type: "cell",
      columnId: "col-w",
      index: 4,
    });
  });

  it("leaves the band from its last line into the next band's first line", () => {
    expect(to(moveByKey(bands, "w5", "right", 2))).toEqual({
      type: "cell",
      columnId: "col-x",
      index: 0,
    });
    // From the last band: a new band at the end.
    expect(to(moveByKey(bands, "x3", "right", 2))).toEqual({ type: "column", index: 2 });
  });

  it("leaves the band from its first line into the previous band's last line", () => {
    // x2 is second on its line; w5 is alone on the last line, so x2 follows it.
    expect(to(moveByKey(bands, "x2", "left", 2))).toEqual({
      type: "cell",
      columnId: "col-w",
      index: 5,
    });
    expect(to(moveByKey(bands, "x1", "left", 2))).toEqual({
      type: "cell",
      columnId: "col-w",
      index: 4,
    });
    expect(to(moveByKey(bands, "w2", "left", 2))).toEqual({ type: "column", index: 0 });
  });

  it("with one window per line moves a window one place at a time", () => {
    expect(to(moveByKey(bands, "w1", "right", 1))).toEqual({
      type: "cell",
      columnId: "col-w",
      index: 1,
    });
    // Across two bands the window changes places with its neighbour too: the
    // last of a band goes under the first window of the band below, and the
    // first of a band goes above the last window of the band above.
    expect(to(moveByKey(bands, "w5", "right", 1))).toEqual({
      type: "cell",
      columnId: "col-x",
      index: 1,
    });
    expect(to(moveByKey(bands, "x1", "left", 1))).toEqual({
      type: "cell",
      columnId: "col-w",
      index: 4,
    });
  });
});

describe("moveByKey with windows popped out", () => {
  // p1 and p2 are in the consumer's array and not on the strip.
  const full: StripModel = {
    columns: [
      { id: "col-a", windowIds: ["a1", "p1", "a2", "a3"] },
      { id: "col-b", windowIds: ["p2", "b1"] },
    ],
  };
  const visible: StripModel = {
    columns: [
      { id: "col-a", windowIds: ["a1", "a2", "a3"] },
      { id: "col-b", windowIds: ["b1"] },
    ],
  };
  const to = (move: ReturnType<typeof moveByKey>) => move?.to ?? null;

  it("steps past a popped window in one move", () => {
    // a1 goes below a2, the next window on screen: [p1, a2, a1, a3].
    expect(to(moveByKey(full, "a1", "down", Number.POSITIVE_INFINITY, visible))).toEqual({
      type: "cell",
      columnId: "col-a",
      index: 2,
    });
    expect(to(moveByKey(full, "a2", "up", Number.POSITIVE_INFINITY, visible))).toEqual({
      type: "cell",
      columnId: "col-a",
      index: 0,
    });
  });

  it("counts the position in the target column among the windows on screen", () => {
    // a1 is first on screen in its column, so it lands before b1: [p2, a1, b1].
    expect(to(moveByKey(full, "a1", "right", Number.POSITIVE_INFINITY, visible))).toEqual({
      type: "cell",
      columnId: "col-b",
      index: 1,
    });
    // a2 is second on screen, so it lands after b1.
    expect(to(moveByKey(full, "a2", "right", Number.POSITIVE_INFINITY, visible))).toEqual({
      type: "cell",
      columnId: "col-b",
      index: 2,
    });
  });
});

describe("successor", () => {
  it("prefers the next window in the column, then the previous", () => {
    expect(successor(model, "c1")).toBe("c2");
    expect(successor(model, "c3")).toBe("c2");
    expect(successor(model, "a1")).toBe("a2");
  });

  it("falls back to the nearest non-empty column at the clamped row", () => {
    expect(successor(model, "b1")).toBe("a1");
    const single: StripModel = { columns: [{ id: "only", windowIds: ["w"] }] };
    expect(successor(single, "w")).toBeNull();
  });
});

describe("slotsEqual", () => {
  it("matches structurally identical slots and nulls", () => {
    expect(slotsEqual(null, null)).toBe(true);
    expect(
      slotsEqual(
        { kind: "cell", columnId: "a", index: 1 },
        { kind: "cell", columnId: "a", index: 1 },
      ),
    ).toBe(true);
    expect(slotsEqual({ kind: "column", index: 2 }, { kind: "column", index: 2 })).toBe(true);
  });

  it("distinguishes null, kind, columnId, and index", () => {
    expect(slotsEqual(null, { kind: "column", index: 0 })).toBe(false);
    expect(slotsEqual({ kind: "column", index: 0 }, null)).toBe(false);
    expect(
      slotsEqual({ kind: "column", index: 1 }, { kind: "cell", columnId: "a", index: 1 }),
    ).toBe(false);
    expect(
      slotsEqual(
        { kind: "cell", columnId: "a", index: 1 },
        { kind: "cell", columnId: "b", index: 1 },
      ),
    ).toBe(false);
    expect(
      slotsEqual(
        { kind: "cell", columnId: "a", index: 1 },
        { kind: "cell", columnId: "a", index: 2 },
      ),
    ).toBe(false);
  });
});

describe("transposeDir", () => {
  it("swaps the axes both ways (its own inverse)", () => {
    expect(transposeDir("up")).toBe("left");
    expect(transposeDir("down")).toBe("right");
    expect(transposeDir("left")).toBe("up");
    expect(transposeDir("right")).toBe("down");
    for (const dir of ["up", "down", "left", "right"] as const) {
      expect(transposeDir(transposeDir(dir))).toBe(dir);
    }
  });
});

describe("clampWidth", () => {
  it("floors at the minimum and rounds", () => {
    expect(clampWidth(100.6, 120)).toBe(120);
    expect(clampWidth(300.4, 120)).toBe(300);
  });
});

describe("subrowCount / rowTrack", () => {
  it("takes the LCM of the stack sizes, ignoring empty/single stacks", () => {
    expect(subrowCount([])).toBe(1);
    expect(subrowCount([0, 1, 1])).toBe(1);
    expect(subrowCount([2, 3])).toBe(6);
    expect(subrowCount([2, 3, 4])).toBe(12);
  });

  it("caps the LCM (rowTrack rounds beyond it)", () => {
    expect(subrowCount([5, 7, 9, 11])).toBe(360);
  });

  it("splits subrows exactly when the count divides them", () => {
    expect(rowTrack(0, 3, 6)).toEqual({ start: 1, span: 2 });
    expect(rowTrack(1, 3, 6)).toEqual({ start: 3, span: 2 });
    expect(rowTrack(2, 3, 6)).toEqual({ start: 5, span: 2 });
    expect(rowTrack(0, 1, 6)).toEqual({ start: 1, span: 6 });
  });

  it("rounds to contiguous full-coverage spans when the count does not divide", () => {
    const subrows = 360;
    for (const count of [7, 11, 13]) {
      let line = 1;
      let total = 0;
      for (let i = 0; i < count; i++) {
        const { start, span } = rowTrack(i, count, subrows);
        expect(start).toBe(line);
        expect(span).toBeGreaterThanOrEqual(1);
        line = start + span;
        total += span;
      }
      expect(total).toBe(subrows);
    }
  });
});

describe("windowsPerLine", () => {
  it("fits as many windows as keep each one at least the minimum wide", () => {
    expect(windowsPerLine(588, 240)).toBe(2);
    expect(windowsPerLine(720, 240)).toBe(3);
    expect(windowsPerLine(719, 240)).toBe(2);
  });

  it("counts the gap every window carries as margin", () => {
    // 500px holds two 240px windows only when they need no margin.
    expect(windowsPerLine(500, 240, 0)).toBe(2);
    expect(windowsPerLine(500, 240, 10)).toBe(2);
    expect(windowsPerLine(499, 240, 10)).toBe(1);
    // A phone: 326px container, 1px borders, a 12px gap.
    expect(windowsPerLine(312, 240, 12)).toBe(1);
  });

  it("never drops under one window per line", () => {
    expect(windowsPerLine(100, 240, 12)).toBe(1);
    expect(windowsPerLine(0, 240)).toBe(1);
    expect(windowsPerLine(-20, 240)).toBe(1);
  });

  it("does not wrap without a positive minimum or a measured width", () => {
    expect(windowsPerLine(300, 0)).toBe(Number.POSITIVE_INFINITY);
    expect(windowsPerLine(300, -1)).toBe(Number.POSITIVE_INFINITY);
    expect(windowsPerLine(Number.NaN, 240)).toBe(Number.POSITIVE_INFINITY);
    expect(windowsPerLine(300, Number.NaN)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("bandLines", () => {
  it("keeps a band that fits on one line", () => {
    expect(bandLines(1, 1)).toEqual([1]);
    expect(bandLines(2, 2)).toEqual([2]);
    expect(bandLines(3, 5)).toEqual([3]);
    expect(bandLines(4, Number.POSITIVE_INFINITY)).toEqual([4]);
  });

  it("wraps the rest onto further lines, the last one holding the remainder", () => {
    expect(bandLines(5, 1)).toEqual([1, 1, 1, 1, 1]);
    expect(bandLines(5, 2)).toEqual([2, 2, 1]);
    expect(bandLines(4, 2)).toEqual([2, 2]);
    expect(bandLines(7, 3)).toEqual([3, 3, 1]);
  });

  it("uses min(n, perLine) cells and ceil(n / perLine) lines", () => {
    for (let count = 1; count <= 12; count++) {
      for (let perLine = 1; perLine <= 6; perLine++) {
        const lines = bandLines(count, perLine);
        expect(lines.length).toBe(Math.ceil(count / perLine));
        expect(Math.max(...lines)).toBe(Math.min(count, perLine));
        expect(lines.reduce((sum, n) => sum + n, 0)).toBe(count);
      }
    }
  });

  it("gives an empty band one empty line, and ignores a count per line under one", () => {
    expect(bandLines(0, 2)).toEqual([0]);
    expect(bandLines(3, 0)).toEqual([3]);
    expect(bandLines(3, Number.NaN)).toEqual([3]);
  });
});

describe("lineSlot", () => {
  it("is the stack position itself while the band fits", () => {
    expect(lineSlot(0, 3, 3)).toEqual({ line: 0, index: 0, count: 3 });
    expect(lineSlot(2, 3, Number.POSITIVE_INFINITY)).toEqual({ line: 0, index: 2, count: 3 });
  });

  it("walks the lines in order, the last line sharing its width among fewer windows", () => {
    expect([0, 1, 2, 3, 4].map((i) => lineSlot(i, 5, 2))).toEqual([
      { line: 0, index: 0, count: 2 },
      { line: 0, index: 1, count: 2 },
      { line: 1, index: 0, count: 2 },
      { line: 1, index: 1, count: 2 },
      { line: 2, index: 0, count: 1 },
    ]);
  });

  it("puts every window on a line of its own at one per line", () => {
    expect([0, 1, 2].map((i) => lineSlot(i, 3, 1))).toEqual([
      { line: 0, index: 0, count: 1 },
      { line: 1, index: 0, count: 1 },
      { line: 2, index: 0, count: 1 },
    ]);
  });

  it("agrees with bandLines on every line's window count", () => {
    for (let count = 1; count <= 12; count++) {
      for (let perLine = 1; perLine <= 6; perLine++) {
        const lines = bandLines(count, perLine);
        const seen = lines.map(() => 0);
        for (let i = 0; i < count; i++) {
          const slot = lineSlot(i, count, perLine);
          expect(slot.count).toBe(lines[slot.line]);
          expect(slot.index).toBe(seen[slot.line]);
          seen[slot.line] = (seen[slot.line] ?? 0) + 1;
        }
        expect(seen).toEqual(lines);
      }
    }
  });
});

describe("bandTracks", () => {
  it("is the plain gutter / band alternation at one line per band", () => {
    expect(bandTracks([1, 1, 1])).toEqual({
      bands: [
        { gutter: 1, start: 2, span: 1 },
        { gutter: 3, start: 4, span: 1 },
        { gutter: 5, start: 6, span: 1 },
      ],
      end: 7,
    });
  });

  it("gives a wrapped band a track per line and a spacer track between two lines", () => {
    // Band 1: lines on tracks 2, 4, 6 (spacers 3 and 5). Band 2 follows its
    // gutter on 7.
    expect(bandTracks([3, 1, 2])).toEqual({
      bands: [
        { gutter: 1, start: 2, span: 5 },
        { gutter: 7, start: 8, span: 1 },
        { gutter: 9, start: 10, span: 3 },
      ],
      end: 13,
    });
  });

  it("has only the leading gutter for an empty strip, and treats no lines as one", () => {
    expect(bandTracks([])).toEqual({ bands: [], end: 1 });
    expect(bandTracks([0])).toEqual({ bands: [{ gutter: 1, start: 2, span: 1 }], end: 3 });
  });
});

describe("wrapped bands on the subrow grid", () => {
  it("shares each line's width evenly, a short last line included", () => {
    // Five windows at two per line: lines of 2, 2 and 1 over 2 subrows.
    const lines = bandLines(5, 2);
    const subrows = subrowCount(lines);
    expect(subrows).toBe(2);
    const placed = [0, 1, 2, 3, 4].map((i) => {
      const slot = lineSlot(i, 5, 2);
      return { line: slot.line, ...rowTrack(slot.index, slot.count, subrows) };
    });
    expect(placed).toEqual([
      { line: 0, start: 1, span: 1 },
      { line: 0, start: 2, span: 1 },
      { line: 1, start: 1, span: 1 },
      { line: 1, start: 2, span: 1 },
      { line: 2, start: 1, span: 2 },
    ]);
  });

  it("matches the unwrapped grid when every band fits", () => {
    const counts = [2, 1, 3];
    const lines = counts.map((count) => bandLines(count, 3));
    expect(lines.flat()).toEqual(counts);
    expect(subrowCount(lines.flat())).toBe(subrowCount(counts));
    expect(bandTracks(lines.map((l) => l.length))).toEqual(bandTracks([1, 1, 1]));
  });
});

describe("normalizeRowSizes", () => {
  it("splits equally when weights are omitted or invalid", () => {
    expect(normalizeRowSizes(0)).toEqual([]);
    expect(normalizeRowSizes(2)).toEqual([0.5, 0.5]);
    expect(normalizeRowSizes(3, [0, -2, Number.NaN])).toEqual([1 / 3, 1 / 3, 1 / 3]);
  });

  it("normalizes positive weights to sum to 1", () => {
    expect(normalizeRowSizes(3, [1, 2, 1])).toEqual([0.25, 0.5, 0.25]);
  });
});

describe("resizeRowPair", () => {
  it("adjusts only the adjacent pair and preserves their combined share", () => {
    const next = resizeRowPair([0.5, 0.5], 0, 0.15, 0.2);
    expect(next[0]).toBeCloseTo(0.65);
    expect(next[1]).toBeCloseTo(0.35);
  });

  it("clamps both sides to the minimum fraction (or half the pair)", () => {
    const clamped = resizeRowPair([0.5, 0.5], 0, 0.9, 0.2);
    expect(clamped[0]).toBeCloseTo(0.8);
    expect(clamped[1]).toBeCloseTo(0.2);

    const tinyPair = resizeRowPair([0.1, 0.1, 0.8], 0, 0.5, 0.2);
    expect(tinyPair[0]).toBeCloseTo(0.1);
    expect(tinyPair[1]).toBeCloseTo(0.1);
    expect(tinyPair[2]).toBeCloseTo(0.8);
  });
});

describe("crossTracks", () => {
  it("merges per-column breakpoints into one minimal set of grid tracks", () => {
    // Col 1: [0.3, 0.7], Col 2: [1], Col 3: [0.5, 0.5]
    // Breakpoints: [0, 0.3, 0.5, 1] -> weights [0.3, 0.2, 0.5]
    const out = crossTracks([[0.3, 0.7], [1], [0.5, 0.5]]);
    expect(out.weights.length).toBe(3);
    expect(out.weights[0]).toBeCloseTo(0.3);
    expect(out.weights[1]).toBeCloseTo(0.2);
    expect(out.weights[2]).toBeCloseTo(0.5);
    expect(out.spans).toEqual([
      [
        { start: 1, span: 1 },
        { start: 2, span: 2 },
      ],
      [{ start: 1, span: 3 }],
      [
        { start: 1, span: 2 },
        { start: 3, span: 1 },
      ],
    ]);
  });

  it("deduplicates matching breakpoints within epsilon", () => {
    const out = crossTracks([
      [1 / 3, 1 / 3, 1 / 3],
      [1 / 3, 2 / 3],
    ]);
    expect(out.weights.length).toBe(3);
    expect(out.spans[1]).toEqual([
      { start: 1, span: 1 },
      { start: 2, span: 2 },
    ]);
  });
});

describe("layoutTrackSize", () => {
  const base = { viewport: 1000, gap: 10, columnCount: 4, index: 0, isActive: true, minSize: 200 };

  it("returns null for 'none' or unmeasured viewports", () => {
    expect(layoutTrackSize("none", base)).toBeNull();
    expect(layoutTrackSize("halves", { ...base, viewport: 0 })).toBeNull();
    expect(layoutTrackSize("halves", { ...base, columnCount: 0 })).toBeNull();
  });

  it("sizes 'single', 'halves', and 'thirds' to fill the viewport with gutters accounted for", () => {
    // single: 1000 - 2*10 = 980
    expect(layoutTrackSize("single", base)).toBe(980);
    // halves: (1000 - 3*10) / 2 = 485 -> 2 cols + 3 gutters = 1000
    expect(layoutTrackSize("halves", base)).toBe(485);
    // thirds: (1000 - 4*10) / 3 = 320 -> 3 cols + 4 gutters = 1000
    expect(layoutTrackSize("thirds", base)).toBe(320);
  });

  it("sizes 'primary' as golden 62/38 split (col 0 + sidecar = viewport)", () => {
    const p = layoutTrackSize("primary", { ...base, index: 0 }) ?? 0;
    const s = layoutTrackSize("primary", { ...base, index: 1 }) ?? 0;
    expect(p).toBeGreaterThan(s);
    expect(p + s + 3 * base.gap).toBe(base.viewport);
  });

  it("sizes 'focus' by expanding the active column and keeping neighbours compact", () => {
    const active = layoutTrackSize("focus", { ...base, isActive: true }) ?? 0;
    const inactive = layoutTrackSize("focus", { ...base, isActive: false }) ?? 0;
    expect(active).toBeGreaterThan(inactive);
    expect(active + inactive + 3 * base.gap).toBe(base.viewport);
  });

  it("sizes 'fit' equally across all columns, flooring at minSize before scrolling", () => {
    // 2 cols: (1000 - 30) / 2 = 485
    expect(layoutTrackSize("fit", { ...base, columnCount: 2 })).toBe(485);
    // 4 cols: (1000 - 50) / 4 = 237
    expect(layoutTrackSize("fit", { ...base, columnCount: 4 })).toBe(237);
    // 6 cols: (1000 - 70) / 6 = 155 < 200 -> floors at 200
    expect(layoutTrackSize("fit", { ...base, columnCount: 6 })).toBe(200);
  });

  it("clamps to minSize on narrow viewports without exceeding the viewport", () => {
    // thirds on 500px: (500 - 40)/3 = 153 < 200 -> floors at 200
    expect(layoutTrackSize("thirds", { ...base, viewport: 500, minSize: 200 })).toBe(200);
    // single on 180px: full is 160 < minSize 200 -> caps floor at 160
    expect(layoutTrackSize("single", { ...base, viewport: 180, minSize: 200 })).toBe(160);
  });
});
