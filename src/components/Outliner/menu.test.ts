import { describe, expect, it, vi } from "vitest";
import { turnInto, turnKind } from "./blocks";
import {
  defaultMenuItems,
  deleteLabel,
  findReferences,
  leadTone,
  MAX_REFERENCES,
  type MenuFacts,
  type MenuRun,
  markText,
  subtreeIds,
} from "./menu";
import { duplicateSubtree } from "./tree";
import type { Bullet, OutlinerValue } from "./types";

const tree: OutlinerValue = [
  {
    id: "a",
    content: "Alpha",
    children: [
      { id: "a1", content: "see ((b)) and ((c))" },
      { id: "a2", content: "{{embed ((b))}}" },
    ],
  },
  {
    id: "b",
    content: "Beta, which names itself: ((b))",
    children: [{ id: "b1", content: "leaf" }],
  },
  { id: "c", content: "Gamma \\((b)) is escaped" },
  { id: "d", content: "points under beta: ((b1))" },
];

const block = (id: string): Bullet => {
  const find = (list: Bullet[]): Bullet | undefined => {
    for (const bullet of list) {
      if (bullet.id === id) return bullet;
      const below = bullet.children && find(bullet.children);
      if (below) return below;
    }
    return undefined;
  };
  const found = find(tree);
  if (!found) throw new Error(`no block ${id}`);
  return found;
};

const noMoves = { outdent: false, indent: false, moveUp: false, moveDown: false };
const allMoves = { outdent: true, indent: true, moveUp: true, moveDown: true };

function facts(over: Partial<MenuFacts> = {}): MenuFacts {
  return {
    blocks: [block("b")],
    readOnly: false,
    holdsRoot: false,
    moves: allMoves,
    zoomable: true,
    links: null,
    references: [],
    under: 0,
    orphaned: 0,
    mac: false,
    ...over,
  };
}

function run(): MenuRun {
  return {
    copy: vi.fn(),
    edit: vi.fn(),
    duplicate: vi.fn(),
    turn: vi.fn(),
    remove: vi.fn(),
    move: vi.fn(),
    zoom: vi.fn(),
    fold: vi.fn(),
    jump: vi.fn(),
  };
}

const ids = (f: MenuFacts) => defaultMenuItems(f, run()).map((item) => item.id);

describe("subtreeIds", () => {
  it("holds the blocks and every block under them", () => {
    expect([...subtreeIds([block("a"), block("c")])]).toEqual(["a", "a1", "a2", "c"]);
  });
});

describe("findReferences", () => {
  it("finds the blocks that refer to a target, an embed among them, in document order", () => {
    expect(findReferences(tree, new Set(["b"])).map((b) => b.id)).toEqual(["a1", "a2"]);
  });

  it("does not count a block's reference to itself, nor an escaped one", () => {
    const found = findReferences(tree, new Set(["b"])).map((b) => b.id);
    expect(found).not.toContain("b");
    expect(found).not.toContain("c");
  });

  it("finds what a delete leaves pointing at nothing: references from outside the subtree", () => {
    const removed = subtreeIds([block("b")]);
    expect(findReferences(tree, removed, removed).map((b) => b.id)).toEqual(["a1", "a2", "d"]);
  });
});

describe("deleteLabel", () => {
  it("names what goes with the block", () => {
    expect(deleteLabel(1, 0, 0)).toBe("Delete");
    expect(deleteLabel(1, 1, 0)).toBe("Delete with 1 block under it");
    expect(deleteLabel(1, 4, 0)).toBe("Delete with 4 blocks under it");
    expect(deleteLabel(3, 0, 0)).toBe("Delete 3 blocks");
    expect(deleteLabel(3, 5, 0)).toBe("Delete 3 blocks with 5 under them");
  });

  it("names the references it breaks", () => {
    expect(deleteLabel(1, 0, 1)).toBe("Delete (referenced by 1 block)");
    expect(deleteLabel(1, 4, 3)).toBe("Delete with 4 blocks under it (referenced by 3 blocks)");
  });
});

