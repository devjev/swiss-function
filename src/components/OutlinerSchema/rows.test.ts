import { describe, expect, it } from "vitest";
import {
  deleteSubtree,
  duplicateSubtree,
  flatVisible,
  indent,
  insertAfter,
  moveDown,
  moveUp,
  outdent,
  updateContent,
} from "../Outliner/tree";
import type { OutlinerValue } from "../Outliner/types";
import { changedRows, OUTLINE_KEYS, type OutlineRows, readOutline, readValue } from "./rows";

const TREE: OutlinerValue = [
  {
    id: "acme",
    content: "Acme GmbH #customer",
    children: [
      { id: "p1", content: "country:: [[Switzerland]]" },
      { id: "p2", content: "revenue:: 1'200'000" },
      { id: "p3", content: "since:: @2019-03-01" },
      { id: "p4", content: "contacts:: [[Ada]], [[Ben]]" },
    ],
  },
  { id: "visit", content: "[ ] Visit ((acme)) on @2026-01-15 and @2026-01-15 again" },
  { id: "show", content: "{{embed ((acme))}}" },
  { id: "code", content: "```kb\nkey(X) :- revenue(X, N). % ((acme)) #tag\n```" },
];

describe("readValue", () => {
  it("reads a number as formatNumber writes it", () => {
    expect(readValue("12").number).toBe(12);
    expect(readValue("-3.5").number).toBe(-3.5);
    expect(readValue("1'200'000").number).toBe(1200000);
    expect(readValue("1’284’500.50").number).toBe(1284500.5);
    expect(readValue("  42 ").number).toBe(42);
  });

  it("reads no number from a value that is not one as a whole", () => {
    for (const text of ["12 kg", "about 400k", "1,200", "1'20", "12.", "1e6", "", "CHF 5"]) {
      expect(readValue(text).number, text).toBeNull();
    }
  });

  it("reads a day with or without the @, and only a day of the calendar", () => {
    expect(readValue("@2019-03-01").day).toBe("2019-03-01");
    expect(readValue("2024-02-29").day).toBe("2024-02-29");
    expect(readValue("2023-02-29").day).toBeNull();
    expect(readValue("2019-13-01").day).toBeNull();
    expect(readValue("on @2019-03-01").day).toBeNull();
  });

  it("reads one reference as the target, with its kind", () => {
    expect(readValue("[[Switzerland]]")).toMatchObject({
      target: "Switzerland",
      targetKind: "page",
    });
    expect(readValue("((b4))")).toMatchObject({ target: "b4", targetKind: "block" });
    expect(readValue("#customer")).toMatchObject({ target: "customer", targetKind: "tag" });
    expect(readValue("#[[Key account]]")).toMatchObject({
      target: "Key account",
      targetKind: "tag",
    });
  });

  it("reads no target from two references or from a reference in a sentence", () => {
    expect(readValue("[[Ada]], [[Ben]]").target).toBeNull();
    expect(readValue("see [[Ada]]").target).toBeNull();
    expect(readValue("[[Ada]]").number).toBeNull();
  });

  it("reads a truth value from yes, no, true and false, in any case", () => {
    expect(readValue("yes").flag).toBe(true);
    expect(readValue("True").flag).toBe(true);
    expect(readValue("no").flag).toBe(false);
    expect(readValue("FALSE").flag).toBe(false);
    expect(readValue("maybe").flag).toBeNull();
    expect(readValue("1").flag).toBeNull();
  });

  it("fills one type at most", () => {
    for (const text of ["12", "@2019-03-01", "[[x]]", "yes", "plain"]) {
      const typed = readValue(text);
      const set = [typed.number, typed.day, typed.flag, typed.target].filter((v) => v !== null);
      expect(set.length, text).toBeLessThanOrEqual(1);
    }
  });
});

