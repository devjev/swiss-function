import type { ReactNode } from "react";
import { useMemo } from "react";
import { formatNumber } from "../../lib/format";
import type { ColumnDef } from "../DataTable";
import { DataTable } from "../DataTable";
import type { ChatTableAlign, ChatTableColumn } from "./ChatTable";
import styles from "./ChatTable.module.css";

function printCell(value: unknown): ReactNode {
  if (value == null) return "";
  if (typeof value === "number") return formatNumber(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value as ReactNode;
}

function inferAlign(col: ChatTableColumn, rows: Record<string, unknown>[]): ChatTableAlign {
  if (col.align) return col.align;
  let numeric = false;
  for (const row of rows) {
    const v = row[col.key];
    if (v == null) continue;
    if (typeof v !== "number") return "start";
    numeric = true;
  }
  return numeric ? "end" : "start";
}

export interface ChatDataTableProps {
  columns: ChatTableColumn[];
  rows: Record<string, unknown>[];
  caption?: string;
}

/** DataTable-backed rendering for a `Chat` `{ type: "table" }` part, loaded on
 *  demand when `table="data-table"` is set so the default terminal `ChatTable`
 *  never bundles TanStack Table or the virtualizer. */
export function ChatDataTable({ columns, rows, caption }: ChatDataTableProps) {
  const columnDefs = useMemo<ColumnDef<Record<string, unknown>>[]>(
    () =>
      columns.map((col) => ({
        id: col.key,
        header: col.label ?? col.key,
        accessor: (row) => row[col.key],
        align: inferAlign(col, rows),
        cell: ({ value, row }) => (col.format ? col.format(value, row) : printCell(value)),
      })),
    [columns, rows],
  );

  return (
    <div className={styles.dataTableWrap}>
      {caption ? <div className={styles.caption}>{caption}</div> : null}
      <DataTable
        data={rows}
        columns={columnDefs}
        columnFit="content"
        aria-label={caption ?? "Table"}
      />
    </div>
  );
}
