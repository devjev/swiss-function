/**
 * The block menu's content: what the outline knows about the blocks the menu
 * was opened on, and the default items made from it. Pure, so the list can be
 * tested without a menu on screen; Outliner.tsx gathers the facts and gives
 * the actions.
 */

import { type TurnKind, turnKind } from "./blocks";
import { toMarkdownList } from "./clipboard";
import { blockRefs } from "./markdown-extensions";
import type { StructureMoves } from "./toolbar";
import type {
  Bullet,
  BulletId,
  OutlinerMark,
  OutlinerMarkTone,
  OutlinerMenuItem,
  OutlinerValue,
} from "./types";
import { plainLabel } from "./zoom";

/** How many referring blocks the menu lists before it counts the rest. */
export const MAX_REFERENCES = 8;
/** The longest label of a referring block, in characters. */
const REFERENCE_LABEL = 48;

/** The ids of `blocks` and of every block under them. */
export function subtreeIds(blocks: readonly Bullet[]): Set<BulletId> {
  const out = new Set<BulletId>();
  const walk = (list: readonly Bullet[]) => {
    for (const bullet of list) {
      out.add(bullet.id);
      if (bullet.children) walk(bullet.children);
    }
  };
  walk(blocks);
  return out;
}

/** The blocks of `tree` whose text refers to one of `targets` with `((id))`,
 *  in document order. Blocks in `skip` are passed over: a block does not count
 *  as a reference to itself, and a block that a delete removes does not count
 *  as one left pointing at nothing. */
export function findReferences(
  tree: OutlinerValue,
  targets: ReadonlySet<BulletId>,
  skip: ReadonlySet<BulletId> = targets,
): Bullet[] {
  const out: Bullet[] = [];
  const walk = (list: readonly Bullet[]) => {
    for (const bullet of list) {
      if (
        !skip.has(bullet.id) &&
        bullet.content.includes("((") &&
        blockRefs(bullet.content).some((id) => targets.has(id))
      ) {
        out.push(bullet);
      }
      if (bullet.children) walk(bullet.children);
    }
  };
  walk(tree);
  return out;
}

/** What the outline knows about the blocks a menu was opened on. */
export interface MenuFacts {
  /** The blocks the items act on, top to bottom. */
  blocks: readonly Bullet[];
  readOnly: boolean;
  /** One of the blocks is the view's root (the zoomed block, or the block an
   *  embedded outline shows): it stays where it is and always shows its
   *  children. */
  holdsRoot: boolean;
  /** Which structure commands would change the tree. */
  moves: StructureMoves;
  zoomable: boolean;
  /** The blocks' addresses, as `blockHref` gives them; null without the prop. */
  links: readonly string[] | null;
  /** The blocks that refer to one of `blocks`. */
  references: readonly Bullet[];
  /** How many blocks stand under `blocks`. */
  under: number;
  /** How many blocks outside `blocks` refer to a block that a delete removes. */
  orphaned: number;
  /** Chords are written for a Mac. */
  mac: boolean;
}

/** What the items do. Each acts on the facts' blocks. */
export interface MenuRun {
  copy: (text: string) => void;
  edit: () => void;
  duplicate: () => void;
  /** Make every block another kind. */
  turn: (kind: TurnKind) => void;
  remove: () => void;
  move: (command: keyof StructureMoves) => void;
  zoom: () => void;
  fold: (collapsed: boolean) => void;
  /** Go to a block that refers to this one. */
  jump: (id: BulletId) => void;
}

const TURNS: readonly (readonly [TurnKind, string])[] = [
  ["text", "Text"],
  ["heading1", "Heading 1"],
  ["heading2", "Heading 2"],
  ["heading3", "Heading 3"],
  ["task", "Task"],
  ["numbered", "Numbered item"],
  ["quote", "Quote"],
];

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What "Delete" says it removes, and what it leaves pointing at nothing. */
export function deleteLabel(blocks: number, under: number, orphaned: number): string {
  let label = "Delete";
  if (blocks > 1) {
    label += ` ${blocks} blocks`;
    if (under > 0) label += ` with ${under} under them`;
  } else if (under > 0) {
    label += ` with ${count(under, "block", "blocks")} under it`;
  }
  if (orphaned > 0) label += ` (referenced by ${count(orphaned, "block", "blocks")})`;
  return label;
}

function cut(text: string): string {
  return text.length > REFERENCE_LABEL ? `${text.slice(0, REFERENCE_LABEL - 1).trimEnd()}…` : text;
}