describe("readOutline", () => {
  const rows = readOutline(TREE);

  it("gives every block a row, in document order, with its kind", () => {
    expect(rows.blocks.map((b) => `${b.id}:${b.kind}`)).toEqual([
      "acme:text",
      "p1:property",
      "p2:property",
      "p3:property",
      "p4:property",
      "visit:text",
      "show:embed",
      "code:code",
    ]);
    expect(rows.blocks[0]?.text).toBe("Acme GmbH #customer");
  });

  it("places the roots and the children, from 1", () => {
    expect(rows.roots).toEqual([
      { block: "acme", place: 1 },
      { block: "visit", place: 2 },
      { block: "show", place: 3 },
      { block: "code", place: 4 },
    ]);
    expect(rows.children).toEqual([
      { parent: "acme", child: "p1", place: 1 },
      { parent: "acme", child: "p2", place: 2 },
      { parent: "acme", child: "p3", place: 3 },
      { parent: "acme", child: "p4", place: 4 },
    ]);
  });

  it("reads a property onto its parent, its value into the type it fits", () => {
    expect(rows.properties).toEqual([
      {
        id: "p1",
        block: "acme",
        key: "country",
        value: "[[Switzerland]]",
        number: null,
        day: null,
        flag: null,
        target: "Switzerland",
        targetKind: "page",
      },
      {
        id: "p2",
        block: "acme",
        key: "revenue",
        value: "1'200'000",
        number: 1200000,
        day: null,
        flag: null,
        target: null,
        targetKind: null,
      },
      {
        id: "p3",
        block: "acme",
        key: "since",
        value: "@2019-03-01",
        number: null,
        day: "2019-03-01",
        flag: null,
        target: null,
        targetKind: null,
      },
      {
        id: "p4",
        block: "acme",
        key: "contacts",
        value: "[[Ada]], [[Ben]]",
        number: null,
        day: null,
        flag: null,
        target: null,
        targetKind: null,
      },
    ]);
  });

  it("reads no property from a block at the top level", () => {
    expect(readOutline([{ id: "x", content: "status:: open" }]).properties).toEqual([]);
  });

  it("lists the references of each block once, and none from code", () => {
    expect(rows.links).toEqual([
      { block: "acme", target: "customer", kind: "tag" },
      { block: "p1", target: "Switzerland", kind: "page" },
      { block: "p4", target: "Ada", kind: "page" },
      { block: "p4", target: "Ben", kind: "page" },
      { block: "visit", target: "acme", kind: "block" },
      { block: "show", target: "acme", kind: "embed" },
    ]);
  });

  it("lists the tasks and the days", () => {
    expect(rows.tasks).toEqual([{ block: "visit", state: "todo" }]);
    expect(rows.dates).toEqual([
      { block: "p3", day: "2019-03-01" },
      { block: "visit", day: "2026-01-15" },
    ]);
  });

  it("leaves no column of a table null but a property's typed ones", () => {
    for (const table of ["blocks", "roots", "children", "links", "tasks", "dates"] as const) {
      for (const row of rows[table]) {
        expect(Object.values(row), table).not.toContain(null);
        expect(Object.values(row), table).not.toContain(undefined);
      }
    }
  });
});

/** A random sequence that is the same on every run (mulberry32). */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A table as a database with a primary key holds it: rows by their key. */
type Store = { [T in keyof OutlineRows]: Map<string, OutlineRows[T][number]> };

function keyOf(table: keyof OutlineRows, row: object): string {
  const columns = OUTLINE_KEYS[table] as readonly string[];
  return JSON.stringify(columns.map((column) => (row as Record<string, unknown>)[column]));
}

function store(rows: OutlineRows): Store {
  const out = {} as Record<string, Map<string, object>>;
  for (const table of Object.keys(OUTLINE_KEYS) as (keyof OutlineRows)[]) {
    const map = new Map<string, object>();
    for (const row of rows[table]) {
      const key = keyOf(table, row);
      if (map.has(key)) throw new Error(`${table}: two rows with the key ${key}`);
      map.set(key, row);
    }
    out[table] = map;
  }
  return out as Store;
}

/** Deletes by key, then inserts, as a consumer does. A delete of a row that
 *  is not there, or an insert over a row that is, is a fault of the changes. */
function apply(db: Store, changes: ReturnType<typeof changedRows>): void {
  for (const table of Object.keys(OUTLINE_KEYS) as (keyof OutlineRows)[]) {
    const map = db[table] as Map<string, object>;
    for (const row of changes.deleted[table]) {
      const key = keyOf(table, row);
      if (!map.has(key)) throw new Error(`${table}: deleted a row that is not there: ${key}`);
      expect(map.get(key)).toEqual(row);
      map.delete(key);
    }
  }
  for (const table of Object.keys(OUTLINE_KEYS) as (keyof OutlineRows)[]) {
    const map = db[table] as Map<string, object>;
    for (const row of changes.inserted[table]) {
      const key = keyOf(table, row);
      if (map.has(key)) throw new Error(`${table}: inserted over a row: ${key}`);
      map.set(key, row);
    }
  }
}

