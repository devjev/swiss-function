import type { Story } from "@ladle/react";
import type { ReactNode } from "react";
import { useCallback, useMemo, useRef, useState } from "react";
import { Button } from "../Button";
import { Kbd } from "../Kbd";
import { readOutline } from "../OutlinerSchema";
import { Outliner } from "./Outliner";
import type {
  OutlinerCompletion,
  OutlinerCompletionRequest,
  OutlinerHandle,
  OutlinerMark,
  OutlinerMenuItem,
  OutlinerMenuTarget,
  OutlinerValue,
} from "./types";

const SAMPLE: OutlinerValue = [
  {
    id: "1",
    content: "**Engineering**, *the people who build*",
    children: [
      { id: "1.1", content: "Alice" },
      {
        id: "1.2",
        content: "Bob",
        children: [
          { id: "1.2.1", content: "Bob's notes on `useEffect`" },
          { id: "1.2.2", content: "Bob's todo: review PR" },
        ],
      },
    ],
  },
  {
    id: "2",
    content: "Sales",
    children: [
      { id: "2.1", content: "Carol" },
      {
        id: "2.2",
        content: "Dan",
        collapsed: true,
        children: [{ id: "2.2.1", content: "hidden" }],
      },
    ],
  },
  { id: "3", content: "Design, see also [[Team Brand Guide]]" },
  {
    id: "4",
    content:
      "A longer block, to show that the text wraps under itself and that the editor grows with it: entering this block changes nothing on screen but the caret.",
  },
];

const frame = { maxWidth: "calc(var(--sf-unit) * 30)" };

function Note({ children }: { children: ReactNode }) {
  return <p style={{ margin: "0 0 var(--sf-unit)" }}>{children}</p>;
}

export const ReadOnly: Story = () => (
  <div style={frame}>
    <Note>Click a block to select it. The arrows walk and fold the tree.</Note>
    <Outliner value={SAMPLE} onChange={() => {}} readOnly aria-label="Team" />
  </div>
);

const KEYS: Array<[string, string]> = [
  ["enter", "Split the block at the caret"],
  ["shift+enter", "A line break inside the block"],
  ["backspace", "At the start: merge into the block above"],
  ["tab", "Indent (Shift+Tab outdents)"],
  ["alt+shift+up", "Move the block (also down)"],
  ["mod+up", "Fold (Mod+Down unfolds)"],
  ["escape", "Leave the text; the block stays selected"],
  ["shift+down", "From a block's last line: select it, then the next (also up)"],
  ["mod+z", "Undo, text and structure alike (Mod+Shift+Z redoes)"],
  ["mod+.", "Zoom into the block (Mod+, zooms out; a click on a bullet zooms too)"],
];

