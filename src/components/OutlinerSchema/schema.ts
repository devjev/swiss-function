/**
 * A schema for the records of an outline, and the checks it gives.
 *
 * A tag makes a block a record, and a schema says which fields the records of
 * a tag have. The schema advises: a block that breaks it still exists, and
 * the checks say so as marks. Nothing is refused, so a half-written note
 * stays legal.
 */

import type { BulletId, OutlinerMark, OutlinerValue } from "../Outliner/types";
import { type OutlineRows, type PropertyRow, readOutline } from "./rows";

export const FIELD_TYPES = ["text", "number", "date", "boolean", "choice", "reference"] as const;
export type OutlineFieldType = (typeof FIELD_TYPES)[number];

/** A field of a tag's records: a `key:: value` child of the record. */
export interface OutlineField {
  key: string;
  type: OutlineFieldType;
  /** For a choice: the values it admits. */
  options?: string[];
  /** For a reference: the tag of the record it names. A reference to a block
   *  of the outline is held to it; a page's tag the outline cannot know. */
  tag?: string;
  /** A record without the field, or with an empty one, is marked. */
  required?: boolean;
  /** Several values, one property child each. Without it a second value is
   *  marked. */
  many?: boolean;
}

export interface OutlineTag {
  /** A name for people, where the tag itself is terse. */
  label?: string;
  fields: OutlineField[];
}

/** Plain data, so that it can be stored and sent. */
export interface OutlineSchema {
  tags: Record<string, OutlineTag>;
}

/** The tag that makes a block the schema of another tag. */
export const SCHEMA_TAG = "schema";

/**
 * A field as it is written in the outline, under a schema block:
 *
 *     revenue:: number required
 *     tier:: choice a, b, c
 *     country:: reference country
 *     contacts:: reference person many
 *
 * The value is the type, then what the type takes (a choice's values with
 * commas between, a reference's tag with or without its `#`), then the words
 * `required` and `many` in any order. Null when the first word is no type.
 */