describe("defaultMenuItems", () => {
  it("lists copy, edit, move, view and delete for one block, the reference first", () => {
    expect(ids(facts())).toEqual([
      "copy-reference",
      "copy-id",
      "copy-embed",
      "copy-markdown",
      "edit",
      "duplicate",
      "turn-into",
      "move-up",
      "move-down",
      "indent",
      "outdent",
      "zoom",
      "fold",
      "delete",
    ]);
  });

  it("sets each group apart by a rule, and never the first item", () => {
    const items = defaultMenuItems(facts(), run());
    expect(items.filter((item) => item.separatorBefore).map((item) => item.id)).toEqual([
      "edit",
      "move-up",
      "zoom",
      "delete",
    ]);
  });

  it("offers the link only with addresses", () => {
    expect(ids(facts())).not.toContain("copy-link");
    const actions = run();
    const link = defaultMenuItems(facts({ links: ["https://x.test/b"] }), actions).find(
      (item) => item.id === "copy-link",
    );
    link?.onSelect?.();
    expect(actions.copy).toHaveBeenCalledWith("https://x.test/b");
  });

  it("copies the reference, the id, the embed and the markdown", () => {
    const actions = run();
    const items = defaultMenuItems(facts(), actions);
    const choose = (id: string) => items.find((item) => item.id === id)?.onSelect?.();
    choose("copy-reference");
    expect(actions.copy).toHaveBeenLastCalledWith("((b))");
    choose("copy-id");
    expect(actions.copy).toHaveBeenLastCalledWith("b");
    choose("copy-embed");
    expect(actions.copy).toHaveBeenLastCalledWith("{{embed ((b))}}");
    choose("copy-markdown");
    expect(actions.copy).toHaveBeenLastCalledWith("- Beta, which names itself: ((b))\n  - leaf");
  });

  it("acts on several blocks: one line each, no edit and no zoom", () => {
    const several = facts({ blocks: [block("a"), block("b")] });
    const actions = run();
    const items = defaultMenuItems(several, actions);
    expect(items.map((item) => item.id)).not.toContain("edit");
    expect(items.map((item) => item.id)).not.toContain("zoom");
    expect(items[0]?.label).toBe("Copy block references");
    items[0]?.onSelect?.();
    expect(actions.copy).toHaveBeenCalledWith("((a))\n((b))");
  });

  it("keeps copy and view in read-only mode", () => {
    expect(ids(facts({ readOnly: true }))).toEqual([
      "copy-reference",
      "copy-id",
      "copy-embed",
      "copy-markdown",
      "zoom",
      "fold",
    ]);
  });

  it("leaves the view's root where it is", () => {
    expect(ids(facts({ holdsRoot: true }))).toEqual([
      "copy-reference",
      "copy-id",
      "copy-embed",
      "copy-markdown",
      "edit",
      "turn-into",
    ]);
  });

  it("disables a move that would change nothing", () => {
    const items = defaultMenuItems(facts({ moves: { ...noMoves, indent: true } }), run());
    const disabled = (id: string) => items.find((item) => item.id === id)?.disabled;
    expect(disabled("indent")).toBe(false);
    expect(disabled("outdent")).toBe(true);
    expect(disabled("move-up")).toBe(true);
    expect(disabled("move-down")).toBe(true);
  });

  it("offers unfold for a folded block, and neither for a leaf", () => {
    const folded: Bullet = { ...block("b"), collapsed: true };
    expect(ids(facts({ blocks: [folded] }))).toContain("unfold");
    expect(ids(facts({ blocks: [folded] }))).not.toContain("fold");
    const leaf = ids(facts({ blocks: [block("c")] }));
    expect(leaf).not.toContain("fold");
    expect(leaf).not.toContain("unfold");
  });

  it("lists the referring blocks under a heading, and jumps to one", () => {
    const actions = run();
    const items = defaultMenuItems(facts({ references: [block("a1"), block("a2")] }), actions);
    const first = items.find((item) => item.id === "reference:a1");
    expect(first?.group).toBe("Referenced by");
    expect(first?.separatorBefore).toBe(true);
    expect(first?.label).toBe("see b and c");
    expect(items.find((item) => item.id === "reference:a2")?.group).toBeUndefined();
    first?.onSelect?.();
    expect(actions.jump).toHaveBeenCalledWith("a1");
  });

  it("counts the referring blocks past the first eight", () => {
    const many = Array.from({ length: MAX_REFERENCES + 3 }, (_, i) => ({
      id: `r${i}`,
      content: `ref ${i} ((b))`,
    }));
    const items = defaultMenuItems(facts({ references: many }), run());
    expect(items.filter((item) => item.id.startsWith("reference:"))).toHaveLength(MAX_REFERENCES);
    const more = items.find((item) => item.id === "references-more");
    expect(more?.label).toBe("and 3 more");
    expect(more?.disabled).toBe(true);
  });

  it("writes chords for the platform", () => {
    const chordOf = (mac: boolean) =>
      defaultMenuItems(facts({ mac }), run()).find((item) => item.id === "move-up")?.shortcut;
    expect(chordOf(false)).toBe("Alt+Shift+↑");
    expect(chordOf(true)).toBe("⌥⇧↑");
  });

  it("marks delete as the item that destroys, with what it removes", () => {
    const item = defaultMenuItems(facts({ under: 1, orphaned: 2 }), run()).find(
      (entry) => entry.id === "delete",
    );
    expect(item?.tone).toBe("danger");
    expect(item?.label).toBe("Delete with 1 block under it (referenced by 2 blocks)");
  });
});

