import type { Story } from "@ladle/react";
import { useRef, useState } from "react";
import { DataTable } from "../DataTable";
import type { OutlinerMark, OutlinerValue } from "../Outliner";
import { Outliner } from "../Outliner";
import { checkOutline, keepMarks, readOutline } from "./index";

const SAMPLE: OutlinerValue = [
  {
    id: "schema-customer",
    content: "customer #schema",
    children: [
      { id: "f-revenue", content: "revenue:: number required" },
      { id: "f-country", content: "country:: reference country" },
      { id: "f-tier", content: "tier:: choice a, b, c" },
      { id: "f-since", content: "since:: date" },
    ],
  },
  { id: "schema-country", content: "country #schema" },
  { id: "ch", content: "Switzerland #country" },
  {
    id: "acme",
    content: "Acme GmbH #customer",
    children: [
      { id: "acme-revenue", content: "revenue:: 1'200'000" },
      { id: "acme-country", content: "country:: ((ch))" },
      { id: "acme-tier", content: "tier:: a" },
      { id: "acme-since", content: "since:: @2019-03-01" },
    ],
  },
  {
    id: "borel",
    content: "Borel SA #customer",
    children: [
      { id: "borel-revenue", content: "revenue:: about 400k" },
      { id: "borel-country", content: "country:: ((acme))" },
      { id: "borel-tier", content: "tier:: gold" },
    ],
  },
  { id: "cato", content: "Cato AG #customer" },
  { id: "visit", content: "[ ] Visit ((acme)) and ((gone)) in January" },
];

/** A block's text, for the references the outline shows in place. */
function findContent(list: OutlinerValue, target: string): string | null {
  for (const bullet of list) {
    if (bullet.id === target) return bullet.content;
    const below = bullet.children ? findContent(bullet.children, target) : null;
    if (below !== null) return below;
  }
  return null;
}

const frame = { maxWidth: "calc(var(--sf-unit) * 34)" };

const COLUMNS = [
  { id: "block", header: "block", accessor: "block" as const },
  { id: "key", header: "key", accessor: "key" as const },
  { id: "value", header: "value", accessor: "value" as const },
  {
    id: "number",
    header: "number",
    accessor: "number" as const,
    edit: { type: "number" as const },
  },
  { id: "day", header: "day", accessor: "day" as const },
  { id: "target", header: "target", accessor: "target" as const },
];

export const Checked: Story = () => {
  const [value, setValue] = useState<OutlinerValue>(SAMPLE);
  // The schema is the one written in the outline. The marks of a block that
  // the check did not change keep their array, so its row is not drawn again.
  const marks = useRef<Record<string, OutlinerMark[]>>({});
  marks.current = keepMarks(marks.current, checkOutline(value));
  const { properties } = readOutline(value);
  return (
    <div style={frame}>
      <p style={{ margin: "0 0 var(--sf-unit)" }}>
        The two blocks tagged #schema say which fields a customer and a country have. checkOutline
        reads them and marks the records: a required field that is missing, a value that is not of
        its field's type, a reference to a block of another tag, a reference to a block that is
        gone. Correct a value, or change the schema, and the marks follow. The table under the
        outline shows the properties as readOutline gives them to a database.
      </p>
      <Outliner
        value={value}
        onChange={setValue}
        marks={marks.current}
        resolveBlockRef={(id) => findContent(value, id)}
        aria-label="Customers"
      />
      <div style={{ marginBlockStart: "var(--sf-unit)" }}>
        <DataTable data={properties} columns={COLUMNS} columnFit="content" />
      </div>
    </div>
  );
};