const sorted = (db: Store) =>
  Object.fromEntries(
    Object.entries(db).map(([table, map]) => [
      table,
      [...(map as Map<string, object>).entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    ]),
  );

const count = (rows: OutlineRows) =>
  Object.values(rows).reduce((sum, table) => sum + table.length, 0);

describe("changedRows", () => {
  it("is empty for the same tree and for an equal one", () => {
    expect(changedRows(TREE, TREE).empty).toBe(true);
    expect(changedRows(TREE, structuredClone(TREE)).empty).toBe(true);
  });

  it("a keystroke changes the block's own rows and nothing else", () => {
    const after = updateContent(TREE, "p2", "revenue:: 1'300'000");
    const changes = changedRows(TREE, after);
    expect(changes.deleted.blocks).toEqual([
      { id: "p2", text: "revenue:: 1'200'000", kind: "property" },
    ]);
    expect(changes.inserted.blocks).toEqual([
      { id: "p2", text: "revenue:: 1'300'000", kind: "property" },
    ]);
    expect(changes.inserted.properties.map((p) => p.number)).toEqual([1300000]);
    expect(count(changes.deleted)).toBe(2);
    expect(count(changes.inserted)).toBe(2);
  });

  it("a move changes places, and leaves the text and the links alone", () => {
    const after = moveDown(TREE, "acme");
    const changes = changedRows(TREE, after);
    expect(changes.deleted.blocks).toEqual([]);
    expect(changes.inserted.links).toEqual([]);
    // The rows follow the order of the new tree.
    expect(changes.deleted.roots).toEqual([
      { block: "visit", place: 2 },
      { block: "acme", place: 1 },
    ]);
    expect(changes.inserted.roots).toEqual([
      { block: "visit", place: 1 },
      { block: "acme", place: 2 },
    ]);
    expect(count(changes.deleted)).toBe(2);
  });

  it("a property that changes parent is read onto the new one", () => {
    const tree: OutlinerValue = [
      { id: "a", content: "A", children: [{ id: "p", content: "size:: 3" }] },
      { id: "b", content: "B" },
    ];
    // The property leaves A for the top level, then goes under B.
    const top = outdent(tree, "p");
    expect(changedRows(tree, top).deleted.properties.map((p) => p.block)).toEqual(["a"]);
    expect(changedRows(tree, top).inserted.properties).toEqual([]);
    const under = indent(moveDown(top, "p"), "p");
    expect(changedRows(top, under).inserted.properties.map((p) => p.block)).toEqual(["b"]);
  });

  it("a deleted block takes the rows of everything under it", () => {
    const changes = changedRows(TREE, deleteSubtree(TREE, "acme"));
    expect(changes.deleted.blocks.map((b) => b.id).sort()).toEqual([
      "acme",
      "p1",
      "p2",
      "p3",
      "p4",
    ]);
    expect(changes.deleted.properties).toHaveLength(4);
    expect(changes.inserted.blocks).toEqual([]);
    // The blocks after it move up a place.
    expect(changes.inserted.roots.map((r) => r.block)).toEqual(["visit", "show", "code"]);
  });

  it("applied to the rows of one tree it gives the rows of the next, through 400 random edits", () => {
    const random = seededRandom(115);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
    const texts = [
      "plain text",
      "revenue:: 1'200'000",
      "revenue:: about 400k",
      "country:: [[Switzerland]]",
      "since:: @2019-03-01",
      "[ ] call ((acme)) #todo",
      "[x] done on @2026-01-15",
      "see [[Ada]] and [[Ben]] and [[Ada]]",
      "{{embed ((visit))}}",
      "# Heading with #tag",
      "",
    ];
    let tree = TREE;
    const db = store(readOutline(tree));
    let made = 0;
    for (let step = 0; step < 400; step++) {
      const ids = flatVisible(tree).map((f) => f.id);
      const id = pick(ids);
      let next = tree;
      switch (Math.floor(random() * 8)) {
        case 0:
          next = updateContent(tree, id, pick(texts));
          break;
        case 1:
          next = indent(tree, id);
          break;
        case 2:
          next = outdent(tree, id);
          break;
        case 3:
          next = moveUp(tree, id);
          break;
        case 4:
          next = moveDown(tree, id);
          break;
        case 5:
          // Keep a few blocks to edit.
          if (ids.length > 4) next = deleteSubtree(tree, id);
          break;
        case 6:
          next = insertAfter(tree, id, { id: `n${++made}`, content: pick(texts) });
          break;
        default:
          next = duplicateSubtree(tree, id, () => `n${++made}`)?.value ?? tree;
      }
      apply(db, changedRows(tree, next));
      tree = next;
      expect(sorted(db), `after step ${step}`).toEqual(sorted(store(readOutline(tree))));
    }
    expect(made).toBeGreaterThan(50);
  });
});