describe("duplicateSubtree", () => {
  it("puts a copy with new ids after the block", () => {
    let n = 0;
    const result = duplicateSubtree(tree, "b", () => `new${++n}`);
    expect(result?.copyId).toBe("new1");
    const top = result?.value.map((b) => b.id);
    expect(top).toEqual(["a", "b", "new1", "c", "d"]);
    const copy = result?.value[2];
    expect(copy?.content).toBe(block("b").content);
    expect(copy?.children?.map((b) => b.id)).toEqual(["new2"]);
    expect(copy?.children?.[0]?.content).toBe("leaf");
  });

  it("leaves the original as it was", () => {
    const result = duplicateSubtree(tree, "b", () => "x");
    expect(result?.value[1]).toBe(tree[1]);
  });

  it("gives null for an id that is not in the tree", () => {
    expect(duplicateSubtree(tree, "nope", () => "x")).toBeNull();
  });
});

describe("marks", () => {
  it("a sign takes the tone of its strongest mark", () => {
    expect(
      leadTone([
        { label: "a", tone: "success" },
        { label: "b", tone: "warning" },
      ]),
    ).toBe("warning");
    expect(
      leadTone([
        { label: "a", tone: "primary" },
        { label: "b", tone: "danger" },
      ]),
    ).toBe("danger");
    expect(leadTone([{ label: "a" }, { label: "b", tone: "success" }])).toBe("success");
  });

  it("has no tone when no mark has one", () => {
    expect(leadTone([{ label: "a" }])).toBeNull();
    expect(leadTone([])).toBeNull();
  });

  it("reads as its source and what it says", () => {
    expect(markText({ label: "The value is no number", source: "schema" })).toBe(
      "schema: The value is no number",
    );
    expect(markText({ label: "Saved" })).toBe("Saved");
  });
});

describe("turn into", () => {
  it("reads which kind a block is", () => {
    expect(turnKind("plain")).toBe("text");
    expect(turnKind("## Title")).toBe("heading2");
    expect(turnKind("[x] done")).toBe("task");
    expect(turnKind("3. third")).toBe("numbered");
    expect(turnKind("> said")).toBe("quote");
    expect(turnKind("revenue:: 12")).toBeNull();
    expect(turnKind("```js\ncode\n```")).toBeNull();
    expect(turnKind("{{table}}")).toBeNull();
  });

  it("takes the old kind's marks off and puts the new kind's on", () => {
    expect(turnInto("plain", "heading2")).toBe("## plain");
    expect(turnInto("## Title", "heading1")).toBe("# Title");
    expect(turnInto("## Title", "text")).toBe("Title");
    expect(turnInto("[x] done", "text")).toBe("done");
    expect(turnInto("[ ] todo", "numbered")).toBe("1. todo");
    expect(turnInto("3. third", "task")).toBe("[ ] third");
    expect(turnInto("plain", "task")).toBe("[ ] plain");
  });

  it("quotes every line, and takes the quote off every line", () => {
    expect(turnInto("one\ntwo", "quote")).toBe("> one\n> two");
    expect(turnInto("> one\n> two", "text")).toBe("one\ntwo");
    expect(turnInto("> one\n> two", "heading3")).toBe("### one\ntwo");
  });

  it("leaves a block alone that is of no kind it turns", () => {
    expect(turnInto("revenue:: 12", "heading1")).toBe("revenue:: 12");
  });

  it("is a submenu whose choices turn the blocks; the kind they all are is no choice", () => {
    const actions = run();
    const item = defaultMenuItems(
      facts({ blocks: [{ id: "h", content: "## Title" }] }),
      actions,
    ).find((entry) => entry.id === "turn-into");
    expect(item?.onSelect).toBeUndefined();
    expect(item?.items?.map((entry) => entry.label)).toEqual([
      "Text",
      "Heading 1",
      "Heading 2",
      "Heading 3",
      "Task",
      "Numbered item",
      "Quote",
    ]);
    expect(item?.items?.filter((entry) => entry.disabled).map((entry) => entry.id)).toEqual([
      "turn-into:heading2",
    ]);
    item?.items?.find((entry) => entry.id === "turn-into:task")?.onSelect?.();
    expect(actions.turn).toHaveBeenCalledWith("task");
  });

  it("is absent when one of the blocks is of no kind it turns, and in read-only mode", () => {
    const mixed = facts({
      blocks: [
        { id: "a", content: "plain" },
        { id: "p", content: "revenue:: 12" },
      ],
    });
    expect(ids(mixed)).not.toContain("turn-into");
    expect(ids(facts({ readOnly: true }))).not.toContain("turn-into");
  });
});