/** The default items of the block menu. */
export function defaultMenuItems(facts: MenuFacts, run: MenuRun): OutlinerMenuItem[] {
  const { blocks, readOnly, holdsRoot, moves, mac } = facts;
  const one = blocks.length === 1 ? blocks[0] : undefined;
  const several = blocks.length > 1;
  const ids = blocks.map((b) => b.id);
  const items: OutlinerMenuItem[] = [];
  let group = false;
  /** Add an item; the first one after `rule()` gets the rule above it. */
  const add = (item: OutlinerMenuItem) => {
    items.push(group && items.length > 0 ? { ...item, separatorBefore: true } : item);
    group = false;
  };
  const rule = () => {
    group = true;
  };
  const chord = (macKeys: string, keys: string) => (mac ? macKeys : keys);

  // --- Copy ---
  add({
    id: "copy-reference",
    label: several ? "Copy block references" : "Copy block reference",
    onSelect: () => run.copy(ids.map((id) => `((${id}))`).join("\n")),
  });
  add({
    id: "copy-id",
    label: several ? "Copy ids" : "Copy id",
    onSelect: () => run.copy(ids.join("\n")),
  });
  const { links } = facts;
  if (links) {
    add({
      id: "copy-link",
      label: several ? "Copy links" : "Copy link",
      onSelect: () => run.copy(links.join("\n")),
    });
  }
  add({
    id: "copy-embed",
    label: several ? "Copy embeds" : "Copy embed",
    onSelect: () => run.copy(ids.map((id) => `{{embed ((${id}))}}`).join("\n")),
  });
  add({
    id: "copy-markdown",
    label: "Copy as Markdown",
    onSelect: () => run.copy(toMarkdownList([...blocks])),
  });

  // --- Edit ---
  if (!readOnly) {
    rule();
    if (one) add({ id: "edit", label: "Edit", shortcut: "F2", onSelect: run.edit });
    if (!holdsRoot) add({ id: "duplicate", label: "Duplicate", onSelect: run.duplicate });
    // Every block must be of a kind that can turn; the kind that all of them
    // already are is no choice.
    const kinds = blocks.map((block) => turnKind(block.content));
    if (kinds.length > 0 && kinds.every((kind) => kind !== null)) {
      const all = kinds.every((kind) => kind === kinds[0]) ? kinds[0] : null;
      add({
        id: "turn-into",
        label: "Turn into",
        items: TURNS.map(([kind, label]) => ({
          id: `turn-into:${kind}`,
          label,
          disabled: kind === all,
          onSelect: () => run.turn(kind),
        })),
      });
    }

    // --- Move ---
    if (!holdsRoot) {
      rule();
      add({
        id: "move-up",
        label: "Move up",
        shortcut: chord("⌥⇧↑", "Alt+Shift+↑"),
        disabled: !moves.moveUp,
        onSelect: () => run.move("moveUp"),
      });
      add({
        id: "move-down",
        label: "Move down",
        shortcut: chord("⌥⇧↓", "Alt+Shift+↓"),
        disabled: !moves.moveDown,
        onSelect: () => run.move("moveDown"),
      });
      add({
        id: "indent",
        label: "Indent",
        shortcut: "Tab",
        disabled: !moves.indent,
        onSelect: () => run.move("indent"),
      });
      add({
        id: "outdent",
        label: "Outdent",
        shortcut: chord("⇧Tab", "Shift+Tab"),
        disabled: !moves.outdent,
        onSelect: () => run.move("outdent"),
      });
    }
  }

  // --- View ---
  rule();
  if (one && facts.zoomable && !holdsRoot) {
    add({ id: "zoom", label: "Zoom in", shortcut: chord("⌘.", "Ctrl+."), onSelect: run.zoom });
  }
  if (!holdsRoot) {
    const parents = blocks.filter((b) => (b.children?.length ?? 0) > 0);
    if (parents.some((b) => !b.collapsed)) {
      add({
        id: "fold",
        label: "Fold",
        shortcut: chord("⌘↑", "Ctrl+↑"),
        onSelect: () => run.fold(true),
      });
    } else if (parents.length > 0) {
      add({
        id: "unfold",
        label: "Unfold",
        shortcut: chord("⌘↓", "Ctrl+↓"),
        onSelect: () => run.fold(false),
      });
    }
  }

  // --- References ---
  const { references } = facts;
  if (references.length > 0) {
    rule();
    references.slice(0, MAX_REFERENCES).forEach((bullet, index) => {
      add({
        id: `reference:${bullet.id}`,
        label: cut(plainLabel(bullet.content)) || "Empty block",
        ...(index === 0 ? { group: "Referenced by" } : null),
        onSelect: () => run.jump(bullet.id),
      });
    });
    const rest = references.length - MAX_REFERENCES;
    if (rest > 0) {
      add({ id: "references-more", label: `and ${rest} more`, disabled: true, onSelect: () => {} });
    }
  }

  // --- Delete ---
  if (!readOnly && !holdsRoot) {
    rule();
    add({
      id: "delete",
      label: deleteLabel(blocks.length, facts.under, facts.orphaned),
      tone: "danger",
      shortcut: "Del",
      onSelect: run.remove,
    });
  }

  return items;
}

/** The tones from the one that most needs a look to the one that least does. */
const TONE_ORDER: readonly OutlinerMarkTone[] = ["danger", "warning", "primary", "success"];

/** The tone a block's sign takes: that of its strongest mark. Null when no
 *  mark has a tone. */
export function leadTone(marks: readonly OutlinerMark[]): OutlinerMarkTone | null {
  for (const tone of TONE_ORDER) {
    if (marks.some((mark) => mark.tone === tone)) return tone;
  }
  return null;
}

/** A mark as one line: its source, then what it says. */
export function markText(mark: OutlinerMark): string {
  return mark.source ? `${mark.source}: ${mark.label}` : mark.label;
}
