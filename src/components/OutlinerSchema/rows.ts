/**
 * The outline as rows.
 *
 * An application that stores an outline in a database, indexes it, or hands
 * it to a query engine needs the same reading of a block every time. This
 * module gives that reading as seven tables of plain rows, and the rows that
 * changed between two trees. It knows no database and no engine.
 *
 * No column is ever null, except the typed columns of a property (`number`,
 * `day`, `flag`, `target`, `targetKind`), which are null where the value is not of
 * that type: a consumer that wants the numbers takes the rows whose `number`
 * is set. What a block may lack has a table of its own (a root block has no
 * row in `children`, a block that is no task none in `tasks`).
 */

import { type BlockKind, DATE_RE, parseBlock, type TaskState } from "../Outliner/blocks";
import { type LinkKind, scanLinks } from "../Outliner/markdown-extensions";
import type { Bullet, BulletId, OutlinerValue } from "../Outliner/types";

/** Every block. */
export interface BlockRow {
  id: BulletId;
  /** The block's markdown, as written. */
  text: string;
  /** What the block is, read from its text. */
  kind: BlockKind;
}

/** A block at the top level, and its place there (from 1). */
export interface RootRow {
  block: BulletId;
  place: number;
}

/** A block under another, and its place among the siblings (from 1). */
export interface ChildRow {
  parent: BulletId;
  child: BulletId;
  place: number;
}

/** What a reference as a property's value points at. */
export type TargetKind = "block" | "page" | "tag";

/** A `key:: value` block: a field of its parent. */
export interface PropertyRow {
  /** The property block itself: its links and dates are under this id. */
  id: BulletId;
  /** The block the property describes: its parent. */
  block: BulletId;
  key: string;
  /** The value as written. */
  value: string;
  /** The value as a number (`12`, `-3.5`, `1'200'000`), else null. */
  number: number | null;
  /** The value as a day (`@2026-11-25` or `2026-11-25`), ISO 8601, else null. */
  day: string | null;
  /** The value as a truth value (`yes` and `true`, `no` and `false`, in any
   *  case), else null. */
  flag: boolean | null;
  /** The value as one reference: a block's id (`((id))`), or the name of a
   *  page (`[[Name]]`) or of a tag (`#name`); else null. */
  target: string | null;
  /** Which of the three `target` is; null with it. */
  targetKind: TargetKind | null;
}

/** A reference in a block's text. A reference stands once per block. */
export interface LinkRow {
  block: BulletId;
  /** A block's id, or the name of a page or a tag. */
  target: string;
  kind: LinkKind;
}

/** A block that is a task. */
export interface TaskRow {
  block: BulletId;
  state: TaskState;
}

/** A `@2026-11-25` in a block's text. A day stands once per block. */
export interface DateRow {
  block: BulletId;
  /** ISO 8601. */
  day: string;
}

export interface OutlineRows {
  blocks: BlockRow[];
  roots: RootRow[];
  children: ChildRow[];
  properties: PropertyRow[];
  links: LinkRow[];
  tasks: TaskRow[];
  dates: DateRow[];
}

/** The columns that name a row of each table: a consumer deletes by these. */
export const OUTLINE_KEYS = {
  blocks: ["id"],
  roots: ["block"],
  children: ["child"],
  properties: ["id"],
  links: ["block", "target", "kind"],
  tasks: ["block"],
  dates: ["block", "day"],
} as const satisfies { [T in keyof OutlineRows]: readonly (keyof OutlineRows[T][number])[] };

const TABLES = Object.keys(OUTLINE_KEYS) as (keyof OutlineRows)[];

function emptyRows(): OutlineRows {
  return { blocks: [], roots: [], children: [], properties: [], links: [], tasks: [], dates: [] };
}

// ----------------------------------------------------------------------------
// A property's value
// ----------------------------------------------------------------------------

/** Digits, grouped by apostrophes or not, with a period for the decimals: the
 *  form `formatNumber` writes. A comma is no separator here, since it groups
 *  in one country and marks the decimals in the next. */
