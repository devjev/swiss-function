import { describe, expect, it } from "vitest";
import type { OutlinerValue } from "../Outliner/types";
import { checkOutline, keepMarks, type OutlineSchema, readField, readSchema } from "./schema";

const SCHEMA: OutlineSchema = {
  tags: {
    customer: {
      fields: [
        { key: "revenue", type: "number", required: true },
        { key: "country", type: "reference", tag: "country" },
        { key: "tier", type: "choice", options: ["a", "b", "c"] },
        { key: "since", type: "date" },
        { key: "active", type: "boolean" },
        { key: "contact", type: "text", many: true },
      ],
    },
  },
};

const labels = (marks: Record<string, { label: string }[]>) =>
  Object.fromEntries(Object.entries(marks).map(([id, list]) => [id, list.map((m) => m.label)]));

describe("readField", () => {
  it("reads the type, then what it takes, then the flags", () => {
    expect(readField("revenue", "number")).toEqual({ key: "revenue", type: "number" });
    expect(readField("revenue", "Number required")).toEqual({
      key: "revenue",
      type: "number",
      required: true,
    });
    expect(readField("tier", "choice a, b, c")).toEqual({
      key: "tier",
      type: "choice",
      options: ["a", "b", "c"],
    });
    expect(readField("tier", "choice gold, silver required")).toEqual({
      key: "tier",
      type: "choice",
      options: ["gold", "silver"],
      required: true,
    });
    expect(readField("country", "reference #country")).toEqual({
      key: "country",
      type: "reference",
      tag: "country",
    });
    expect(readField("contacts", "reference person many required")).toEqual({
      key: "contacts",
      type: "reference",
      tag: "person",
      required: true,
      many: true,
    });
    expect(readField("to", "reference #[[Key account]]")?.tag).toBe("Key account");
  });

  it("gives null when the first word is no type", () => {
    expect(readField("revenue", "amount")).toBeNull();
    expect(readField("revenue", "required")).toBeNull();
    expect(readField("revenue", "")).toBeNull();
  });
});

describe("readSchema", () => {
  const tree: OutlinerValue = [
    {
      id: "s1",
      content: "customer #schema",
      children: [
        { id: "f1", content: "revenue:: number required" },
        { id: "f2", content: "tier:: choice a, b, c" },
        { id: "f3", content: "country:: reference country" },
        { id: "f4", content: "nonsense:: amount" },
        { id: "f5", content: "a note under the schema, which is no field" },
      ],
    },
    { id: "s2", content: "#schema **country**", children: [{ id: "f6", content: "code:: text" }] },
    { id: "s3", content: "#schema" },
    { id: "x", content: "Acme #customer" },
  ];

  it("reads each block tagged #schema as the schema of the tag it names", () => {
    expect(readSchema(tree)).toEqual({
      tags: {
        customer: {
          fields: [
            { key: "revenue", type: "number", required: true },
            { key: "tier", type: "choice", options: ["a", "b", "c"] },
            { key: "country", type: "reference", tag: "country" },
          ],
        },
        country: { fields: [{ key: "code", type: "text" }] },
      },
    });
  });

  it("keeps an underscore in a tag's name", () => {
    const schema = readSchema([
      { id: "s", content: "key_account #schema", children: [{ id: "f", content: "since:: date" }] },
    ]);
    expect(Object.keys(schema.tags)).toEqual(["key_account"]);
  });

  it("marks a field that reads as none, where the schema is written", () => {
    expect(labels(checkOutline(tree)).f4).toEqual([
      '"amount" begins with no type: text, number, date, boolean, choice, reference',
    ]);
  });

  it("is the schema that checkOutline uses when none is given", () => {
    // Acme has no revenue, which the schema in the outline requires.
    expect(labels(checkOutline(tree)).x).toEqual(['"revenue" is missing']);
  });
});