export const Editable: Story = () => {
  const [value, setValue] = useState<OutlinerValue>(SAMPLE);
  return (
    <div style={frame}>
      <Note>
        Click into any block and type. The arrow keys move through the outline as through one
        document. Drag from one block into another to select several; copy and paste carry them as a
        markdown list. Drag a bullet to move its block: how far right the pointer is sets the depth.
      </Note>
      <Outliner value={value} onChange={setValue} aria-label="Team" />
      <dl
        style={{
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          gap: "calc(var(--sf-unit) / 4) var(--sf-unit)",
          margin: "var(--sf-unit) 0 0",
        }}
      >
        {KEYS.map(([combo, what]) => (
          <div key={combo} style={{ display: "contents" }}>
            <dt>
              <Kbd combo={combo} variant="outline" />
            </dt>
            <dd style={{ margin: 0 }}>{what}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

const PAGES = ["Project Alpha", "Project Beta", "Team Brand Guide", "Daily/2026-11-19"];
const COMMANDS: OutlinerCompletion[] = [
  { label: "today", description: "Today's date", insert: "2026-11-19" },
  { label: "tomorrow", description: "Tomorrow's date", insert: "2026-11-20" },
  { label: "review", description: "A review checklist line", insert: "[ ] Review with [[Alice]]" },
];

function allBlocks(list: OutlinerValue): OutlinerCompletion[] {
  return list.flatMap((b) => [
    { label: b.content, description: `Block ${b.id}`, insert: b.id },
    ...allBlocks(b.children ?? []),
  ]);
}

/** Tasks, tags and completion. The outline knows no pages or commands: the
 *  app answers `completions` for `[[`, `((`, `#` and `/`. */
export const Assisted: Story = () => {
  const [value, setValue] = useState<OutlinerValue>([
    {
      id: "plan",
      content: "Release plan for [[Project Alpha]] #planning",
      children: [
        { id: "t1", content: "[x] Freeze the API" },
        { id: "t2", content: "[ ] Write the **migration** notes" },
        { id: "t3", content: "[ ] Tag and publish" },
      ],
    },
    { id: "try", content: "Type [[ or (( or # or / here" },
  ]);
  const completions = useCallback(
    ({ trigger, query }: OutlinerCompletionRequest): OutlinerCompletion[] => {
      const q = query.toLowerCase();
      if (trigger === "/") return COMMANDS.filter((c) => c.label.startsWith(q));
      if (trigger === "((") {
        return allBlocks(value).filter((b) => b.label.toLowerCase().includes(q));
      }
      return PAGES.filter((name) => name.toLowerCase().includes(q)).map((label) => ({ label }));
    },
    [value],
  );
  const resolveBlockRef = useCallback((id: string) => findContent(value, id), [value]);
  return (
    <div style={frame}>
      <Note>
        Brackets close themselves and wrap a selection. Mod+B, Mod+I and Mod+K format; Mod+Enter
        makes a block a task and ticks it. Typing [[, ((, # or / opens a list the app fills.
      </Note>
      <Outliner
        value={value}
        onChange={setValue}
        completions={completions}
        resolveBlockRef={resolveBlockRef}
        aria-label="Release plan"
      />
    </div>
  );
};

/** Zoomed on one block: it is the title, its children the first level, and
 *  the breadcrumb lists the way back. */
export const Zoomed: Story = () => {
  const [value, setValue] = useState<OutlinerValue>(SAMPLE);
  const [root, setRoot] = useState<string | null>("1.2");
  return (
    <div style={frame}>
      <Note>
        A click on a bullet zooms into its block. The breadcrumb, Mod+, and Alt+Left lead back.
        Zoomed on: {root ?? "the whole outline"}.
      </Note>
      <Outliner value={value} onChange={setValue} root={root} onRootChange={setRoot} />
    </div>
  );
};

/** No frame, for an outline that is the page. */
export const Frameless: Story = () => {
  const [value, setValue] = useState<OutlinerValue>(SAMPLE);
  return (
    <div style={frame}>
      <Outliner value={value} onChange={setValue} frame={false} aria-label="Team" />
    </div>
  );
};

const TRIP: OutlinerValue = [
  {
    id: "t1",
    content: "Packing",
    children: [
      { id: "t1.1", content: "[x] Passport" },
      { id: "t1.2", content: "[ ] Charger and adapter" },
      { id: "t1.3", content: "[ ] Rain jacket" },
    ],
  },
  {
    id: "t2",
    content: "Monday",
    children: [
      { id: "t2.1", content: "Train to Bern, 08:02" },
      { id: "t2.2", content: "Workshop, room 4" },
      { id: "t2.3", content: "Dinner with the team" },
    ],
  },
  {
    id: "t3",
    content: "Tuesday",
    children: [
      { id: "t3.1", content: "Review the notes from Monday" },
      { id: "t3.2", content: "Site visit" },
      { id: "t3.3", content: "Train back, 17:28" },
    ],
  },
  { id: "t4", content: "Expenses", children: [{ id: "t4.1", content: "Keep the receipts" }] },
  { id: "t5", content: "Open questions" },
  { id: "t6", content: "Who books the room for the follow-up?" },
  { id: "t7", content: "Send the summary by Friday" },
  { id: "t8", content: "Ask about the second workshop" },
  { id: "t9", content: "Return the adapter" },
  { id: "t10", content: "The last block of the outline" },
];

/** The touch toolbar, forced on (`toolbar`), so it shows with a mouse too. By
 *  default (`"auto"`) it shows only where the primary pointer is a finger.
 *  Enter a block: the bar docks to the bottom edge of the window, above the
 *  on-screen keyboard when there is one. */
export const TouchToolbar: Story = () => {
  const [value, setValue] = useState<OutlinerValue>(TRIP);
  return (
    <div style={frame}>
      <Note>
        Enter a block. The keys along the bottom edge outdent, indent, move the block up and down,
        make it a task, undo and redo; the last one leaves the text.
      </Note>
      <Outliner value={value} onChange={setValue} toolbar frame={false} aria-label="Trip" />
    </div>
  );
};

/** 5000 blocks in a box: only the rows on screen are rendered. The buttons
 *  drive the outline through `apiRef`. */
export const Virtualized: Story = () => {
  const initial = useMemo<OutlinerValue>(
    () =>
      Array.from({ length: 500 }, (_, section) => ({
        id: `s${section}`,
        content: `Section ${section + 1}`,
        children: Array.from({ length: 9 }, (_, item) => ({
          id: `s${section}.${item}`,
          content:
            item === 4
              ? `Item ${item + 1}, a longer one that wraps onto a second line at this width so the rows do not all share one height`
              : `Item ${item + 1} of section ${section + 1}`,
        })),
      })),
    [],
  );
  const [value, setValue] = useState<OutlinerValue>(initial);
  const api = useRef<OutlinerHandle>(null);
  return (
    <div style={frame}>
      <Note>5000 blocks. The outline scrolls inside its own height.</Note>
      <div
        style={{
          display: "flex",
          gap: "calc(var(--sf-unit) / 2)",
          marginBlockEnd: "calc(var(--sf-unit) / 2)",
        }}
      >
        <Button size="sm" onClick={() => api.current?.edit("s250.4", 0)}>
          Edit section 251, item 5
        </Button>
        <Button size="sm" onClick={() => api.current?.select("s499")}>
          Select the last section
        </Button>
      </div>
      <Outliner
        value={value}
        onChange={setValue}
        virtualized
        apiRef={api}
        style={{ blockSize: "calc(var(--sf-unit) * 20)" }}
        aria-label="A long outline"
      />
    </div>
  );
};

const PICTURE =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMjAiIGhlaWdodD0iMTIwIiB2aWV3Qm94PSIwIDAgMzIwIDEyMCI+PHJlY3Qgd2lkdGg9IjMyMCIgaGVpZ2h0PSIxMjAiIGZpbGw9IiNkOWQ5ZDkiLz48cGF0aCBkPSJNMCAxMjAgTDkwIDQwIEwxNTAgOTAgTDIxMCAzMCBMMzIwIDEyMCBaIiBmaWxsPSIjOGE4YThhIi8+PC9zdmc+";

/** The text block types: what a block is, is read from how its text begins. */
export const BlockTypes: Story = () => {
  const [value, setValue] = useState<OutlinerValue>([
    { id: "h1", content: "# Release 4.0" },
    {
      id: "h2",
      content: "## Checklist",
      children: [
        { id: "t1", content: "[x] Freeze the API" },
        { id: "t2", content: "[/] Write the migration notes @2026-11-25" },
        { id: "t3", content: "[ ] Tag and publish @2026-01-10" },
        { id: "t4", content: "[-] Announce on the old forum" },
      ],
    },
    { id: "h3", content: "### Steps" },
    { id: "o1", content: "1. Build" },
    { id: "o2", content: "2. Run the gates" },
    { id: "o3", content: "3. Ship" },
    { id: "d", content: "---" },
    { id: "q", content: "> Make it work, make it right, make it fast." },
    { id: "c1", content: "> [!note] The size baseline is machine-specific." },
    { id: "c2", content: "> [!warning] Publishing by hand races the pipeline." },
    { id: "c3", content: "> [!danger] A tag off `main` is refused." },
    { id: "code", content: "```sh\nnpm run build\nnpm run size\n```" },
    {
      id: "meta",
      content: "Project",
      children: [
        { id: "p1", content: "status:: in review" },
        { id: "p2", content: "owner:: [[Ada]]" },
        { id: "p3", content: "due:: @2026-12-01" },
      ],
    },
  ]);
  return (
    <div style={frame}>
      <Note>
        A block that begins with #, &gt;, 1., a fence or three dashes is a heading, a quote, a
        numbered item, code or a divider. Mod+Alt+1 to 3 toggle a heading, Mod+Shift+. a quote. A
        parent counts its tasks; a late date on an open task is marked.
      </Note>
      <Outliner value={value} onChange={setValue} aria-label="Block types" />
    </div>
  );
};

/** The blocks that show their children, or another block. */
export const StructuredBlocks: Story = () => {
  const [value, setValue] = useState<OutlinerValue>([
    {
      id: "table",
      content: "{{table}}",
      collapsed: true,
      children: [
        {
          id: "r0",
          content: "Fund",
          children: [
            { id: "r0a", content: "AUM" },
            { id: "r0b", content: "Change" },
          ],
        },
        {
          id: "r1",
          content: "**Alpha**",
          children: [
            { id: "r1a", content: "1'284" },
            { id: "r1b", content: "+2.1%" },
          ],
        },
        {
          id: "r2",
          content: "Beta",
          children: [
            { id: "r2a", content: "640" },
            { id: "r2b", content: "-0.4%" },
          ],
        },
      ],
    },
    {
      id: "board",
      content: "{{kanban}}",
      collapsed: true,
      children: [
        {
          id: "k1",
          content: "To do",
          children: [
            { id: "k1a", content: "Write the notes" },
            { id: "k1b", content: "Review with [[Ada]]" },
          ],
        },
        { id: "k2", content: "Doing", children: [{ id: "k2a", content: "Freeze the API" }] },
        { id: "k3", content: "Done" },
      ],
    },
    {
      id: "source",
      content: "The source block",
      children: [{ id: "source1", content: "A child of the source" }],
    },
    { id: "embed", content: "{{embed ((source))}}" },
    { id: "image", content: `![A ridge|240](${PICTURE})` },
  ]);
  return (
    <div style={frame}>
      <Note>
        A table and a board show their child blocks; unfold them to edit the blocks. Drag a card to
        another column. The embed is the source block itself: type in either. Drag the image's right
        edge to size it.
      </Note>
      <Outliner
        value={value}
        onChange={setValue}
        onUpload={(files) => files.map((file) => URL.createObjectURL(file))}
        aria-label="Structured blocks"
      />
    </div>
  );
};

export const Empty: Story = () => {
  const [value, setValue] = useState<OutlinerValue>([]);
  return (
    <div style={frame}>
      <Note>An empty outline starts with a click, or with Enter on the placeholder.</Note>
      <Outliner value={value} onChange={setValue} aria-label="Notes" />
    </div>
  );
};

const HIGHLIGHTS: OutlinerValue = [
  {
    id: "h1",
    content: "Q3 close: ==revenue up 4%==, =={green}audit passed==, =={pink}two open findings==",
  },
  {
    id: "h2",
    content:
      "=={blue}Rates== moved first; =={orange}see [[Treasury]] and #fx for the hedge== then [[Risk]]",
    children: [
      { id: "h3", content: "=={purple}**Decision:** hold the duration==" },
      { id: "h4", content: "Pasted from Roam: ^^check the covenant^^" },
      { id: "h5", content: "Left as text: `==code==`, a == b == c, and \\==escaped==" },
    ],
  },
];

export const Highlights: Story = () => {
  const [value, setValue] = useState<OutlinerValue>(HIGHLIGHTS);
  return (
    <div style={frame}>
      <Note>
        <Kbd combo="mod+shift+h" variant="outline" /> highlights the selection. Pressed again inside
        a highlight it steps through yellow, green, blue, pink, orange and purple, then takes the
        highlight off. <code>/highlight</code> lists the colours by name.
      </Note>
      <Outliner value={value} onChange={setValue} aria-label="Highlights" />
    </div>
  );
};

export const WikiLinks: Story = () => {
  const [value, setValue] = useState<OutlinerValue>([
    { id: "1", content: "Meeting notes, see [[Project Alpha]] and [[Daily/2026-06-03]]" },
    { id: "2", content: "Backlog references [[Project Alpha]]" },
    { id: "3", content: "Random thought, filed under #ideas and #[[Next Quarter]]" },
    { id: "4", content: "Source: [the vendor's notes](https://example.com/notes)" },
  ]);
  const [log, setLog] = useState<string[]>([]);
  const onWikiLinkClick = useCallback((name: string) => setLog((l) => [...l, name]), []);
  return (
    <div style={frame}>
      <Note>
        Click a wiki link or a tag to log its name. A click on the text around it enters the block.
      </Note>
      <Outliner value={value} onChange={setValue} onWikiLinkClick={onWikiLinkClick} />
      <pre style={{ fontSize: "var(--sf-font-size-sm)" }}>clicks: {log.join(", ")}</pre>
    </div>
  );
};

function findContent(list: OutlinerValue, target: string): string | null {
  for (const b of list) {
    if (b.id === target) return b.content;
    const nested = b.children ? findContent(b.children, target) : null;
    if (nested != null) return nested;
  }
  return null;
}

export const BlockRefs: Story = () => {
  const [value, setValue] = useState<OutlinerValue>([
    { id: "src", content: "**The source bullet** that gets referenced." },
    { id: "a", content: "Body of A, which transcludes: ((src))" },
    { id: "b", content: "Another bullet that also refs ((src))" },
    { id: "c", content: "And one that points at a missing id: ((nope))" },
  ]);
  const resolveBlockRef = useCallback((id: string) => findContent(value, id), [value]);
  return (
    <div style={frame}>
      <Note>
        ((id)) transcludes the referenced bullet. Edit "The source bullet" and the references
        follow.
      </Note>
      <Outliner value={value} onChange={setValue} resolveBlockRef={resolveBlockRef} />
    </div>
  );
};

const MENU_SAMPLE: OutlinerValue = [
  {
    id: "acme",
    content: "Acme GmbH #customer",
    children: [
      { id: "acme-country", content: "country:: [[Switzerland]]" },
      { id: "acme-revenue", content: "revenue:: 1'200'000" },
    ],
  },
  { id: "rule", content: "A customer with revenue above 1 000 000 is a key account." },
  { id: "visit", content: "[ ] Visit ((acme)) in January" },
  { id: "note", content: "The terms are in ((acme)), under revenue." },
];

export const BlockMenu: Story = () => {
  const [value, setValue] = useState<OutlinerValue>(MENU_SAMPLE);
  const [chosen, setChosen] = useState("nothing yet");
  const blockHref = useCallback((id: string) => `https://example.test/notes#${id}`, []);
  const resolveBlockRef = useCallback((id: string) => findContent(value, id), [value]);
  // The application's own items: the defaults, without the embed, and one more.
  const blockMenuItems = useCallback(
    (target: OutlinerMenuTarget, defaults: OutlinerMenuItem[]): OutlinerMenuItem[] => [
      ...defaults.filter((item) => item.id !== "copy-embed"),
      {
        id: "explain",
        label: "Why does this hold",
        separatorBefore: true,
        onSelect: () =>
          setChosen(`Why does this hold: ${target.blocks.map((b) => b.id).join(", ")}`),
      },
    ],
    [],
  );
  return (
    <div style={frame}>
      <Note>
        The key at the end of a row opens the block's menu; so do a right click on a block at rest,
        a long press, and Shift+F10 on a selected block. It acts on the selected blocks when it is
        opened on one of them. Write in one block, copy the reference of another from its menu, and
        paste: the caret has not moved. "Acme GmbH" is referenced by two blocks, which its menu
        lists and its Delete counts.
      </Note>
      <Outliner
        value={value}
        onChange={setValue}
        resolveBlockRef={resolveBlockRef}
        blockHref={blockHref}
        blockMenuItems={blockMenuItems}
        aria-label="Customers"
      />
      <p style={{ margin: "var(--sf-unit) 0 0" }}>The application's item chose: {chosen}</p>
    </div>
  );
};

const MARKS_SAMPLE: OutlinerValue = [
  {
    id: "acme",
    content: "Acme GmbH #customer",
    children: [
      { id: "acme-country", content: "country:: [[Switzerland]]" },
      { id: "acme-revenue", content: "revenue:: 1'200'000" },
    ],
  },
  {
    id: "borel",
    content: "Borel SA #customer",
    children: [{ id: "borel-revenue", content: "revenue:: about 400k" }],
  },
  { id: "cato", content: "Cato AG #customer" },
  { id: "visit", content: "[ ] Visit ((acme)) in January" },
];

/** A check of the application's own, over the outline read as rows: every
 *  customer has a revenue, and a revenue is a number. */
function checkCustomers(tree: OutlinerValue): Record<string, OutlinerMark[]> {
  const rows = readOutline(tree);
  const marks: Record<string, OutlinerMark[]> = {};
  const add = (id: string, mark: OutlinerMark) => {
    marks[id] = [...(marks[id] ?? []), mark];
  };
  const revenues = rows.properties.filter((p) => p.key === "revenue");
  for (const revenue of revenues) {
    if (revenue.number === null) {
      add(revenue.id, {
        label: `"${revenue.value}" is no number`,
        tone: "danger",
        source: "revenue",
      });
      add(revenue.block, { label: "The revenue is not read", tone: "warning", source: "customer" });
    }
  }
  for (const link of rows.links) {
    if (link.kind !== "tag" || link.target !== "customer") continue;
    if (!revenues.some((p) => p.block === link.block)) {
      add(link.block, { label: "A customer has a revenue", tone: "warning", source: "customer" });
    }
    add(link.block, { label: "Synced with the register", tone: "success" });
  }
  return marks;
}

export const Marks: Story = () => {
  const [value, setValue] = useState<OutlinerValue>(MARKS_SAMPLE);
  const marks = useMemo(() => checkCustomers(value), [value]);
  const resolveBlockRef = useCallback((id: string) => findContent(value, id), [value]);
  return (
    <div style={frame}>
      <Note>
        The application marks blocks from outside: here a check over the outline read as rows
        (readOutline) says that every customer has a revenue and that a revenue is a number. A sign
        at the end of the row takes the colour of the block's strongest mark, and the block's menu
        reads the marks first. Correct "about 400k" to a number, or give Cato AG a revenue, and the
        marks go.
      </Note>
      <Outliner
        value={value}
        onChange={setValue}
        marks={marks}
        resolveBlockRef={resolveBlockRef}
        aria-label="Customers"
      />
    </div>
  );
};