const NUMBER = /^[+-]?(?:\d{1,3}(?:['’]\d{3})+|\d+)(?:\.\d+)?$/;
const DAY = /^@?(\d{4})-(\d{2})-(\d{2})$/;
const PAGE = /^\[\[([^\]\n]+)\]\]$/;
const BLOCK = /^\(\(([^)\n]+)\)\)$/;
const TAG = /^#(?:\[\[([^\]\n]+)\]\]|([\p{L}\p{N}_/-]+))$/u;

/** Whether year, month and day name a day of the calendar. */
function isDay(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  // Years below 100 are read as 19xx by `Date.UTC`; none is a day here.
  return (
    year >= 100 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export interface TypedValue {
  number: number | null;
  day: string | null;
  flag: boolean | null;
  target: string | null;
  targetKind: TargetKind | null;
}

/** A property's value read once into the type it fits: a number, a day, a
 *  truth value, or one reference. The whole value must be of the type: `12 kg` is no number,
 *  and two references are no target (they are in the links of the property
 *  block). */
export function readValue(value: string): TypedValue {
  const text = value.trim();
  const out: TypedValue = { number: null, day: null, flag: null, target: null, targetKind: null };
  if (text === "") return out;
  const word = text.toLowerCase();
  if (word === "yes" || word === "true" || word === "no" || word === "false") {
    out.flag = word === "yes" || word === "true";
    return out;
  }
  if (NUMBER.test(text)) {
    const number = Number(text.replace(/['’]/g, ""));
    if (Number.isFinite(number)) out.number = number;
    return out;
  }
  const day = DAY.exec(text);
  if (day) {
    if (isDay(Number(day[1]), Number(day[2]), Number(day[3]))) {
      out.day = `${day[1]}-${day[2]}-${day[3]}`;
    }
    return out;
  }
  const page = PAGE.exec(text);
  const block = page ? null : BLOCK.exec(text);
  const tag = page || block ? null : TAG.exec(text);
  const target = (page?.[1] ?? block?.[1] ?? tag?.[1] ?? tag?.[2])?.trim();
  if (target) {
    out.target = target;
    out.targetKind = page ? "page" : block ? "block" : "tag";
  }
  return out;
}

// ----------------------------------------------------------------------------
// A block's rows
// ----------------------------------------------------------------------------

/** The rows one block gives. They depend on its id and text, its parent and
 *  its place, and on nothing else. */
function addRows(out: OutlineRows, bullet: Bullet, parent: Bullet | null, place: number): void {
  const { id, content } = bullet;
  const info = parseBlock(content);
  out.blocks.push({ id, text: content, kind: info.kind });
  if (parent) out.children.push({ parent: parent.id, child: id, place });
  else out.roots.push({ block: id, place });
  if (info.task) out.tasks.push({ block: id, state: info.task });
  if (parent && info.kind === "property" && info.key) {
    out.properties.push({
      id,
      block: parent.id,
      key: info.key,
      value: info.body,
      ...readValue(info.body),
    });
  }
  for (const link of scanLinks(content)) {
    out.links.push({ block: id, target: link.target, kind: link.kind });
  }
  if (info.kind !== "code" && content.includes("@")) {
    const seen = new Set<string>();
    for (const match of content.matchAll(DATE_RE)) {
      const day = match[1] as string;
      const [year, month, date] = day.split("-").map(Number) as [number, number, number];
      if (seen.has(day) || !isDay(year, month, date)) continue;
      seen.add(day);
      out.dates.push({ block: id, day });
    }
  }
}

/** The outline as rows, in document order. */
export function readOutline(tree: OutlinerValue): OutlineRows {
  const out = emptyRows();
  const walk = (list: readonly Bullet[], parent: Bullet | null) => {
    list.forEach((bullet, index) => {
      addRows(out, bullet, parent, index + 1);
      if (bullet.children?.length) walk(bullet.children, bullet);
    });
  };
  walk(tree, null);
  return out;
}

// ----------------------------------------------------------------------------
// The rows that changed
// ----------------------------------------------------------------------------

export interface OutlineChanges {
  /** Rows of the first tree that the second lacks. Delete these first, each
   *  by the columns `OUTLINE_KEYS` names for its table. */
  deleted: OutlineRows;
  /** Rows of the second tree that the first lacks. A row that changed is in
   *  both: its old form in `deleted`, its new one here. */
  inserted: OutlineRows;
  /** Nothing changed. */
  empty: boolean;
}

interface Placed {
  bullet: Bullet;
  parent: Bullet | null;
  place: number;
}

function index(tree: OutlinerValue): Map<BulletId, Placed> {
  const out = new Map<BulletId, Placed>();
  const walk = (list: readonly Bullet[], parent: Bullet | null) => {
    list.forEach((bullet, at) => {
      out.set(bullet.id, { bullet, parent, place: at + 1 });
      if (bullet.children?.length) walk(bullet.children, bullet);
    });
  };
  walk(tree, null);
  return out;
}

/** A row as one string, for comparing two rows by value. */
const sign = (row: object): string => JSON.stringify(Object.values(row));

/**
 * The rows to delete and to insert to get from the reading of `before` to the
 * reading of `after`: applying them to `readOutline(before)` gives the rows of
 * `readOutline(after)` (as sets; the order of rows is not kept).
 *
 * Only the blocks whose text, parent or place changed are read again, so a
 * keystroke in an outline of thousands of blocks costs one block.
 */
export function changedRows(before: OutlinerValue, after: OutlinerValue): OutlineChanges {
  const deleted = emptyRows();
  const inserted = emptyRows();
  if (before !== after) {
    const was = index(before);
    const now = index(after);
    for (const [id, next] of now) {
      const prev = was.get(id);
      if (
        prev &&
        prev.bullet.content === next.bullet.content &&
        prev.parent?.id === next.parent?.id &&
        prev.place === next.place
      ) {
        continue;
      }
      if (prev) addRows(deleted, prev.bullet, prev.parent, prev.place);
      addRows(inserted, next.bullet, next.parent, next.place);
    }
    for (const [id, prev] of was) {
      if (!now.has(id)) addRows(deleted, prev.bullet, prev.parent, prev.place);
    }
    // A block that only moved gives the same `blocks` and `links` rows on both
    // sides: a row in both lists did not change.
    for (const table of TABLES) {
      const out = deleted[table] as object[];
      const into = inserted[table] as object[];
      if (out.length === 0 || into.length === 0) continue;
      const gone = new Set(out.map(sign));
      const kept = new Set<string>();
      const fresh = into.filter((row) => {
        const key = sign(row);
        if (!gone.has(key)) return true;
        kept.add(key);
        return false;
      });
      if (kept.size === 0) continue;
      (inserted[table] as object[]) = fresh;
      (deleted[table] as object[]) = out.filter((row) => !kept.has(sign(row)));
    }
  }
  const empty = TABLES.every((t) => deleted[t].length === 0 && inserted[t].length === 0);
  return { deleted, inserted, empty };
}