describe("checkOutline", () => {
  const record = (...fields: string[]): OutlinerValue => [
    {
      id: "acme",
      content: "Acme GmbH #customer",
      children: fields.map((content, index) => ({ id: `p${index + 1}`, content })),
    },
    { id: "ch", content: "Switzerland #country" },
    { id: "plain", content: "A note" },
  ];

  it("gives no mark to a record that holds to its schema", () => {
    const tree = record(
      "revenue:: 1'200'000",
      "country:: ((ch))",
      "tier:: b",
      "since:: @2019-03-01",
      "active:: yes",
      "contact:: Ada",
      "contact:: Ben",
      "anything:: else",
    );
    expect(checkOutline(tree, SCHEMA)).toEqual({});
  });

  it("marks a missing or an empty required field on the record", () => {
    expect(checkOutline(record(), SCHEMA)).toEqual({
      acme: [{ label: '"revenue" is missing', tone: "warning", source: "customer" }],
    });
    expect(labels(checkOutline(record("revenue::"), SCHEMA))).toEqual({
      acme: ['"revenue" is empty'],
    });
  });

  it("marks a value that is not of its field's type on the property", () => {
    const tree = record(
      "revenue:: about 400k",
      "tier:: z",
      "since:: last spring",
      "active:: maybe",
      "country:: Switzerland",
    );
    expect(checkOutline(tree, SCHEMA)).toEqual({
      p1: [{ label: '"about 400k" is no number', tone: "danger", source: "customer" }],
      p2: [{ label: '"z" is none of a, b, c', tone: "danger", source: "customer" }],
      p3: [{ label: '"last spring" is no day', tone: "danger", source: "customer" }],
      p4: [{ label: '"maybe" is neither yes nor no', tone: "danger", source: "customer" }],
      p5: [
        {
          label: '"Switzerland" is no reference to a block or a page',
          tone: "danger",
          source: "customer",
        },
      ],
    });
  });

  it("marks the second value of a field that takes one, and none of a field that takes many", () => {
    const tree = record("revenue:: 1", "revenue:: 2", "contact:: Ada", "contact:: Ben");
    expect(labels(checkOutline(tree, SCHEMA))).toEqual({ p2: ['"revenue" takes one value'] });
  });

  it("holds a reference to a block of the outline to the field's tag", () => {
    expect(labels(checkOutline(record("revenue:: 1", "country:: ((plain))"), SCHEMA))).toEqual({
      p2: ['"((plain))" is no country'],
    });
    // A page's tag the outline cannot know.
    expect(checkOutline(record("revenue:: 1", "country:: [[Switzerland]]"), SCHEMA)).toEqual({});
  });

  it("marks a reference to a block that is not in the tree, unless told not to", () => {
    const tree: OutlinerValue = [
      { id: "a", content: "see ((gone)) and ((b))" },
      { id: "b", content: "{{embed ((lost))}}" },
    ];
    expect(checkOutline(tree, SCHEMA)).toEqual({
      a: [
        {
          label: "((gone)) refers to a block that is not here",
          tone: "warning",
          source: "reference",
        },
      ],
      b: [
        {
          label: "((lost)) refers to a block that is not here",
          tone: "warning",
          source: "reference",
        },
      ],
    });
    expect(checkOutline(tree, SCHEMA, { references: false })).toEqual({});
  });

  it("checks a block against every tag it has", () => {
    const schema: OutlineSchema = {
      tags: {
        customer: { fields: [{ key: "revenue", type: "number", required: true }] },
        supplier: { fields: [{ key: "terms", type: "text", required: true }] },
      },
    };
    const tree: OutlinerValue = [{ id: "x", content: "Acme #customer #supplier" }];
    expect(checkOutline(tree, schema).x).toEqual([
      { label: '"revenue" is missing', tone: "warning", source: "customer" },
      { label: '"terms" is missing', tone: "warning", source: "supplier" },
    ]);
  });

  it("leaves a block alone whose tag has no schema", () => {
    expect(checkOutline([{ id: "x", content: "Thing #other" }], SCHEMA)).toEqual({});
  });
});

describe("keepMarks", () => {
  const first = checkOutline(
    [
      { id: "a", content: "A #customer" },
      { id: "b", content: "B #customer" },
    ],
    SCHEMA,
  );

  it("gives the previous object back when nothing changed", () => {
    const again = checkOutline(
      [
        { id: "a", content: "A #customer" },
        { id: "b", content: "B #customer" },
      ],
      SCHEMA,
    );
    expect(again).not.toBe(first);
    expect(keepMarks(first, again)).toBe(first);
  });

  it("keeps the arrays of the blocks whose marks did not change", () => {
    const next = checkOutline(
      [
        { id: "a", content: "A #customer" },
        { id: "b", content: "B #customer", children: [{ id: "p", content: "revenue:: x" }] },
      ],
      SCHEMA,
    );
    const kept = keepMarks(first, next);
    expect(kept).not.toBe(first);
    expect(kept.a).toBe(first.a);
    expect(kept.b).toBeUndefined();
    expect(kept.p).toBe(next.p);
  });

  it("drops the marks of a block that has none any more", () => {
    const kept = keepMarks(first, checkOutline([{ id: "a", content: "A #customer" }], SCHEMA));
    expect(Object.keys(kept)).toEqual(["a"]);
    expect(kept.a).toBe(first.a);
  });
});