export function readField(key: string, value: string): OutlineField | null {
  let text = value.trim();
  let required = false;
  let many = false;
  for (;;) {
    const flag = /(?:^|[\s,])(required|many)$/i.exec(text);
    if (!flag) break;
    if ((flag[1] as string).toLowerCase() === "required") required = true;
    else many = true;
    text = text.slice(0, flag.index).replace(/[\s,]+$/, "");
  }
  const [word = ""] = text.split(/\s+/, 1);
  const type = FIELD_TYPES.find((t) => t === word.toLowerCase());
  if (!type) return null;
  const rest = text.slice(word.length).trim();
  const field: OutlineField = { key, type };
  if (type === "choice") {
    field.options = rest
      .split(",")
      .map((option) => option.trim())
      .filter(Boolean);
  }
  if (type === "reference" && rest) {
    field.tag = rest
      .replace(/^#/, "")
      .replace(/^\[\[(.*)\]\]$/, "$1")
      .trim();
  }
  if (required) field.required = true;
  if (many) field.many = true;
  return field;
}

/** The schema blocks of an outline: each block tagged `#schema`, with the tag
 *  it describes (its text without the tag) and its property children. */
function schemaBlocks(
  rows: OutlineRows,
): { id: BulletId; tag: string; properties: PropertyRow[] }[] {
  const text = new Map(rows.blocks.map((block) => [block.id, block.text]));
  const out: { id: BulletId; tag: string; properties: PropertyRow[] }[] = [];
  for (const link of rows.links) {
    if (link.kind !== "tag" || link.target !== SCHEMA_TAG) continue;
    // The block's first line without the tag and without emphasis marks: the
    // name may be written `**customer** #schema`.
    const [line = ""] = (text.get(link.block) ?? "").split("\n", 1);
    const tag = line
      .replace(/#schema\b/g, "")
      .replace(/[*`~=]/g, "")
      .replace(/^[\s#]+/, "")
      .trim();
    if (!tag) continue;
    out.push({
      id: link.block,
      tag,
      properties: rows.properties.filter((p) => p.block === link.block),
    });
  }
  return out;
}

function schemaOf(rows: OutlineRows): OutlineSchema {
  const tags: Record<string, OutlineTag> = {};
  for (const block of schemaBlocks(rows)) {
    const tag = tags[block.tag] ?? { fields: [] };
    tags[block.tag] = tag;
    const { fields } = tag;
    for (const property of block.properties) {
      const field = readField(property.key, property.value);
      // A key written twice keeps its first reading.
      if (field && !fields.some((f) => f.key === field.key)) fields.push(field);
    }
  }
  return { tags };
}

/**
 * The schema written in the outline itself: a block tagged `#schema` whose
 * text names a tag, with a property child for each field (`readField`). The
 * author curates the schema in the same tool as the records, it travels with
 * the document, and it is in the rows of `readOutline` like every block.
 */
export function readSchema(tree: OutlinerValue): OutlineSchema {
  return schemaOf(readOutline(tree));
}

export interface CheckOptions {
  /** Mark a `((id))` whose block is not in the tree. Default true; turn it
   *  off where `resolveBlockRef` finds blocks of other outlines. */
  references?: boolean;
}

const list = (values: readonly string[]) => values.join(", ");

/** What a value of a field's type looks like, for the mark of one that is
 *  not. Null when the value is of the type. */
function typeFault(field: OutlineField, property: PropertyRow): string | null {
  const value = `"${property.value}"`;
  switch (field.type) {
    case "text":
      return null;
    case "number":
      return property.number === null ? `${value} is no number` : null;
    case "date":
      return property.day === null ? `${value} is no day` : null;
    case "boolean":
      return property.flag === null ? `${value} is neither yes nor no` : null;
    case "choice":
      return field.options?.includes(property.value.trim())
        ? null
        : `${value} is none of ${list(field.options ?? [])}`;
    case "reference":
      return property.target === null || property.targetKind === "tag"
        ? `${value} is no reference to a block or a page`
        : null;
  }
}

/**
 * The marks a schema gives an outline, by block id:
 *
 * - a record without a required field, or with it empty (on the record);
 * - a value that is not of its field's type, a choice outside its values, a
 *   second value of a field that takes one (on the property);
 * - a reference to a block of another tag than the field names (on the
 *   property);
 * - a `((id))` whose block is not in the tree, which a merge or a delete
 *   leaves behind (on the block that holds it);
 * - under a schema block, a field whose first word is no type.
 *
 * A property that the schema does not name gets no mark: a record may hold
 * more than its schema says. Without `schema`, the one written in the outline
 * is used.
 */
export function checkOutline(
  tree: OutlinerValue,
  schema?: OutlineSchema,
  options: CheckOptions = {},
): Record<BulletId, OutlinerMark[]> {
  const rows = readOutline(tree);
  const tags = (schema ?? schemaOf(rows)).tags;
  const marks: Record<BulletId, OutlinerMark[]> = {};
  const add = (id: BulletId, mark: OutlinerMark) => {
    const list = marks[id];
    if (list) list.push(mark);
    else marks[id] = [mark];
  };

  const ids = new Set(rows.blocks.map((block) => block.id));
  const tagsOf = new Map<BulletId, string[]>();
  for (const link of rows.links) {
    if (link.kind !== "tag") continue;
    tagsOf.set(link.block, [...(tagsOf.get(link.block) ?? []), link.target]);
  }
  const propertiesOf = new Map<BulletId, PropertyRow[]>();
  for (const property of rows.properties) {
    propertiesOf.set(property.block, [...(propertiesOf.get(property.block) ?? []), property]);
  }

  // The schema as written: a field that reads as none.
  for (const block of schemaBlocks(rows)) {
    for (const property of block.properties) {
      if (readField(property.key, property.value)) continue;
      add(property.id, {
        label: `"${property.value}" begins with no type: ${list(FIELD_TYPES)}`,
        tone: "danger",
        source: SCHEMA_TAG,
      });
    }
  }

  // The records.
  for (const [block, names] of tagsOf) {
    const properties = propertiesOf.get(block) ?? [];
    for (const name of names) {
      const tag = tags[name];
      if (!tag) continue;
      for (const field of tag.fields) {
        const values = properties.filter((p) => p.key === field.key);
        const filled = values.filter((p) => p.value.trim() !== "");
        if (field.required && filled.length === 0) {
          add(block, {
            label: values.length ? `"${field.key}" is empty` : `"${field.key}" is missing`,
            tone: "warning",
            source: name,
          });
        }
        filled.forEach((property, index) => {
          if (index > 0 && !field.many) {
            add(property.id, {
              label: `"${field.key}" takes one value`,
              tone: "warning",
              source: name,
            });
          }
          const fault = typeFault(field, property);
          if (fault) {
            add(property.id, { label: fault, tone: "danger", source: name });
            return;
          }
          // A reference to a block of this outline is held to the field's tag.
          if (field.type !== "reference" || !field.tag || property.targetKind !== "block") return;
          const target = property.target as string;
          if (ids.has(target) && !tagsOf.get(target)?.includes(field.tag)) {
            add(property.id, {
              label: `"${property.value}" is no ${field.tag}`,
              tone: "danger",
              source: name,
            });
          }
        });
      }
    }
  }

  // References left pointing at nothing.
  if (options.references !== false) {
    for (const link of rows.links) {
      if ((link.kind === "block" || link.kind === "embed") && !ids.has(link.target)) {
        add(link.block, {
          label: `((${link.target})) refers to a block that is not here`,
          tone: "warning",
          source: "reference",
        });
      }
    }
  }
  return marks;
}

const sameMark = (a: OutlinerMark, b: OutlinerMark) =>
  a.label === b.label && a.tone === b.tone && a.source === b.source;

/**
 * `next`, with the array of every block whose marks did not change taken from
 * `previous`, and `previous` itself when nothing changed. The Outliner renders
 * a row again when its array of marks is another one, so a check that runs on
 * every change keeps the rows that it does not touch at rest:
 *
 *     const marks = useRef({});
 *     marks.current = keepMarks(marks.current, checkOutline(tree));
 */
export function keepMarks<T extends Readonly<Record<BulletId, readonly OutlinerMark[]>>>(
  previous: T,
  next: T,
): T {
  let changed = Object.keys(previous).length !== Object.keys(next).length;
  const out: Record<BulletId, readonly OutlinerMark[]> = {};
  for (const [id, marks] of Object.entries(next)) {
    const before = previous[id];
    if (
      before &&
      before.length === marks.length &&
      before.every((mark, index) => sameMark(mark, marks[index] as OutlinerMark))
    ) {
      out[id] = before;
    } else {
      out[id] = marks;
      changed = true;
    }
  }
  return changed ? (out as T) : previous;
}
