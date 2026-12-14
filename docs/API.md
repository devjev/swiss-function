# API reference

Per-component prop/element reference for every exported component in the library.

> For "when the user asks for X, reach for Y" guidance, token/`cx()` conventions,
> and anti-patterns, see [AGENTS.md](../AGENTS.md). For *why* the library looks
> the way it does, see [AESTHETICS.md](../AESTHETICS.md).
>
> **Maintenance:** keep this file in sync with the code. Whenever a documented
> prop, default, element, or `--sf-*` variable changes, update the matching
> section in the same change. When a component is added, add a section for it.

## BoxPlot

`import { BoxPlot } from "@tarassov-ch/swiss-function/box-plot"`

Compare distributions across categories. Each cell is the five-number summary of a sample (or a precomputed summary from a warehouse query), drawn by default in Tufte's reduced form: a thin line from each whisker end to the quartile, a dot at the median, and the interquartile range left as the gap between them, so the ink is the data. `scaffolding="full"` draws the classic box with a median line; `shape="violin"` mirrors a Gaussian kernel density around the centre line with the quartile marks inside. Mixes in the shared `ChartScaffoldingProps` (frame/fullscreen/controls/zoom/annotations/labels/posture, issue #35) plus `ChartSelectionProps` (`selectable` click-to-freeze selection with a pinned popover). Extends `HTMLAttributes<HTMLDivElement>`.

Categories follow the measured-label recipe: along x they are thinned or ellipsized (full text in a `title`), never rotated; down the side (`orientation="horizontal"`) they thin to the label height and ellipsize to a column cap. The value axis is nice-ticked and, like BarChart, is the axis that zooms.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `categories` | `string[]` | n/a | Category labels. |
| `series` | `BoxSeries[]` | n/a | `{ name, values?, stats?, color? }`. `values` is one raw sample array per category; `stats` is one precomputed `BoxStats` (`{ min, q1, median, q3, max, outliers?, n? }`) per category and wins for the summary (samples still feed the violin). Several series draw side by side per category. |
| `whiskers` | `"tukey" \| "minmax"` | `"tukey"` | For raw samples: whiskers stop at the last value inside `q1 - 1.5 IQR` / `q3 + 1.5 IQR` with the rest as hollow outlier dots, or run to the extremes. |
| `shape` | `"quartile" \| "box" \| "violin"` | follows `scaffolding` | The drawn form: `quartile` under `minimal`/`hover`, `box` under `full`. A violin needs raw `values`; a stats-only cell falls back to the box. |
| `orientation` | `"vertical" \| "horizontal"` | `"vertical"` | Categories along x with the value axis vertical, or categories down the side with the value axis horizontal. |
| `valueDomain` | `[number, number]` | auto-fit | Value range; auto-fit spans the whiskers and outliers with 5% air. |
| `clipOutliers` | `boolean` | `false` | The auto domain comes from the whisker extent alone, and outliers beyond the visible range are drawn pinned at the plot edge as a hollow dot with a `+n` count, so one far value cannot compress every other cell. |
| `showValues` | `boolean` | `false` | Print each median beside its mark (mono). |
| `valueFormat` | `(value: number) => string` | Swiss `formatNumber` | Formats printed values, the crosshair and the default tooltip. |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | px or CSS value. |
| `showLegend` | `boolean` | `true` when >1 series | Legend below the chart. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. The value axis and gridlines fade in on hover. |
| `zoomable` | `boolean` | `false` | Value-axis zoom (y when vertical, x when horizontal): wheel, drag, arrows, `+`/`-`/`0`, the toolbar marquee; `aria-live` range announcements. |
| `zoomOutLimit` | `number` | `1` | Zoom-out past the data as a multiple of the span; `Infinity` = arbitrary. |
| `onValueDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every value-axis zoom/pan (`null` = full range). |
| `annotations` | `ChartAnnotation[]` | n/a | Data-anchored overlays. Vertical: `x` is a fractional category index, `y` a value (`hline` for an SLO). Horizontal: the roles swap (`vline` for a value). |
| `onAnnotationsChange` | `(annotations: ChartAnnotation[]) => void` | n/a | With `controls`, enables annotation editing. |
| `controls` | `boolean` | `false` | On-chart toolbar: zoom cluster (when `zoomable`) + annotation tools (when editable). |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `onPointActivate` | `(datum: BoxDatum) => void` | n/a | Click/Enter on a cell; `BoxDatum` is `{ category, series, stats }`. |
| `selectable` / `selection` / `defaultSelection` / `onSelectionChange` / `renderSelection` | see Scatterplot | off | Click a cell to pin a popover at its median that tracks zoom/resize; re-click, Escape, outside press or ✕ clears. |
| `renderTooltip` | `(datum: BoxDatum) => ReactNode` | the five numbers, `n` and the outlier count | Custom tooltip. |

Note: `clipOutliers` changes only the auto-fit and the drawing of out-of-range outliers; the tooltip still reports the full outlier count, and an explicit `valueDomain` still wins.

Colour is neutral ink by default (the first series full-strength `--sf-color-fg`, the second the accent); pass `color` per series when the hue means something. Outliers are hollow dots in the series colour. The exported statistics helpers live on the component's entry: `BoxStats` and `BoxWhiskers` types.

```tsx
<BoxPlot
  categories={["gateway", "auth", "search"]}
  series={[{ name: "Latency", values: [gatewayMs, authMs, searchMs] }]}
  yLabel="Request latency (ms)"
/>
<BoxPlot categories={regions} series={[{ name: "Order value", values }]} orientation="horizontal" />
<BoxPlot categories={services} series={[{ name: "p50", stats: warehouseSummaries }]} scaffolding="full" />
<BoxPlot categories={services} series={[{ name: "Latency", values }]} shape="violin" />
<BoxPlot
  categories={services}
  series={[{ name: "Latency", values }]}
  frame
  controls
  zoomable
  selectable
  annotations={[{ type: "hline", y: 200, label: "SLO 200 ms" }]}
/>
```

## BulletChart

`import { BulletChart } from "@tarassov-ch/swiss-function/bullet-chart"`

A bullet graph (Stephen Few's design specification, d3 "Bullet chart"): a KPI as a thin measure bar over a thicker band of qualitative tiers, a target tick and optional comparative ticks, one row per item, stacking as a panel. The honest replacement for a gauge: linear, dense, monochrome except for the measure. One shared `domain` gives the panel a single axis (zoomable on the value axis, annotatable); without it every row resolves its own scale and shows it on hover. Mixes in the shared `ChartScaffoldingProps` and `ChartSelectionProps` (see BarChart). Extends `HTMLAttributes<HTMLDivElement>`. Pairs with `Stat` / `Stat.Group`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `BulletItem[]` | n/a | `{ label, sublabel?, value, target?, ranges?, comparative?, domain?, tone?, goodDirection? }` per row. `ranges` are the ascending upper bounds of 2 to 5 tiers (the last bound below the scale's end leaves a final tier); `comparative` adds thinner ticks (last period, plan); `goodDirection: "down"` (churn, latency) reverses the tier shading. |
| `domain` | `[number, number]` | n/a | One scale for the whole panel, with one axis. Without it each row uses `item.domain`, else a zero-anchored auto-fit of its numbers. |
| `tone` | `"neutral" \| "primary" \| "success" \| "warning" \| "danger"` | `"primary"` | The measure bar's colour; an item's own `tone` wins. Colour only where it means status. |
| `rangeFill` | `"dither" \| "shade"` | `"dither"` | Tiers as densities of the house halftone (the poorest tier densest, 50% down to plain) or as grey shades stepping lighter. |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Rows across the panel, or columns side by side with the axis on the left. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Row height on the unit grid: 1u / 1.5u / 2u. The band is half a row, the measure a third of the band. |
| `showValues` | `boolean` | `true` | Prints each value at the row's end in Swiss number formatting (`1'284'500`). |
| `valueFormat` | `(value: number) => string` | Swiss, 2 decimals max | Formats the readout, the tooltip and the crosshair. |
| `height` | `number \| string` | rows at their `size` (8u vertical) | With a height the rows share it evenly. |
| `xLabel` / `yLabel` | `string` | n/a | The value axis label (horizontal / vertical). |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | On a shared scale the panel axis and gridlines fade in on hover (`full`: always). On per-row scales the hovered row shows tick marks and its scale's end (`full`: every row). |
| `zoomable` | `boolean` | `false` | Value-axis zoom, only with a shared `domain` (wheel, drag, arrows, `+`/`-`/`0`, the toolbar marquee). |
| `zoomOutLimit` | `number` | `1` | Zoom-out past the data as a multiple of the span. |
| `onValueDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every zoom/pan (`null` = full range). |
| `annotations` / `onAnnotationsChange` / `controls` | see BarChart | n/a | On a horizontal panel an annotation's `x` is a value (a `vline` is a reference level) and `y` a fractional row index; vertical swaps them. Shared `domain` only. |
| `fullscreen` / `frame` | `boolean` | `false` | Maximize toggle; a 1px framed panel. |
| `selectable` / `selection` / `defaultSelection` / `onSelectionChange` / `renderSelection` | see Scatterplot | off | Click a row to pin a popover at the bar's end. |
| `onPointActivate` | `(datum: BulletDatum) => void` | n/a | Click/Enter on a row (drill-down). `BulletDatum` carries the row, its scale and the tier the value falls in. |
| `renderTooltip` | `(datum: BulletDatum) => ReactNode` | label, value / target, delta to target, tier | Custom tooltip. |

With `controls` on a horizontal panel, the rows start below the overlaid toolbar, by 2u or by the toolbar's measured height plus a quarter unit when it wraps (the annotation tools on a narrow plot), so the toolbar sits in empty space above the first row and a `vline` label clears it; the labels and values columns take the same inset, and nothing changes when `controls` is off or the panel is vertical.

Few's rules in the drawing: the measure is a thin bar centred in the band, the target a short perpendicular tick in full-strength fg, comparatives thinner and subtler, the tiers monochrome, the label to the left with an optional mono sublabel (the unit or period), the value printed at the row's end. The measure grows from zero when the scale crosses it, else from the scale's start. Every row is a focusable button (Enter / Space activate).

```tsx
<BulletChart
  items={[
    { label: "Revenue", sublabel: "CHF k", value: 1284, target: 1400, ranges: [900, 1200, 1600] },
    { label: "Churn", sublabel: "%", value: 2.3, target: 2, ranges: [1.5, 3, 5], domain: [0, 6], goodDirection: "down" },
  ]}
/>
<BulletChart items={regions} domain={[0, 150]} zoomable controls annotations={[{ type: "vline", x: 100, label: "quota" }]} />
<BulletChart items={regions} domain={[0, 150]} orientation="vertical" height={260} />
```

## Conventions

- Every component is `forwardRef`, spreads unknown props to its root element, and
  merges `className` via `src/lib/cx.ts`.
- Sizes (`sm`/`md`/`lg`) map to `--sf-unit` multiples: `1` / `1.5` / `2`
  (20 / 30 / 40px at the default compact density, 24 / 36 / 48px under
  `data-density="comfortable"`).
- Density is an attribute, like the theme. The default is compact: 14px text
  (`--sf-font-size-base`) on a 20px unit (`--sf-leading-base`), with `sm` / `lg`
  type at 12 / 16px. `data-density="comfortable"` on any ancestor switches a
  subtree to 16px on 24px (14 / 18px); `data-density="compact"` switches a
  region back. A density is those four tokens: every other dimension is a
  multiple of `--sf-unit`, the `--sf-space-N` ladder included (sixths of the
  unit). `--sf-table-row-height` is the default body row of DataTable and
  Explorer (1.25u = 25px compact, 1.5u = 36px comfortable). Floaters that
  portal to `<body>` take the root's density, so set it on the root for a
  whole app. Components that need px (DataTable, Explorer, TableInput rows)
  measure the unit once at mount: set the density before they mount.
- Touch is automatic; see the Touch section below. On a device whose primary
  pointer is a finger the root takes the comfortable density (unless it
  carries a `data-density`), text fields are at least 16px and small controls
  answer on a 44px hit area.
- "u" means one `--sf-unit`. e.g. `0.25u` = `calc(var(--sf-unit) / 4)`.
- Styling is overridden through `--sf-*` custom properties, never by branching in
  JS. Dark mode is `[data-theme="dark"]` on any ancestor.
- Depth on controls comes from the **material layer** in `tokens.css`: one light
  (`--sf-light-x` / `-y`, from the top left by default; a document-level
  setting, set it on `:root` or the theme element) and the recipes derived from
  it, the `--sf-elevation-N` / `--sf-recess-N` casts included: `--sf-edge` / `--sf-edge-soft` (the 1px lit and shade bands of a key, whose colours are `--sf-edge-lit-color` / `--sf-edge-shade-color` for a shape that has to paint a band itself; `--sf-edge-row` keeps only the top and bottom bands for a key in a joined row),
  `--sf-groove` (a flush slot for fields, tracks and rails), `--sf-cap-rest` /
  `--sf-cap-pressed` (+ `-round`) for small caps, `--sf-curve` (the amplitude of
  a curved face; `--sf-curve-scale` multiplies it per subtree, which is what a
  component's `curve` prop sets) and `--sf-engrave` (a legend cut into a cap). The dark theme
  re-declares them with its own values. `--sf-elevation-N-drop` is the same cast
  in `filter: drop-shadow()` syntax, for a shape a box-shadow cannot follow: one
  that is masked or clipped (the shadow would be cut away with it, so the filter
  goes on the shape's parent) or drawn in SVG. It carries the cast only; an
  inset, such as the dark theme's rim and film, is not castable and stays on the
  element. Curved faces live in
  `@tarassov-ch/swiss-function/lib/surface`: `surfaceClass.dish` / `.dome` /
  `.concave` / `.flat`, painted over the element's `--sf-cap` colour, exposed by
  Button, Kbd, Switch, Slider, LaunchButton and ToggleGroup (keys) and by
  DigitInput, Input and DigitInputMicro (slots, `concave`) as `surface`; the `ControlSurface` type is
  exported from `/button` and the barrel. The stylesheet also carries a `bowl`
  class (composed by a component, not offered as a `surface` value): the dish
  hollowed on both axes, for a face too big for one ramp to read as anything but
  a wash.
  A ramp is for a cap of one or two units: Kbd, LaunchButton, Switch, Knob and
  DigitInput carry one by default, while Button, ToggleGroup, WindowArray title
  bars and the DataTable / Explorer headers are `"flat"` by default and take a
  ramp through `surface` / `headerSurface`.
- Structural lines come in three tones, chosen by role:
  `--sf-color-border-strong` outlines a region (a table, a panel, a window, a
  popup) and draws the rules of its chrome; `--sf-color-border` is the edge of
  a control and of a small nested box; `--sf-color-border-subtle` separates
  repeated things (cells, rows, days, menu separators, axis lines). The first
  two reach at least 3:1 on the page in both themes. To soften the whole
  library, override the three on any ancestor.
- Elevation in the light theme is a hard cast at every level:
  `--sf-elevation-1` to `-5` are a zero-blur offset of 1, 2, 3, 4 and 6px in
  `--sf-color-border-strong`. No level blurs.
- Text-entry controls (Input, TextEdit, Combobox, DatePicker, DigitInput) are
  ruled boxes: the fill is `--sf-color-input-bg` (the page colour by default)
  inside the control edge, and focus turns the edge primary and doubles it.
  Override `--sf-color-input-bg` on any ancestor to tint the fields
  (`--sf-color-input-bg: var(--sf-color-bg-subtle)` gives a filled field).
- Typography: `--sf-font-sans` prefers IBM Plex Sans and `--sf-font-mono`
  JetBrains Mono. Both load through the optional `fonts.css`; without it each
  falls back to the system stack.
- Focus rings are tunable everywhere: every `:focus-visible` rule draws
  `var(--sf-focus-ring-width, 2px) solid var(--sf-color-focus-ring)` with
  `outline-offset: var(--sf-focus-ring-offset, <per-rule default>)`. Set the
  variables on any ancestor to restyle rings for that subtree, or
  `--sf-focus-ring-width: 0` to disable them, e.g. inside a container that
  already communicates focus itself. `--sf-focus-ring-offset` has no global
  default on purpose; each rule keeps its own fitting offset until you set it.
- Required props show `n/a` in the Default column. Props "extend `HTMLAttributes`"
  means native attributes pass through to the root and aren't re-listed.
- Many compound components are thin wrappers over Base UI (`@base-ui/react`);
  their parts forward props to the underlying primitive; see the Base UI docs
  for the full surface.
- Overlays stack in the browser's top layer, in the order they open. Every
  overlay's portal (Dialog, Drawer, Popover, Menu and ContextMenu, the MenuBar
  dropdowns, the Picker, Selector and Combobox lists, the DatePicker calendar)
  and the Outliner's keyboard bar enter the top layer as they mount
  (`popover="manual"` and `showPopover()`), so the one opened last is on top:
  a menu in a dialog, a dialog opened from a popover, a second dialog over the
  first. No z-index decides between them, and a page element at any z-index
  sits under them. A portal in the top layer is a zero-size box at the top left
  of the viewport and draws nothing; its floaters are placed as at the body.
  Dismissal, focus and scroll lock stay Base UI's. The `--sf-z-*` scale
  (`-dropdown` 1000 to `-tooltip` 1400) orders what is not in the top layer: the
  full-screen forms of Fullscreen, the charts, Graph, Map and ChatDrawer, and
  every overlay in a browser without the Popover API (Firefox before 125,
  Safari before 17), where the portals stack by a z-index from 1401 up, in the
  order they opened.

  An element of the app's own that must show above an open overlay (a toast, a
  global progress bar) enters the top layer after it, since a z-index cannot
  reach it:

  ```ts
  toast.setAttribute("popover", "manual");
  toast.showPopover(); // again, after hidePopover(), to come back on top
  ```

**Components (A to Z):** BarChart · Box · BridgeChart · Button ·
ButtonGroup · Chat · Checkbox · CodeEditor · DataTable · DatePicker · Dialog · DigitInput · DigitInputMicro · Dropzone ·
Explorer · Field · FieldLayout · Fullscreen · Graph · Grid · Heatmap · Input · Markdown · Menu ·
MenuBar · NonIdealState · Outliner · Pane · Picker · PointCloud · Popover · Prose · Radio ·
Reflow · Scatterplot · Selector · Skeleton · Spinner · StreamingTerminalText ·
Surface · Switch · Tabs · TextEdit · TextEditInline · Timeline · ToggleGroup · WindowArray

---

## Touch

What the library does on a device whose primary pointer is a finger
(`@media (pointer: coarse)`), and the pieces an app can use for its own
controls. Nothing here needs switching on.

| Token | Mouse | Finger | Notes |
| --- | --- | --- | --- |
| `--sf-hit-min` | `0px` | `2.75rem` (44px) | The side of the area a small control answers on. The control keeps its size; an invisible pseudo-element carries the area (`lib/hitArea`). |
| `--sf-hit-tight` | `0px` | `1.5rem` (24px) | The same for a control that sits against others, and the least a drag handle is wide. The WCAG 2.5.8 minimum. |
| `--sf-text-entry-min` | `0px` | `1rem` (16px) | The floor of every text field's font size. iOS zooms the page when a field under 16px takes focus. |
| `--sf-table-column-hold` | `0` | `1` | Whether the columns of a `DataTable` or an `Explorer` hold their width when they do not fit: 0, they squeeze toward their minimum before the table scrolls; 1, they keep their width and the table scrolls sideways at once. A number (0 or 1) multiplied into each track's minimum. The components' `columnShrink` prop overrides it per instance. |
| `--sf-safe-top` / `-right` / `-bottom` / `-left` | `env(safe-area-inset-*)` | same | The part of each screen edge a notch or the home indicator covers. 0 unless the page's viewport meta has `viewport-fit=cover`. `Drawer`, a maximized `Dialog`, `Fullscreen`, a full-screen chart and a full-screen `ChatDrawer` pad themselves by them; a full-screen `Graph` or `Map` keeps its canvas edge to edge and moves its `Controls`, `Minimap` and fullscreen key in. A surface that fills the screen publishes the insets to what sits in its corners as `--sf-fs-top` / `-right` / `-bottom` / `-left` (0 elsewhere). |

The density follows too: with a coarse pointer the root is 16px on a 24px unit
(the `comfortable` values) unless it carries `data-density`. Set
`data-density="compact"` on the root to keep the dense metrics on a phone; the
touch tokens still apply. Set a token on any ancestor to override it
(`--sf-hit-min: 2.75rem` on a kiosk whose touch screen reports a mouse, `0px`
to switch the expansion off; `--sf-table-column-hold: 0` to keep the tables of
a region squeezing on a phone).

**Hit areas**, `import { hitArea } from "@tarassov-ch/swiss-function/lib/hit-area"`.
Class names that grow a control's hit area without changing its size. Add one
to an element that does not clip its overflow:

| Class | For | Area |
| --- | --- | --- |
| `hitArea.both` | A control with room around it (a checkbox, a switch) | `--sf-hit-min` on both axes |
| `hitArea.block` | A control in a row of siblings (a button, a tab) | `--sf-hit-min` high, `--sf-hit-tight` wide |
| `hitArea.inline` | A control in a column of siblings (a tree chevron, a row grip) | `--sf-hit-min` wide, `--sf-hit-tight` high |
| `hitArea.tight` | Neighbours on both axes (a key inside a heading) | `--sf-hit-tight` both ways |
| `hitArea.handle` | A splitter or resize edge (uses `::before`) | `--sf-hit-tight` across |
| `hitArea.thumb` | A slider thumb (uses `::before`) | `--sf-hit-min` both ways |

The first four use the element's `::after`, the last two its `::before`; the
one used must be free. An area that grows into a sibling takes that sibling's
taps, which is what the variants are for.

**Hooks** (each also has a subpath: `lib/use-media-query`, `lib/use-long-press`,
`lib/use-fit-text`):

| Export | Notes |
| --- | --- |
| `useCoarsePointer()` | `true` where the primary pointer is a finger. For behaviour with no CSS form (a toolbar that stands in for keyboard chords). Sizes belong to the tokens. |
| `useMediaQuery(query)` | Whether a media query matches, live; `false` on the server. For what follows the viewport or the device. Container width takes `useCollapse`. |
| `useLongPress(onLongPress, { delay, tolerance, enabled })` | A long press with a finger (500ms, 8px of wander): the touch form of a right click, for a component that opens its own menu from `onContextMenu` (iOS Safari fires no `contextmenu` event). Returns capture-phase pointer handlers to spread on a container; the callback gets the point and the pressed element. |
| `useFitText(minScale = 0.5)` | A ref for one line of text that must not be cut: sets `--sf-fit` on the element (1, or the ratio that makes it fit, never under `minScale`). Apply it as `font-size: calc(<size> * var(--sf-fit, 1))` with `white-space: nowrap`. `Stat` uses it for its value. |
| `useSfSensors({ keyboard })` | The drag sensors of every widget (`lib/dnd`): see SfDndProvider. |

**What changes for a finger** in the components: hover styles are off (every
`:hover` rule is inside `@media (hover: hover) and (pointer: fine)`); a
draggable row or heading still scrolls under a swipe and is picked up by a
finger that rests 250ms; `Explorer` and the `DataTable` heading menu open on a
long press; a `DataTable` cell opens its editor on a second tap; `SplitPane`
and `ChatDrawer` overlay their panel in a narrow container; a windowed
`Dialog` fills a phone's screen; `Calendar` shows as many days as fit;
`Outliner` shows a toolbar for the structure commands above the on-screen
keyboard; a chart reads the value under a finger that rests on its plot (the
long-press scrub, below) and folds its toolbar into one tool key on a narrow
plot; `WindowArray` stacks the windows of a column instead of squeezing them.

**The long-press scrub** is the touch form of a chart's hover. A finger that
rests 300ms on the plot (within 8px) takes the crosshair and the tooltip with
it until it lifts; the reading stays, as after a tap, until the next press.
Before the rest the gesture is the page's (it scrolls) or a zoomable chart's
(it pans); a pinch zooms as before. It is off while a drawing tool or the
zoom marquee is armed. Every chart with a hover reading over `data-idx` marks
or over its plot has it (`useScrub` in `lib/chart`, wired by the shared
scaffold).

**Checking it**: `npm run mobile` renders every story at 390 x 844 with touch
emulation and counts page overflow, controls cut by a clipping ancestor or by
the screen edge, colliding text, hit areas under 24px and text fields under
16px against
`perf/mobile-baseline.json`. `VRT_PHONE=1 npm run vrt` adds the same viewport
to the pixel gate.

---

## AgentComposer

`import { AgentComposer } from "@tarassov-ch/swiss-function/agent-composer"`

**Prototype.** Compose LLM agents as an instance tree: each node is one use of
a catalog agent and holds the agent it instantiates, the parameters for that
use, a one-line context preview, and its children (agent instances or tool
leaves tagged `AGT` / `FNC` / `MCP`). Agent instances are hairline chassis
(borders mean "contains"); tool leaves share the same row anatomy without a
frame; light L-traces connect each child to its parent's rail. Using the same
agent twice creates two independent instances (hover one to cross-highlight its
other sites); collapse cascades to all descendants; cycles are
unrepresentable by construction. There is no outer container: the root chassis
is the frame. **Reorder siblings by dragging a node's header** (pointer;
lazy-loaded dnd-kit) or with `Alt+↑/↓` (keyboard) — order is significant, it is
the order the parent's model sees the tool specs. Drag is constrained to a
node's own siblings (a node moves among its peers, never across parents).
MDL/HPR/CTX rows fire `onRequestEdit`.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` / `defaultValue` | `AgentComposerAgent` | — | The root instance (controlled / uncontrolled). |
| `onChange` | `(next: AgentComposerAgent) => void` | — | Fires after a structural edit (reorder, re-parent, remove). |
| `collapsed` / `defaultCollapsed` | `string[]` | `[]` | Collapsed agent ids (controlled / uncontrolled). |
| `onCollapsedChange` | `(ids: string[]) => void` | — | Collapse state changes (collapsing emits the whole cascaded set). |
| `onRequestEdit` | `(nodeId, part: "model" \| "hyperparams" \| "context") => void` | — | Open your editor for the MDL / HPR / CTX row. |
| `onExternalDrop` | `(drop: AgentComposerExternalDrop) => void` | — | Under a shared `SfDndProvider`, fires when a foreign element is dropped onto a node: `{ active, overId }`. See SfDndProvider. |
| `readOnly` | `boolean` | `false` | Static viewer: no structure edits, no drag. |
| `kindLabel` | `(kind: string) => string` | AGT/FNC/MCP | Override the kind micro-tags. |

Keyboard: `↑↓` move, `←→` collapse/expand or step in/out, `Alt+↑↓` reorder
siblings, `Alt+←` outdent, `Alt+→` indent into the previous agent sibling,
`⌫` remove, `Enter` toggles an agent or opens the row's editor, `Home`/`End`
jump. Pure tree helpers are exported from the same entry (`findPathById`,
`moveSibling`, `reorderSiblings`, `siblingIds`, `indentNode`, `outdentNode`,
`insertChild`, `removeNode`, `descendantAgentIds`, `composerStats`,
`agentUseCounts`).

## AudioPlayer

`import { AudioPlayer } from "@tarassov-ch/swiss-function/audio-player"`

A self-contained audio player: play / pause / stop transport, a quantized wave
visualization, a monospace elapsed / total readout, and a cycling
playback-rate button, in one dense instrument row. The component owns a hidden
`<audio>` element: pass `src` and wire the callbacks (or `apiRef`) to
integrate. Two layouts share the same parts: `"inline"` (default) is one dense
instrument row; `"panel"` stacks a taller wave display over a control bar of
raised buttons inside one bordered chassis (the Windows 95 Sound Recorder
posture, restated in tokens). Two visualizations share one visual language of
discrete 2px blocks: `"waveform"` (default) fetches and decodes the whole track once
(`OfflineAudioContext`, no user gesture needed), draws its amplitude profile
as mirrored quantized columns, fills the played prefix in accent, and doubles
as the seek slider; `"bars"` draws live log-spaced analyser columns while
playing (LED-meter stacks) and never fetches the file a second time — the mode
for streams and very long files. An undecodable `src` (stream, missing CORS,
unsupported codec) automatically falls back from `"waveform"` to `"bars"` with
a dev warning. Renders a `<div role="group">`; extends
`HTMLAttributes<HTMLDivElement>` (minus `color` and the callback names).

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | `string` | — | Audio URL (http(s), blob, data). Changing it stops playback and reloads. |
| `visualization` | `"waveform" \| "bars"` | `"waveform"` | Wave panel mode; waveform auto-falls back to bars when the file can't be fetched/decoded. |
| `layout` | `"inline" \| "panel"` | `"inline"` | `"inline"` is one dense row; `"panel"` is the deck reading: a taller wave display stacked over a control bar of raised buttons in one bordered chassis. |
| `color` | `string` | `--sf-color-primary` | Accent (any CSS colour or token): played columns, playhead, live bars. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Wave-panel height (1.5u / 2u / 3u) and transport density. |
| `elevation` | `0..5` | — | Wave-panel depth on the `--sf-elevation-N` scale; omitted = flat. |
| `rates` | `number[]` | `[1, 1.5, 2, 0.5]` | Rate-button cycle, starting at the first entry. `[]` hides the control. |
| `loop` | `boolean` | `false` | Restart when the track ends. |
| `autoPlay` | `boolean` | `false` | Best-effort: blocked autoplay leaves the player paused (and calls `onError`). |
| `preload` | `"none" \| "metadata" \| "auto"` | `"metadata"` | The `<audio>` element's preload hint. |
| `crossOrigin` | `"anonymous" \| "use-credentials"` | — | Applied to the element and the waveform fetch. Required to visualize cross-origin media (see below). |
| `disabled` | `boolean` | `false` | Disables the transport and removes the seek slider from the tab order. |
| `aria-label` | `string` | `"Audio player"` | Accessible name of the player group. |
| `apiRef` | `RefObject<AudioPlayerApi>` | — | Imperative `play()` / `pause()` / `stop()` / `seek(seconds)` — e.g. to pause every other player. |
| `onPlay` / `onPause` / `onEnded` | `() => void` | — | Element playback events. |
| `onTimeUpdate` | `(currentTime, duration) => void` | — | The element's `timeupdate` (~4 Hz). |
| `onRateChange` | `(rate: number) => void` | — | Fires when the rate button cycles. |
| `onError` | `(error: MediaError \| Error) => void` | — | Media errors and rejected `play()` calls (e.g. blocked autoplay). |

**Seek.** The waveform is the slider (`role="slider"`, `aria-valuetext`
`"0:12 of 3:45"`): click/drag scrubs with pointer capture and commits live
(throttled to one seek per frame); `←`/`→` step 5 s, `Home`/`End` jump,
`Space`/`Enter` toggle playback. The playhead snaps to the value, never eases.
Bars mode has no positional seek surface (keyboard still works).

**CORS.** Playback of cross-origin media always works, but *visualizing* it
requires CORS: without `crossOrigin` + permissive headers the waveform fetch
fails (→ bars fallback) and the analyser reads silence. In waveform mode the
file is fetched twice (element + decode); `preload="metadata"` keeps the
element light and the second request normally hits the HTTP cache.

**Reduced motion.** The playhead still moves (it is content) but updates at
the element's own `timeupdate` cadence instead of every frame; live bars draw
a single "signal present" frame per play instead of animating.

**Corners:** the wave panel reads `--sf-audio-player-radius` (default
`--sf-radius-default`), so it can be squared to sit with the dither family
without touching the global radius.

```tsx
<AudioPlayer
  src="/media/standup-2026-08-14.ogg"
  onEnded={() => markListened(id)}
/>

// A stream: no decodable whole file, so ask for live bars directly.
<AudioPlayer src={streamUrl} visualization="bars" rates={[]} />
```

## BarChart

`import { BarChart } from "@tarassov-ch/swiss-function/bar-chart"`

Responsive bar chart with Tufte/hover/full scaffolding modes. Several series sit side by side, or pile into one bar per category with `stacked`. Mixes in the shared `ChartScaffoldingProps` (frame/fullscreen/controls/zoom/annotations/labels/posture, the same set as Scatterplot/CandlestickChart, issue #35), `ChartFormatProps` (see [Chart formatting](#chart-formatting)) plus `ChartSelectionProps` (`selectable` click-to-freeze selection + a pinned popover, see Scatterplot). Extends `HTMLAttributes<HTMLDivElement>`.

**Stacking** (issue #98): `stacked` piles the series into one bar per category, in value units. Positives stack up from the baseline and negatives hang down from it, so a bar is never shorter than one of its own parts, and the value axis spans the stack totals rather than the individual values. `stacked="percent"` normalizes every bar to the same height and each part to its share of the category, re-ticking the value axis in percent; a share of a total is undefined once a part is negative, so a negative counts as nothing there (its value still travels with the segment, for the tooltip to print). Stacked segments touch, so they step through the neutral ink ramp (the same ladder as `Marimekko` and `PieChart`), separated by a 1px page-coloured hairline, and a series' own `color` still wins; grouped bars keep the accent colour, since position already tells them apart. The Tufte value label prints the *stack's total* above the bar (the one figure the axis cannot be read for), and each segment reports its `share` alongside its value on hover, activate and selection.

All 2D charts share the measured-label behavior (chart-polish milestone): tick and category labels are measured with real text metrics, thinned until nothing collides (first and last always survive), and long categorical labels are ellipsized with the full text in a `title`, never rotated. The y-axis column auto-sizes to the widest measured label via `--sf-axis-label-width` on the chart root; set that variable yourself on a container to pin several stacked charts to one column width. Hairline chrome (gridlines, ticks, wicks, cell edges) is device-pixel-snapped; numerals are tabular; resize tracks 1:1 with coalesced recomputes and stable label sets (step hysteresis).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `categories` | `string[]` | n/a | x-axis category labels. |
| `series` | `BarSeries[]` | n/a | `{ name, values, color? }` per series. |
| `stacked` | `boolean \| "percent"` | `false` | Pile the series into one bar per category instead of setting them side by side. `true` stacks in value units, `"percent"` normalizes each bar to its category's mix. |
| `fill` | `"ramp" \| "dither"` | `"ramp"` | How a **stacked** segment with no `color` is painted: the neutral ink ramp (first series darkest) or the house halftone. Ignored when grouped. |
| `yDomain` | `[number, number]` | auto-fit | Y range (zero-anchored when all positive). While zoomed, the value axis follows this extent. Stacked, the auto range spans the stack totals. |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | px or CSS value. |
| `showLegend` | `boolean` | `true` when >1 series | Legend below the x-axis. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. |
| `zoomable` | `boolean` | `false` | Interactive **value-axis (y) zoom**, x is categorical, so wheel/drag/`↑`/`↓`/`+`/`-`/`0` window the continuous value axis; the toolbar marquee zooms to a y-band; `aria-live` range announcements. |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go **past** the data, as a multiple of the data span; `Infinity` = arbitrary. `1` stops at the data. Reset (`0`/double-click) still returns to the data. |
| `onValueDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every value-axis zoom/pan (`null` = reset to the full range). |
| `annotations` | `ChartAnnotation[]` | n/a | Data-anchored overlays (see Scatterplot); `hline` is the natural reference level. `x` anchors to a fractional category index. |
| `onAnnotationsChange` | `(annotations: ChartAnnotation[]) => void` | n/a | With `controls`, enables annotation editing (same interactions as Scatterplot). |
| `controls` | `boolean` | `false` | On-chart toolbar: zoom cluster (when `zoomable`) + annotation tools (when editable). |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `onPointActivate` | `(datum: BarTooltipDatum) => void` | n/a | Click/Enter on a bar, a drill-down hook; swap the data yourself and render your own breadcrumb. |
| `renderTooltip` | `(datum: BarTooltipDatum) => ReactNode` | default formatter | Custom tooltip. `BarTooltipDatum` carries `share` when stacked. |

## Box

`import { Box } from "@tarassov-ch/swiss-function/box"`

Flexible container with elevation and unit-based padding. Extends `HTMLAttributes<HTMLElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `0` | Shadow depth. |
| `padding` | `number \| string` | `1` | `number` → `--sf-unit` multiples; `string` → raw CSS. |
| `render` | `useRender.RenderProp` | `<div />` | Base UI render prop to swap the root element. |

## BridgeChart

`import { BridgeChart } from "@tarassov-ch/swiss-function/bridge-chart"`

Waterfall/bridge chart of cumulative deltas and totals. Mixes in the shared `ChartScaffoldingProps` (frame/fullscreen/controls/zoom/annotations/labels/posture, issue #35) plus `ChartSelectionProps` (`selectable` click-to-freeze selection + a pinned popover — see Scatterplot; `onPointActivate` is also added here). Extends `HTMLAttributes<HTMLDivElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `BridgeItem[]` | n/a | `{ label, value, kind: "total" \| "delta" }`. |
| `yDomain` | `[number, number]` | auto-fit | Y range. While zoomed, the value axis follows this extent. |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | px or CSS value. |
| `showConnectors` | `boolean` | `true` | Dashed connectors between bars. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. |
| `zoomable` | `boolean` | `false` | Interactive **value-axis (y) zoom**, the waterfall's x is categorical, so wheel/drag/`↑`/`↓`/`+`/`-`/`0` window the value axis; toolbar marquee zooms to a y-band. |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go **past** the data, as a multiple of the data span; `Infinity` = arbitrary. `1` stops at the data. Reset (`0`/double-click) still returns to the data. |
| `onValueDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every value-axis zoom/pan (`null` = full range). |
| `annotations` | `ChartAnnotation[]` | n/a | Data-anchored overlays; an `hline` is the natural reference level on a waterfall. |
| `onAnnotationsChange` | `(annotations: ChartAnnotation[]) => void` | n/a | With `controls`, enables annotation editing. |
| `controls` | `boolean` | `false` | On-chart toolbar (zoom + annotation tools). |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `renderTooltip` | `(datum: BridgeTooltipDatum) => ReactNode` | default formatter | Receives label, value, kind, cumulative. |

## Button

`import { Button } from "@tarassov-ch/swiss-function/button"`

A single `<button>`. Extends `ButtonHTMLAttributes<HTMLButtonElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `"primary" \| "secondary" \| "ghost" \| "danger"` | `"primary"` | Colour role. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Height + font. Inherits from an enclosing `<ButtonGroup size>`; explicit `size` wins. |
| `tight` | `boolean` | `false` | Compact horizontal padding (`3/16u`) + `0.25u` icon/text gap. Height still comes from `size`, so tight buttons line up with peers. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `2` | Resting depth: the shared edge bands (`--sf-edge`) plus the `--sf-elevation-N` cast. Pressed drops one step and 1px (travel, never a dent). `ghost` is always flat. A solid key ignores it: its depth is the wall. |
| `surface` | `"flat" \| "dish" \| "dome" \| "concave"` | `"flat"` (`"dome"` for a solid key) | The face of the key (`lib/surface`), the same set as `Knob`: no ramp (the default: a ramp on a wide key reads as a gradient), the scoop of a keycap, a rounded cap, or a floor scooped into the cap. `ghost` is always flat. |
| `curve` | `number` | `1` (`1.5` for a solid key) | Amplitude of the face ramp as a multiple of `--sf-curve` (2 doubles it, 0 flattens). Sets `--sf-curve-scale` on the root. |
| `build` | `"sheet" \| "solid"` | `"sheet"` | `sheet` is the thin key face (edge bands, a cast, 1px of travel). `solid` is the machined key of a front panel, built like `Knob`: a filleted cap over a swept side wall, one-pixel copies of the cap stacked along the light vector down to the base (3 / 4 / 6px by size, the base row darkest), no cast (the wall is the depth), the label engraved, and a press that travels one pixel short of the height onto the wall; `aria-pressed="true"` latches it down. A round solid key wears its wall as a bevel ring around the cap. `ghost` is always a sheet; keep sheets inside a `ButtonGroup`. A latched sheet key (`aria-pressed="true"`) sits sunk in place, the groove and no travel; a latched ghost key also takes its hover face. |
| `finish` | `"brushed" \| "plain"` | `"brushed"` | The cap finish of a solid key: fine brushed lines at 3% ink, or plain. |
| `round` | `boolean` | `false` | A circular key of the size's height with no inline padding, for an icon or a one-letter label (the power button). Either build; The label is centred on its own ink, measured at mount by rasterising it (an `Icon` from its markup, text in the element's font) and anchoring between the ink's bounding-box centre and its centre of mass. Prefer an `Icon` (`Power`, `Play`, ...) over a text symbol: a symbol's fallback font can differ between the page and the measuring canvas. A solid round key wears its wall as a bevel ring around the cap, so the mount grows by the key's height on every side, and its press sinks the cap one pixel into the ring (the groove recipe) rather than sliding it. |

```tsx
<Button variant="secondary" size="sm" tight>
  <span aria-hidden="true">↻</span>
  Refresh
</Button><Button build="solid" aria-pressed={source === "Phono"} onClick={() => setSource("Phono")}>
  Phono
</Button>
<Button build="solid" round size="lg" aria-label="Power">
  ⏻
</Button>
```

## ButtonGroup

`import { ButtonGroup } from "@tarassov-ch/swiss-function/button-group"`

Container (`role="group"`) that cascades a size to child Buttons. Extends `HTMLAttributes<HTMLDivElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `"sm" \| "md" \| "lg"` | n/a | Cascades to child Buttons; an explicit Button `size` wins. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `2` | Resting cast depth underneath the joined buttons (`--sf-elevation-N`); `0` sits flat with no shadow. |

## Calendar

`import { Calendar } from "@tarassov-ch/swiss-function/calendar"`

A scheduling calendar with **Month**, **Week**, and **Year** views, a
prev / next / today toolbar, and a view switcher. Distinct from `DatePicker`
(which picks a value into a field): this is a surface for reading a schedule and
clicking into it. Weeks start on Monday (ISO 8601). Events carry an optional
time; `allDay` events are day-granular. The week view lays overlapping timed
events out in side-by-side columns and pins all-day / multi-day events in a strip
above the 24-hour grid; multi-day events span as bars (month view and the strip)
with continuation markers at week boundaries. Display + click only (v1): no drag
or in-place authoring; wire `onEventClick` / `onDateClick`. Focused date and view
are each controlled or uncontrolled. It adapts to its own width: the week view
shows seven days, three or one, and the toolbar wraps (see Narrow containers).
Renders a `<div role="group">`; extends
`HTMLAttributes<HTMLDivElement>` (minus `onChange` / `defaultValue`). The parent
must give it a height (the week view scrolls its hour grid inside it).

`CalendarEvent = { id: string; start: Date; end?: Date; allDay?: boolean; title: string; tone?: "neutral" | "primary" | "success" | "warning" | "danger"; color?: string; data?: unknown }`.
For a timed event `end` is the exclusive end (default `start` + 30 min); for an
`allDay` event `end` is the **inclusive** last day. `tone` colours the event by
status; `color` is the escape hatch for a consumer-owned category palette (a CSS
colour, wins over `tone`). All dates are local-time.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `events` | `CalendarEvent[]` | n/a | The scheduled items. |
| `value` | `Date` | uncontrolled | Focused date: which month / week / year is shown. In the week view's three-day and one-day forms it is the first day shown. |
| `defaultValue` | `Date` | today | Uncontrolled focused date. |
| `onNavigate` | `(date: Date) => void` | n/a | Fires when prev / next / today or a drill-down moves the focus. In the week view prev / next move it by the number of days shown (7, 3 or 1). |
| `view` | `"month" \| "week" \| "year"` | uncontrolled | Active view. |
| `defaultView` | `"month" \| "week" \| "year"` | `"month"` | Uncontrolled view. |
| `onViewChange` | `(view) => void` | n/a | Fires when the view switches. |
| `onEventClick` | `(event, e: MouseEvent) => void` | n/a | Click on an event bar / block. |
| `onDateClick` | `(date: Date) => void` | n/a | Click on an empty day cell (month/year) or hour slot (week); the create-here hook. |
| `renderEvent` | `(event, ctx: { view }) => ReactNode` | title (+ time in week) | Custom event body. |
| `showWeekNumbers` | `boolean` | `false` | ISO week-number column (month/week). |
| `weekDays` | `"auto" \| 7 \| 3 \| 1` | `"auto"` | Day columns in the week view. `"auto"` shows as many as fit the calendar's own width (see Narrow containers); a number fixes the count at any width. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 24)` | Component height; the week view scrolls inside it. |
| `now` | `Date` | `new Date()` | Overrides the reference "now": its day is highlighted as today and it places the week view's now-line. Pass a fixed value to make the today marker deterministic (snapshot / visual tests). |

```tsx
<Calendar
  events={[
    { id: "1", title: "Standup", start: new Date(2026, 2, 11, 9, 0), end: new Date(2026, 2, 11, 9, 15) },
    { id: "2", title: "Conference", allDay: true, start: new Date(2026, 2, 10), end: new Date(2026, 2, 12) },
    { id: "3", title: "Ship v3", allDay: true, start: new Date(2026, 2, 13), tone: "danger" },
  ]}
  defaultView="month"
  onEventClick={(event) => openEditor(event)}
  onDateClick={(date) => createEventAt(date)}
  height={640}
/>
```

### Narrow containers

The calendar reads its **own width** (a `ResizeObserver` on its root, measured
in `--sf-unit`), never the viewport, so it takes the same forms in a side
panel as on a phone, and at either density.

- **Week view.** With `weekDays="auto"` it shows the ISO week (Monday to
  Sunday) while each day column gets 5 units, three days while each gets 4,
  and one day under that. Beside the 2.5-unit time gutter that is 37.5 units
  for seven days (750px at the compact density, 900px at the touch one) and
  14.5 units for three (290px / 348px): a phone 360px wide or more shows
  three days, a 320px one shows one. Three days and one day start at the
  focused date; prev / next step by the days shown, so consecutive windows
  meet; the title names the range on screen (`11-13 Mar 2026`,
  `11 Mar 2026`) and the prev / next keys are named for the step
  (`Next 3 days`, `Next day`). The all-day strip is cut to the window with
  its continuation markers, and overlap columns and the now-line work per
  day as in the full week. The root carries `data-week-days="7" | "3" | "1"`
  in the week view. A server render shows seven days; in the browser the
  count is measured before the first paint.
- **Day headings.** The weekday name and the day number sit side by side
  where the column holds both and stack (name over number) where it does not;
  under about 2.75em the name becomes its initial. This matters with a fixed
  `weekDays={7}` in a narrow container, which works down to a one-unit column.
- **Event blocks** show what they have room for, each part whole or not at
  all: the end time goes first, then the start time, then the title, which
  leaves a block that is its coloured outline alone. A one-line block (an event
  under about 90 minutes) gives the line to the title when the two do not fit,
  since the block's place in the grid already gives the hour.
- **Toolbar.** The view switcher moves to a second line (and the title to its
  own) when the parts do not fit on one; nothing is clipped down to 200px,
  the width of the switcher itself at the touch density.
- **Month view.** Weekday headings fall back to initials. An event bar shows
  its title when it has room for about four characters and no label under
  that (a one-day bar in a phone's grid); the bar stays a button with the
  event's title as its name. `+4 more` shortens to `+4` and keeps one line. A
  week with more events than its share of the height grows and the grid
  scrolls.

Event bars and the `+N` key grow their touch hit area to 24px
(`--sf-hit-tight`) under a coarse pointer.

Note: `Calendar` is also the name of an `Icon` glyph. In the package barrel the
component wins the bare name; import the glyph as `Calendar` from
`@tarassov-ch/swiss-function/icon` (or via the `Icon` set) when you need it.

## CandlestickChart

`import { CandlestickChart } from "@tarassov-ch/swiss-function/candlestick-chart"`

OHLC financial candlestick chart. Candles are spaced evenly (index-based, no
time gaps); up candles (`close >= open`) are success-coloured, down candles
danger-coloured. Mixes in `ChartSelectionProps` (`selectable` click-to-freeze
selection + a pinned popover — see Scatterplot; the selection carries the
candle and its index). Extends `HTMLAttributes<HTMLDivElement>`.
`Candle = { x: number | Date; open; high; low; close }`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `candles` | `Candle[]` | n/a | OHLC bars, chronological. |
| `yDomain` | `[number, number]` | auto-fit | Price range; auto-fit is padded and **not** zero-anchored. While zoomed, auto-fit follows the visible candles. |
| `yLabel` / `xLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | px or CSS value. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis/gridline posture (same as the other charts). |
| `zoomable` | `boolean` | `false` | Interactive viewport in **bar-index space** (weekends stay collapsed): wheel zooms at the cursor (plain wheel after a click; ctrl/⌘+wheel and pinch always), drag pans, double-click resets; ←/→ `+` `-` `0` on the focused chart; `aria-live` range announcements; Reset button while zoomed. Far out, candles aggregate into true OHLC groups. Dated candles get calendar-boundary ticks with promoted (bolder) month/year labels. |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go **past** the data (into empty index space to the sides), as a multiple of the data span; `Infinity` = arbitrary. `1` stops at the data. Reset still returns to the data. |
| `visibleRange` | `[number, number]` | uncontrolled | Controlled window as fractional candle indices; pair with `onVisibleRangeChange`. |
| `onVisibleRangeChange` | `(range: [number, number] \| null) => void` | n/a | Fires on every viewport change (`null` = reset). Lazy-history hook: prepend older candles when the window nears index 0. |
| `annotations` | `ChartAnnotation[]` | n/a | Data-anchored overlay (see Scatterplot); `x` anchors are timestamps, mapped onto the gap-free bar axis. |
| `onAnnotationsChange` | `(annotations: ChartAnnotation[]) => void` | n/a | With `controls`, enables annotation editing (same interactions as Scatterplot). Drawn `x` anchors are interpolated timestamps (`Date`s when the candles carry Dates). |
| `controls` | `boolean` | `false` | On-chart toolbar: zoom-to-region mode (drag a band, bar-index space), step zoom out, Reset + annotation tools. Absorbs the corner Reset button. |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `onPointActivate` | `(candle: Candle, index: number) => void` | n/a | Click/Enter on a candle, a drill-down hook. |
| `renderTooltip` | `(c: Candle) => ReactNode` | mono O/H/L/C | Hover tooltip body. |

## Chat

`import { Chat } from "@tarassov-ch/swiss-function/chat"`

A conversation window structured as a terminal agent's (after the pi coding agent): one monospace column on the unit grid, full-width entries one line apart, and under them a dock that does not scroll, holding the editor between two rules and the status lines. Auto-focuses the input when `disabled` flips to false. Extends `HTMLAttributes<HTMLDivElement>`.

```
 agent v1.7.0                                   header (scrolls away)
 esc interrupt · ctrl+o expand

 Fix the off-by-one in the date test            user: a band, edge to edge

 I'll run the tests first.                      assistant: on the page

 $ npm test                                     tool: a neutral band
 ... (6 earlier lines, ctrl+o to expand)
  Tests  1 failed | 41 passed (42)
 Took 2.9s
                                                aboveEditor
── ⠹ Working (esc to interrupt) ─────────────   rule, with the working indicator
> /mo                                           editor (or a prompt in its place)
─────────────────────────────────────────────   rule
→ model    # Pick the model                     completion list (while a trigger is typed)
                                                belowEditor
~/src/app (main)                                footer
↑14k ↓206 $0.076                model • high
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `messages` | `ChatMessage[]` | n/a | `{ id, role: "user" \| "assistant", content?, parts?, isStreaming? }`. |
| `onSubmit` | `(text: string) => void` | n/a | Enter submits (Shift+Enter = newline); input clears. |
| `renderPart` | `(part, ctx) => ReactNode` | n/a | Render a custom (non-built-in) part by `type`. Return null to skip. |
| `onAction` | `(action: ChatAction) => void` | n/a | Fired when a user interacts with a choices / tree / custom block. |
| `onError` | `(error: ChatErrorContext) => void` | n/a | Fired **once** when an error part appears in the transcript (a notification hook: log / toast / auto-retry). `ChatErrorContext` is `{ messageId, partId?, message, requestId? }`. A `retryable` error's Retry reports separately through `onAction` (`type: "error", value: "retry"`). |
| `variant` | `"terminal" \| "log"` | `"terminal"` | How the transcript is set. `"terminal"`: entries one blank line apart and exchanges two (each user turn after the first starts two units down), the user's turn and every tool call a band. `"log"`: a dense log for a panel; see **The log view** below. |
| `fonts` | `{ text?, user?, code? }` | monospace throughout | The chat's faces, as CSS `font-family` values: `text` for the replies and the chrome (status lines, lists, prompts), `user` for the user's text and the editor (the text face when unset), `code` for code, inline code and tool calls (monospace when unset). Each unset face reads its variable, `--sf-chat-font`, `--sf-chat-font-user` and `--sf-chat-font-code`, so an app sets them once on an ancestor and the prop wins for one chat. Any face is sized to the system's x-height (`--sf-font-mono-adjust`), and a line mixing the text face with code stays one unit tall. The tree guides (`├─ │`) stay monospace whatever is chosen: they only line up in a fixed-width face. |
| `frame` | `boolean` | `true`, `false` for the log | The chat's border. The log view is meant to fill a panel edge to edge, so it has none unless asked. |
| `header` | `ReactNode` | n/a | A start banner at the top of the transcript: a title, the keys, what is loaded. It scrolls away with the transcript, as a terminal's first lines do. |
| `footer` | `ChatStatusLine[]` | n/a | Status lines under the editor, each `{ left?, right? }`: the left side gives way with an ellipsis, the right side stays whole (a path and a session on the left, the model on the right). Set in the muted tone, since it is metadata. Put a figure that must not be cut on the right. |
| `aboveEditor` / `belowEditor` | `ReactNode` | n/a | The host's own content docked above and under the editor (a queue of waiting messages, a plan, a progress line). Neither scrolls with the transcript. |
| `working` | `boolean \| string` | `false` | The working indicator, set into the editor's top rule: a spinner and a message (`true` prints "Working", a string prints itself). The rule is one line whether or not a run is on, so starting and ending one moves nothing. |
| `onInterrupt` | `() => void` | n/a | Called on Escape while `working`, with the focus anywhere in the chat. The message then carries `(esc to interrupt)`. The press is consumed, so a host's own Escape (a `ChatDrawer` leaving full screen) does not fire with it. |
| `completions` | `(request: ChatCompletionRequest) => ChatCompletion[] \| Promise<ChatCompletion[]>` | n/a | Entries for the completion list under the editor, asked for while a trigger is typed. See **Completion** below. Without it no list opens. |
| `prompt` | `ChatPrompt \| null` | n/a | A question in the editor's place: a list to pick from, yes or no, a line of text, or the host's own content. See **Prompts** below; `useChatPrompt` asks from code and awaits the answer. |
| `placeholder` | `string` | `"Ask anything…"` | Input placeholder text. The field starts with a prompt sign (`>`, hidden from assistive technology) that marks the line as editable: ink at rest, the accent while the field has focus. The field has no box and no focus ring; the caret and the sign show focus. |
| `enterSends` | `"auto" \| boolean` | `"auto"` | Whether Enter sends. `"auto"`: with a mouse and a keyboard it does (Shift+Enter breaks the line; the soft keyboard's Return reads "send"), and where the primary pointer is a finger Return breaks the line and the send key sends, as in a messaging app, since a soft keyboard has no Shift+Enter. Ctrl+Enter (Cmd+Enter) sends either way, for a hardware keyboard on a tablet. |
| `sendKey` | `"auto" \| boolean` | `"auto"` | Whether the send key shows. `"auto"`: only where the primary pointer is a finger (`pointer: coarse`), since a keyboard submits with Enter; the field keeps room for the key there. `true` on any device, `false` never. |
| `sendLabel` | `string` | `"Send"` | The send key's accessible name. The key is a one-unit square on the field's last line (an up arrow). |
| `sendVariant` | `ButtonVariant` | `"ghost"` | Send key variant. A ghost by default (the up arrow alone); `"secondary"` frames the key, `"primary"` fills it with the accent. |
| `borderColor` | `string` | `var(--sf-color-border)` | Colour of the editor's two rules. Neutral by default; a host can use it as a status signal, as a terminal agent colours its editor by mode. |
| `minimap` | `boolean \| { side?: "left" \| "right"; width?: number }` | `false` | Replace the transcript's scrollbar with a [`Minimap`](#minimap) rail: every user message becomes a clickable label down the side (the questions are what you navigate a conversation by) over a span of its own height **in the accent**, every assistant reply a neutral dithered block the height of the reply, each band taking half the space to the next one and never shrinking below half a unit (so a three-turn conversation reads as a few bricks at the top of the rail, and the rail fills as the conversation does), and the viewport band shows the part of the conversation on screen. Clicking a label jumps that question to the top; the view stops following the bottom, as any scroll does, and the jump-to-latest label brings it back. The rail owns the scroll element, so the transcript's `role="log"`, its label and its follow-the-bottom behaviour move onto it. The object form tunes the rail: `side` (right by default) and `width` in `--sf-unit` multiples. Without a `width` the rail reads **`--sf-chat-minimap-width`**, which defaults to 5u, wider than the `--sf-minimap-width` token (4u), because these labels are sentences rather than field names; set that variable on any ancestor to retune every rail in an app, and pass `width` to override it on one chat. The rail is **loaded on demand**, so a chat that never asks for one carries none of it (the transcript stands in, scrollbar hidden, until the chunk lands). Worth it on a long or wide conversation; a short exchange has nothing to navigate. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 20)` | Container height. |
| `disabled` | `boolean` | n/a | Blocks submit (e.g. while streaming). The field stays editable. |
| `reveal` | `false \| { mode?: "dramatic" \| "stream"; charIntervalMs?: number; tailLength?: number }` | n/a | How streaming assistant text is revealed. Omit for the default terminal reveal (dramatic, per-character). An object is forwarded to `StreamingTerminalText`: for a **live token stream**, pass `{ mode: "stream" }` so the text tracks the arriving tokens (only the shade tail shimmers) instead of lagging behind a fast source and then bursting at the end. `false` skips the reveal: streaming text renders as plain `Markdown`, landing exactly as tokens arrive (no shimmer). |
| `groupTools` | `false \| "name" \| "any"` | `"name"` | Folds runs of tool calls. Three or more consecutive calls (to the same tool for `"name"`, to any tool for `"any"`) fold into one block: a line naming the tools with a count (`notes_delete ×28`), the run's status at its end (the spinner while a call runs, the failure mark and `n failed` when any call failed), and the latest call under it. A press on the count (`+27 earlier`) or Ctrl+O lists every call. `false` keeps every call on its own. |
| `compactTools` | `boolean` | `false` | Collapses every tool call and every consecutive run of 2+ tool calls down to one clickable line (disclosure cue, tool names/counts, and status) until expanded by click or Ctrl+O. Forwarded by `ChatDrawer`. |
| `table` | `"terminal" \| "data-table"` | `"terminal"` | How `{ type: "table" }` parts render: `"terminal"` draws the lightweight box-ruled `ChatTable` on the unit grid; `"data-table"` lazily loads `DataTable` with sorting, column resize, and cell selection. Forwarded by `ChatDrawer`. |
| `queue` / `queueable` / `onQueueChange` / `onQueueRemove` | `ChatQueuedMessage[]` / `boolean` | `[]` / `false` | Follow-up prompt queue docked directly above the editor's top rule (one line per item with a remove `×` button). Pass `queueable` for built-in queuing while `working` is active (submitting queues instead of blocking, and the next item auto-dispatches to `onSubmit` once `working` ends), or pass `queue` + `onQueueRemove` / `onQueueChange` for controlled host-managed queuing. Forwarded by `ChatDrawer`. |

**Entries.** Every entry runs the full width of the column and starts at its
start edge, whoever speaks; there are no bubbles, no right-aligned voice and no
role labels. The user's turn is a band in a tint of the accent, half a unit of
padding above and below (a one-line turn is two units). The assistant's text
sits on the page, rendered by [`Markdown`](#markdown) in its `"terminal"`
reading: one size, structure told by weight and by the source's own marks.
Blocks that carry state (a tool call, a custom block) are neutral bands. A band
bleeds over the transcript's inline padding, so its colour runs edge to edge
while its text keeps the column. One blank line (one unit) separates entries
and the parts of a reply.

These custom properties retune the voices; each is read with its default as the
fallback, so set them on any ancestor: `--sf-chat-font`, `--sf-chat-font-user`
and `--sf-chat-font-code` (the faces, see `fonts`), `--sf-chat-user-fg` (the
user's text in the log view, the accent), `--sf-chat-user-bg` (the user's band,
10% of the accent over the page), `--sf-chat-block-bg` (tool and custom bands,
`--sf-color-bg-subtle`), `--sf-chat-tool-fg` (a tool call's line and output,
full-strength `--sf-color-fg` by default).

A tool call's line (its name and arguments) is cut to one line with an ellipsis
while the call is folded, in both views, so a long argument list (a JSON
payload) does not fill the transcript. When the cut hides something, the line is
a button that shows it whole; Ctrl+O unfolds it with the output.

**The log view.** `variant="log"` has no bands and few blank lines. Each user
turn after the first starts a blank line down, so the exchanges read apart; a
reply follows its question on the next line. A blank line also sets the reply's
text apart from its tool calls, before the first call and after the last; calls
in a row stay one line apart. The user's line starts with the editor's `>` sign
and is set in the accent, so the two voices read apart with no band (the sign
is hidden from assistive technology, left out of a copy and of the minimap's
labels; `--sf-chat-user-fg` sets the colour), its wrapped lines under the text;
a reply is indented two cells, under the text of the question. A tool call is
one line: the call, then its status at the line's end (the
spinner while running, the check when done, the fail mark in the danger colour
on a failure, then the `note`). Its output folds to one line under an elbow,
`└ last line +11 lines` (the first line for `truncate: "head"`), and a press on
`+11 lines` or Ctrl+O opens it in place; a failure prints `└ Error: …` in the
danger colour. A `ChatBlock` band loses its surface and padding and keeps its
`[title]`. Code in a reply shows as code: highlighted, one cell in, without the
fence lines, and with a blank line after it even where it ends the text, so the
next block does not run into it; a reply that ends in code is still one blank
line above the next question, not two (the view sets
`--sf-prose-code-fence: none`, `--sf-prose-code-indent: 1ch` and
`--sf-prose-code-after: var(--sf-unit)`). Paragraphs inside a
reply keep their blank line, which is the reply's own structure. The chat has no frame by default (`frame` brings it back), and
its inline padding stays half a unit, so text keeps clear of the edge of
whatever holds it. The editor, the rules, the footer, completion and prompts
are the same in both views.

```
> Why did the nightly build fail?
  Checking the last run.
  $ ci logs nightly --last                  ✓ Took 1.2s
    └ zone.test.ts › reads the zone    +6 lines · ctrl+o
  read test/date.test.ts:1-40                        ✓
  Three tests read the machine's time zone.
> Pin the zone in the fixture.
  edit test/setup.ts                                 ⠹
── ⠹ Working ──────────────────────────────────────────
> █
```

**Keys.** Enter submits and Shift+Enter breaks the line. In an empty field Up
and Down walk the user's earlier messages, as a shell's history does; a draft,
or a recalled message that has been edited, keeps the arrows for its caret.
Ctrl+O opens every tool block's output and every folded run of calls, and shuts them all on the next press.
Escape interrupts a run (`onInterrupt`). The component binds these on its own
root; it listens to nothing outside itself. An open completion list or prompt
takes Escape first: one press closes it, the next interrupts.

**Completion.** While the caret is in a trigger the chat asks `completions`
for entries and lists them under the editor's closing rule, as a terminal
prints them: one entry per line in three columns (the cursor mark `→`, the
label, the `# description`), the whole line in the accent where the cursor is,
five lines at a time with the position (`(6/7)`) when there are more. A chat
narrower than 40 characters drops the descriptions. The triggers:

- `/` as the first character of the input: a command (a command is the whole
  message, so `/` elsewhere is text).
- `@` or `#` at the start of any word: a file, a person, a tag.

`ChatCompletionRequest` is `{ trigger: "/" | "@" | "#", query }`, where `query`
is what has been typed after the trigger up to the caret. Return the entries
now or as a promise (a file search); a late answer to an earlier query is
dropped, and an empty list shows nothing. `ChatCompletion` is the Outliner's
entry shape with one field more:

| Field | Type | Notes |
| --- | --- | --- |
| `label` | `string` | Shown in the list. |
| `description` | `string` | Shown beside the label as `# description`. |
| `insert` | `string` | Written after the trigger in place of the query (and of the rest of the word the caret is in); `label` when omitted. A space follows. |
| `partial` | `boolean` | One step of a longer value (a directory on the way to a file): no space follows, and the list asks again for what comes after it. |
| `onSelect` | `() => void` | An entry that acts instead of writing (`/clear`, `/model`): the trigger and the query are taken out of the input (`insert`, when given, goes in their place) and this is called. It can open a prompt. |

The arrows move the cursor (and wrap), Enter or Tab takes the entry, Escape
closes the list for that trigger (it opens again at the next one). The focus
stays in the field throughout: the list is a `listbox` read through the
field's `aria-activedescendant`. A press or a tap on an entry takes it. Taking
an entry does not send; the next Enter does. While the list is open the arrows
are its own, so they do not walk the history.

**Prompts.** `prompt` puts a question in the editor's place, between its two
rules, as a terminal agent replaces its editor with a dialog. The draft in the
editor is kept, and the editor (with the focus) comes back when the prompt is
gone. The working indicator stays in the top rule. `ChatPrompt` is a union;
every kind takes `id?` (a new id starts the prompt afresh), `title?` (bold, on
the first line), `message?` (lines under it) and `onCancel?`:

| `type` | Fields | Answer |
| --- | --- | --- |
| `"select"` | `options: ChatChoice[]`, `rows?` (10) | `onAnswer(id)`. One option per line in the completion list's columns, `→` and the accent on the cursor; the focus is the cursor. The arrows wrap, Page Up and Down and Home and End jump. A longer list scrolls with the cursor and shows its position. |
| `"confirm"` | `yesLabel?` ("Yes"), `noLabel?` ("No"), `defaultAnswer?` (`false`) | `onAnswer(yes)`. The cursor starts on No, so an Enter meant for the field, pressed as the prompt appears, does not confirm. Escape answers no when there is no `onCancel`. |
| `"input"` | `placeholder?`, `defaultValue?` | `onAnswer(text)` on Enter: one line, set like the editor with its `>` sign. |
| `"custom"` | `content: ReactNode` | The host's own content in the editor's place (a picker, a short form); it answers through its own callbacks. |

Escape calls `onCancel` and is consumed, so it does not also interrupt the run.
A prompt with `onCancel` also shows a `[Cancel]` key (a finger has no Escape);
a confirm does not, its No is the cancel. Under the controls a line of key
hints (`↑↓ choose · enter accept · esc cancel`) shows for a keyboard and is
hidden on touch. Every part is a whole number of lines: the title, a blank
line, the controls, a blank line, the keys.

The panel is loaded on demand, as the minimap rail is, so a chat that never
asks carries none of it; `useChatPrompt` fetches it when it mounts, so the first
question shows at once. The dock takes the height it needs, and once the
transcript is down to three lines the dock scrolls instead (a long list in a
short chat stays reachable, the focused option scrolled into view).

**`useChatPrompt()`** asks from code, as an agent's tool does, and resolves
with the answer:

```tsx
const ui = useChatPrompt();
<Chat prompt={ui.prompt} … />

const id = await ui.select("Pick the model", models);          // string | undefined
const yes = await ui.confirm("Delete the branch?", { message }); // boolean
const name = await ui.input("Name this session", { defaultValue }); // string | undefined
const picked = await ui.custom<Model>((close) => <Picker … onChange={close} />);
ui.cancel(); // withdraw the open question
```

Cancelling resolves `undefined` (a confirm: `false`). A new question withdraws
the open one (it resolves as cancelled), and so does unmounting.

**On a phone.** The chat behaves as a messaging app does with an on-screen
keyboard:

- **It raises no keyboard on its own.** With a finger the editor takes the focus only when tapped: not on mount, not when `disabled` clears at the end of a run, not on the jump-to-latest label, and after a prompt only if the prompt was typed into. With a mouse it still takes the focus at those moments.
- **A tap anywhere on the editor block** (its rules, the space beside the sign) puts the caret in the field, which is one line tall.
- **Return breaks the line, the send key sends** (`enterSends`), and sending keeps the focus in the field, so the keyboard stays up for the next turn.
- **`[stop]`** stands in the working rule where a keyboard has Escape (with `onInterrupt`).
- **The status lines step aside** while the keyboard is up for the chat's field (the root carries `data-keyboard`), so the transcript keeps the room; they come back with the keyboard down.
- **A scroll that reaches the transcript's top or end stops there** (`overscroll-behavior: contain`), so it does not bounce the page or pull it to refresh.

A phone lays its keyboard over the page instead of shrinking it (iOS, and Chrome on Android unless the page opts into `interactive-widget=resizes-content`), and pans the page to show a focused field. A `ChatDrawer` fits its panel to the visible part while a keyboard is open. A chat page of the host's own does the same with `useVisibleInsets` from `@tarassov-ch/swiss-function/lib/keyboard`: pad the element that fills the screen by the insets it returns.

```tsx
import { useVisibleInsets } from "@tarassov-ch/swiss-function/lib/keyboard";

function ChatPage() {
  const ref = useRef<HTMLDivElement>(null);
  const { top, bottom } = useVisibleInsets(ref);
  return (
    <div ref={ref} style={{ position: "fixed", inset: 0, paddingTop: top, paddingBottom: bottom }}>
      <Chat height="100%" … />
    </div>
  );
}
```

`useKeyboardOpen()` from the same entry says whether an on-screen keyboard is open; `keyboardOpen` and `hiddenInsets` are the pure forms.

**Following the bottom.** The transcript holds its bottom edge as the bottom
moves, which happens for two reasons: the reply grows as it streams, and the
editor grows under it (`field-sizing: content`, up to 8 lines) and takes height
from the transcript. A `ResizeObserver` over both the message list and the
scroll viewport catches each, so typing a long question never pushes the reply
you are answering out of sight.

Following stops the moment the view moves away from the bottom, whatever moved it
(wheel, trackpad, scrollbar, keyboard) and however small the move, so it never
pulls against you while you read back. A reverse-video label (`↓ latest`) then
appears on the transcript's last line; it takes the accent (`data-behind`) once
something has arrived below the fold, and pressing it returns to the bottom and
resumes following. Scrolling back to the bottom by hand resumes it too, with no
key press. Submitting also resumes it, so your own turn is always followed. The
label sits inside the scroll container, so a wheel over it scrolls the
transcript.

**Keyboard and assistive tech.** The transcript is a focusable `role="log"`
region named "Conversation": the editor holds focus the rest of the time, so
without `tabindex` there would be no way to page back through the history
(WCAG 2.1.1). A message still arriving carries `aria-busy`, so a screen reader
waits for the whole reply rather than announcing each tick of the reveal. The
working indicator is a `role="status"`.

A `display: none` ancestor destroys a scroll offset, so the transcript restores
the position it was left at when it comes back (switching away from a
[ChatDrawer](#chatdrawer) view and back).

### Rich (non-text) responses

An assistant message can carry ordered **`parts`** instead of (or as well as) a single markdown `content` string. When `parts` is present it takes precedence; while streaming, only the trailing `text` part animates.

`ChatPart` is a union:

- `{ type: "text"; text }`: markdown (streams when it's the active block).
- `{ type: "tool"; name; args?; status?: "running" | "done" | "error"; output?; truncate?: "tail" | "head"; lines?; note?; error?; defaultExpanded?; partId? }`: a tool call, as a terminal agent prints one. A neutral band with the call on its first line (`name` bold: `read`, `grep`, `$` for a shell command; then `args`), the text `output` under it, and a closing `note` (`Took 2.9s`). A long output is cut while collapsed: `truncate: "tail"` (default) keeps the last `lines` (5), `"head"` the first (10), and a marker line says how many are left out (`... (37 earlier lines, ctrl+o to expand)`). A press on the marker opens that block; Ctrl+O opens them all. `running` shows the spinner. A finished call takes no colour; `error` takes the library's status mark, a 3px leading rule in the danger colour, with `error` printed as `Error: …`. Drive it by updating the message over time.
- `{ type: "table"; columns: ChatTableColumn[]; rows: Record<string, unknown>[]; caption?; partId? }`: a table of the host's data, drawn as a terminal draws one: monospace, one line per row, a rule around every cell, the heading bold. It is a real `<table>` (it selects, copies and reads as one). `ChatTableColumn` is `{ key, label?, align?, format? }`. A number prints in Swiss format (`1'284'500`) and its column ends when every value in it is a number; `format(value, row)` prints a value yourself, `align` overrides the side. A table wider than the transcript scrolls inside itself (it is then a focusable `role="region"` named by the caption), so no figure is cut. For sorting, selection or thousands of rows render a `DataTable` or a `TableWidget` from `renderPart` instead.
- `{ type: "choices"; prompt?; options: ChatChoice[]; multiple?; partId? }`: a terminal selection list in a band: the question on a line (`? Pick one:`), one option per line. Single-select marks the hovered or focused row with `→` and the accent and submits on a press; multi-select toggles `[x]`/`[ ]` and submits via a `[Confirm]` key. `ChatChoice` is `{ id, label, description?, value? }`, where `description` renders as a `# comment`. Selection → `onAction({ type: "choices", value })` (`value` is the choice id, or `string[]` when `multiple`).
- `{ type: "tree"; roots: ChatTreeNode[]; partId? }`: a decision / orchestration tree rendered as a terminal directory tree (`├─ └─ │` guides) in a band. `ChatTreeNode` is `{ id, label, children?, status? }`, where `status` (`"pending" | "running" | "done" | "error"`, = `ChatStepStatus`) shows a per-node mark: a live `Spinner` while `running`, and otherwise a glyph from the icon set through the `check` / `fail` / `pending` slots, so an `IconProvider` can swap them for another set. A finished step is not coloured (the mark says it); only a failure takes the danger tone. Node click → `onAction({ type: "tree", value: nodeId })`.
- `{ type: "thinking"; status: "running" | "done" | "error"; label?; steps?: ChatTreeNode[]; summary?; defaultExpanded?; partId? }`: an assistant "working on it" line, set a step under the reply (the subtle ink, italic, no band): a spinner and a label ("Thinking…") that **expands into the orchestration fan-out** (`steps`, a status tree) and collapses to `summary` (default `Ran N steps`) when `done`. **Omit `steps` for a bare thinking indicator.** Auto-expanded while running, auto-collapsed when `done`; press the line to toggle. Node click → `onAction({ type: "thinking", value: nodeId })`.
- `{ type: "error"; message; requestId?; retryable?; partId? }`: a backend error (e.g. an overloaded/timeout response) as a terminal prints one: `Error: message` in the danger colour behind a 3px danger rule, the `requestId` under it, and a `[Retry]` key when `retryable`. A `role="alert"`. The app parses its raw payload into a clean `message`/`requestId` (Chat is display-only). `onError` fires once when it appears; Retry → `onAction({ type: "error", value: "retry" })`.
- `{ type: string; partId?; [key]: unknown }`: any custom element of the host's; rendered by `renderPart`. It sits in the transcript's column, so a `Widget`, a chart or a `DataTable` needs no wrapper. Wrap it in **`ChatBlock`** to give it a shell.

**Exports for a host's own parts** (`import { ChatBlock, ChatTable, ChatTool } from "@tarassov-ch/swiss-function/chat"`):

- `ChatBlock` (`{ title?, variant?, children }`): `variant="band"` (default) is the terminal's block, a full-width neutral band with half a unit of padding and the title printed as `[title]`; `"framed"` is a ruled panel with a title bar; `"plain"` brings no surface, padding or letterforms, leaving a block box and the part's own markup (the `title`, if given, is then one plain line). Each carries its value as `data-variant`.
- `ChatTable` (`{ columns, rows, caption? }`): the table of the `table` part, for a part that adds something around it.
- `ChatTool` (`{ name, args?, status?, output?, truncate?, lines?, note?, error?, defaultExpanded?, compact?, children? }`): the block of the `tool` part; `children` is a body of the host's own under the output (a diff, a table). The call line is cut to one line while folded, and is a toggle when the cut hides something; `compact` collapses the whole call (args, output, error, children) to one clickable line until expanded. Inside a `Chat` it follows Ctrl+O.
- `ChatToolGroup` (`{ calls, defaultExpanded?, compact? }`): the folded run of calls that `groupTools` draws, for a host that renders its own parts; each entry of `calls` is a `ChatTool`'s props plus a `key`. `compact` collapses the whole run (including the latest call) to one clickable line until expanded.

`onAction` receives `{ messageId, partId?, type, value }`. `Chat` stays headless: the app decides what an interaction does (e.g. append the picked option as the next user turn and stream a reply).

```tsx
<Chat
  messages={[{
    id: "a1", role: "assistant",
    parts: [
      { type: "tool", name: "$", args: "npm test", output: log, note: "Took 2.9s" },
      { type: "text", text: "All green. The slowest suites:" },
      { type: "table", columns: [{ key: "suite" }, { key: "ms", label: "Time" }], rows },
    ],
  }]}
  onSubmit={handleSubmit}
  working={busy}
  onInterrupt={abort}
  footer={[{ left: "~/src/app (main)", right: "model • high" }]}
/>
```

## ChatDrawer

`import { ChatDrawer } from "@tarassov-ch/swiss-function/chat-drawer"`

A composite: a `Chat` in a **resizable side panel that pushes the main content aside** (built on [SplitPane](#splitpane), a split, not an overlay). You pass the main app as `children`; the chat lives in the panel. While the agent is **thinking**, an animated `NonIdealState` effect blooms from the centre outward (starting from zero) and fills the padding gutter around the chat, then clears when thinking ends. `thinking` and `open` are controlled by the consumer.

The panel **header acts as an icon bar**: it always carries the fullscreen toggle and close button, and you can add your own icon buttons via `actions`. For more than a chat, pass `views`, a list of `{ id, icon, label, content }` (the `ChatDrawerView` shape), and the header renders one icon per view (built on [Tabs](#tabs)) while the body swaps to the active view. Chat is then just one view you supply (`content={<Chat … />}`); `messages`/`onSubmit` are ignored in `views` mode. Inactive views stay mounted, so a chat keeps its state while you're on another view. Give each view's content its own surface (e.g. an elevated `Chat`/`Box`) so it reads against the panel wash.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `children` | `ReactNode` | n/a | The main app content (gets pushed; render your open/close toggle here). |
| `side` | `"left" \| "right" \| "top" \| "bottom"` | `"right"` | Edge the panel sits on. |
| `open` / `defaultOpen` / `onOpenChange` | n/a | n/a | Panel open state. |
| `title` | `ReactNode` | n/a | Caption shown at the left of the panel header. The header also carries a fullscreen toggle (pops the panel to a viewport overlay; Escape exits) and a close button (collapses the panel, and leaves full screen first) on the right. A closed drawer never shows full screen, and its panel is inert as SplitPane's is. |
| `resizable` | `boolean` | `true` | Drag the divider to resize; `false` = fixed panel, no divider. |
| `defaultSize` | `number` | `360` | Panel size in px (remembered across open/close). |
| `minSize` / `maxSize` | `number` | n/a | px clamps. |
| `onSizeChange` | `(px: number) => void` | n/a | Fired when a resize settles; persist it. |
| `expanded` / `defaultExpanded` | `boolean` | uncontrolled / `false` | The header's fullscreen toggle, controlled or with an initial state, so a route can force the drawer to fill the viewport. The maximized panel is a modal-band overlay that seeds the stacking band, so a dropdown, picker or popover opened inside it paints above the panel. |
| `onExpandedChange` | `(expanded: boolean) => void` | n/a | Fires when fullscreen changes: the toggle, or Escape. |
| `centered` | `boolean` | `false` | Center the panel body: the chat (or the active view) becomes a centered column of draggable width instead of filling the panel edge-to-edge. A resize handle sits on each edge of the column; dragging one (or arrow-keying it) mirrors on the other, so the column stays on the panel's centre axis. Matters when the panel is wide, above all in fullscreen. |
| `chatAlign` | `"center" \| "left" \| "right"` | `"center"` | Where the centered column sits: on the centre axis, or flush against the left or right edge with the whole leftover width going to the one remaining margin. Aligned, the column has a single resize handle on its free edge and a drag (or arrow key) moves that edge alone, no mirror; the margin on the aligned side is not rendered. Only with `centered`. |
| `defaultChatWidth` | `number` | `640` | Centered-column width in px (uncontrolled, like `defaultSize`). |
| `minChatWidth` / `maxChatWidth` | `number` | min `240` | px clamps for the centered column; the rendered column is also capped to the panel's content width. |
| `onChatWidthChange` | `(px: number) => void` | n/a | Fired when a centered resize settles or a keyboard step lands; persist it. |
| `margins` | `{ left?: ReactNode; right?: ReactNode }` | n/a | App-owned content for the centered mode's side margins (parked widgets, notes). Each side renders in the gutter beside the column and takes whatever width the column leaves (it can never squeeze the column; overflow is clipped). When the margins get narrower than `marginMinWidth`, their content hides but stays mounted (state survives) and reappears with room. Ignored without `centered`; with `chatAlign` left or right only the margin on the free side renders. A margin is a plain slot: for drag-to-park, make your chat widgets draggable and put your own drop target in the slot (see the CenteredMargins story; the Megachat story packs a wide margin as a masonry). |
| `marginMinWidth` | `number` | `160` | Hide the margin content when a margin is narrower than this (px). |
| `marginGap` | `number \| string` | `1` | The gutter between margin content and the chat column: `number` → `--sf-unit` multiples, `string` → raw CSS. A margin's outer side is always flush with the panel edge. Only with `centered`. |
| `padding` | `number \| string` | `1`, `0` for the log | Gutter around the chat (the visible effect frame). `number` → `--sf-unit` multiples. |
| `variant` | `"terminal" \| "log"` | `"terminal"` | The built-in chat's view (see Chat → The log view). `"log"` also fills the panel: no gutter (`padding` 0 by default), no frame and no cast on the chat, and a rule under the header, which takes two units and the chat's inline padding so its title lines up with the transcript. The thinking effect then has no gutter to show in; the chat's working indicator says it. |
| `frame` | `boolean` | per `variant` | The built-in chat's border (see Chat's `frame`). |
| `thinking` | `boolean` | `false` | While true, the effect blooms behind the chat. |
| `onThinkingStart` / `onThinkingEnd` | `() => void` | n/a | Fired on the `thinking` false↔true transitions. |
| `effect` | `EffectName` | `"ripple"` | Background effect (any `NonIdealState` effect). |
| `color` | `string` | `var(--sf-color-primary)` | Effect colour (any CSS colour). |
| `speed` | `number` | `1` | Effect animation speed multiplier. |
| `cellSize` | `number` | `7` | Grain of the effect: shade-block size in px (square). Smaller = finer dither. |
| `wash` | `string \| false` | n/a | The always-on panel tint behind the chat. A CSS colour overrides it; `false` disables it. Default: a faint 7% wash of `color`. |
| `working` | `boolean \| string` | `thinking` | The built-in chat's working indicator (a spinner and a message in the editor's top rule). Follows `thinking` unless set. |
| `messages` / `onSubmit` / `onAction` / `onError` / `renderPart` / `header` / `footer` / `aboveEditor` / `belowEditor` / `onInterrupt` / `completions` / `prompt` / `fonts` / `placeholder` / `enterSends` / `sendKey` / `sendLabel` / `sendVariant` / `borderColor` / `minimap` / `reveal` | n/a | n/a | Passed through to the built-in `Chat`. With `onInterrupt`, Escape in the chat interrupts the run and does not leave full screen on the same press. `minimap` gives the panel's transcript the rail instead of its scrollbar (a panel is where a long conversation is usually read). `messages`/`onSubmit` are required **only** in default mode (no `views`). `reveal` tunes the streaming-text reveal (`{ mode: "stream" }` for a live token stream, `false` for plain Markdown). In `views` mode you render your own `Chat`, so pass `reveal` there directly. |
| `disabled` | `boolean` | `thinking` | Disables the input; defaults to locking while thinking. |
| `menu` | `ReactNode` | n/a | A bar between the title (and view tabs) and the actions, taking the room in between: a transparent `MenuBar` with a `Search`, a toolbar. The slot clips: give a `MenuBar` here `collapse="items"` so it folds into its overflow key in a narrow panel (the slot keeps room for that key; the title gives way first). |
| `actions` | `ReactNode` | n/a | Extra icon buttons in the header, before the fullscreen/close pair. Works in both modes. |
| `views` | `ChatDrawerView[]` | n/a | Multi-view mode: one header icon per view; the body shows the active one. `ChatDrawerView` = `{ id: string; icon: ReactNode; label: string; content: ReactNode }`. |
| `activeView` / `defaultActiveView` / `onActiveViewChange` | n/a | first view | Active view id (controlled / uncontrolled / change callback). |

The container must have a height (e.g. `100dvh`) so the split fills it.

**On a phone** the panel lies over the app (`overlayAt`), and full screen fills the window. While an on-screen keyboard is open the panel pads its content by what the keyboard covers at its bottom and what the browser panned out at its top, so the header stays in view and the editor sits on the keyboard (the panel carries `data-keyboard`); in full screen the home indicator's padding goes while the keyboard covers it. The bloom is a `clip-path` circle growing from the centre; under `prefers-reduced-motion` it appears without the grow transition.

```tsx
const [open, setOpen] = useState(true);
const [busy, setBusy] = useState(false);
<div style={{ height: "100vh" }}>
  <ChatDrawer
    open={open} onOpenChange={setOpen}
    thinking={busy}
    messages={messages}
    onSubmit={async (text) => {
      setBusy(true);
      push(await llm(text));
      setBusy(false);
    }}
  >
    <YourApp />            {/* gets pushed aside; put a toggle button in here */}
  </ChatDrawer>
</div>
```

## Chart formatting

A chart prints text in four different jobs, and they want different things, so
the shared `ChartFormatProps` mixin (issue #97) has one function per job. It is
accepted by **every** chart, with the per-chart exceptions noted below, so
"print this in my units" is a property of the chart family, not of a lucky few.

| Prop | Type | Default | What it formats |
| --- | --- | --- | --- |
| `valueFormat` | `(value: number) => string` | the chart's own (Swiss `formatNumber`, or its compact `1.5M` labels) | Every number printed **as data**: tooltip and pinned-popover figures, printed value labels, the accessible name of a mark. This is where units and currency go. |
| `tickFormat` | `(value: number, axis: "x" \| "y") => string` | `valueFormat` when given, else the chart's own labels | The **axis tick labels**. It is told which axis it is printing, so one function can retitle both on a chart with two continuous axes. On a time axis it receives the timestamp in ms, and leaving it unset keeps the calendar ladder. |
| `categoryFormat` | `(label: string, index: number) => string` | the label as supplied | A **category label**: a label that names a *position* on the chart. A band on the category axis, a node, a cell, a slice, an item row, a column header. |
| `seriesFormat` | `(name: string, index: number) => string` | the name as supplied | A **series name**: a label that names a *dataset* drawn across those positions, which is whatever came in through the chart's `series` prop. Every place the chart prints it: the legend, a tooltip line, a mark's accessible name. |

The split between the last two is the one worth knowing: `categoryFormat` names
a **position**, `seriesFormat` names a **dataset**. On a grouped bar chart the
quarters are categories and "Plan" / "Actual" are series; on a `HorizonChart`
each row *is* a series, so its printed name reads the series formatter and there
is no category formatter at all.

Category and series labels are formatted **before** they are measured, so
thinning, ellipsizing and the reserved label column all see what will actually
be drawn.

Setting `valueFormat` alone retitles every number on the chart, ticks included,
which is usually what you want; add `tickFormat` when the axis has to stay short
while the tooltips carry the units:

```tsx
<BarChart
  categories={quarters}
  series={[{ name: "Plan", values: plan }, { name: "Actual", values: actual }]}
  valueFormat={(v) => `CHF ${formatNumber(v)}`}   // tooltips, printed labels, aria
  tickFormat={(v) => `${v / 1000}k`}              // the axis stays narrow
  categoryFormat={(c) => `${c} 2026`}             // "Q1" -> "Q1 2026"
  seriesFormat={(n) => n.toUpperCase()}           // the legend and the tooltips
/>
```

**Per-chart exceptions**, where a chart's own surface is richer, or where one of
the four jobs does not exist on it:

- `Heatmap` and `Treemap` keep their datum-aware `valueFormat`
  (`(value, datum) => string`) and take the rest of the mixin.
- A chart takes `seriesFormat` exactly when it has a `series` prop: BarChart,
  BoxPlot, DotPlot, Histogram, HorizonChart, Marimekko, PointCloud, Scatterplot
  and Slopegraph. On the rest (a Treemap's nodes, a PieChart's slices, a
  SankeyChart's nodes, a BulletChart's items, a BridgeChart's steps, a Flows
  period) every label names a position, so `categoryFormat` is the one that
  applies.
- `Scatterplot`, `CandlestickChart` and `Histogram` take no `categoryFormat`:
  both of their axes are continuous. `HorizonChart` and `PointCloud` take none
  either, since their labels name series.
- `Slopegraph` takes no `tickFormat`: the numbers are the axis. Its entity names
  are series and its column headers are categories.
- `Timeline` and `Multiples` take only `tickFormat`; the panels and the event
  labels are the consumer's own.
- `Graph` and `Map` are outside the chart family and take none of it.

## Checkbox

`import { Checkbox } from "@tarassov-ch/swiss-function/checkbox"`

Wraps Base UI's Checkbox with token styling. Extends `HTMLAttributes<HTMLButtonElement>` and Base UI Checkbox props (`checked`, `onCheckedChange`, …).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `2` | Resting depth (`--sf-elevation-N`). |

## Chip

`import { Chip } from "@tarassov-ch/swiss-function/chip"`

A compact token: tag, filter, status marker, or removable selection. Renders a `<span>`; extends `HTMLAttributes<HTMLSpanElement>`. Sharp (2px) by default; reach for `round` only for the tag/badge reading. Neutral unless a `tone` gives the colour meaning.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | `"neutral" \| "primary" \| "success" \| "warning" \| "danger"` | `"neutral"` | Semantic colour. Use a tone only when the colour is information (status, priority), not decoratively. Draws the rim and the label in the tone's accent on the page colour. |
| `variant` | `"outline" \| "solid"` | `"outline"` | `solid` fills the chip with its tone (ink when neutral) and sets the label, the `dot` and the ✕ in the colour that reads on that fill: the page colour, or the tone's `-fg` token on primary and danger. For the one chip that must stand out (a count, the active filter, a failed state). |
| `size` | `"sm" \| "md"` | `"md"` | `md` is 1.25u tall; `sm` is 1u (aligns with a small `Button`). |
| `round` | `boolean` | `false` | Pill form (`--sf-radius-full`) instead of the sharp default. |
| `dot` | `boolean` | `false` | Leading status marker tinted to the tone: a small square, or a dot when `round`. |
| `onRemove` | `() => void` | n/a | Renders a keyboard-reachable ✕ button. Fires on click/Enter and stops propagation, so it won't also trigger the chip's `onClick`. |
| `removeLabel` | `string` | `"Remove"` | Accessible label for the ✕ button. |
| `onClick` | `MouseEventHandler` | n/a | When set, the whole chip becomes a button-like filter: `role="button"`, `tabIndex=0`, focus ring, and Enter/Space activation. |
| `disabled` | `boolean` | `false` | Dims the chip and blocks `onClick` and remove. |

```tsx
<Chip>design</Chip>                                  // neutral tag
<Chip tone="danger" dot>failed</Chip>                // status marker
<Chip tone="danger" variant="solid">3 failed</Chip>  // solid: the one that must stand out
<Chip round onRemove={() => drop(tag)}>{tag}</Chip>  // removable pill
<Chip round tone={active ? "primary" : "neutral"} onClick={toggle}>open</Chip>  // filter
```

The `--chip-accent` custom property is the single knob a tone sets; the rim, label, dot, hover tint, remove-button hover and the solid fill all derive from it, so a consumer override is one line.

## CodeEditor

`import { CodeEditor } from "@tarassov-ch/swiss-function/code-editor"`

A code editor, a thin wrapper over **CodeMirror 6**, themed entirely through `--sf-color-code-*` tokens (light/dark is the usual `[data-theme]` swap, never a JS branch), with opt-in Vim mode. All syntax themes are deliberately restrained (**no rainbow**): pick via `theme`: `minimal` (comments dimmed only), `bold` (weight/slant, no hue), or `primary` (adds the single brand accent on keywords/tags/links). The caret is a full-cell **block**. Bring your own language via `extensions` (e.g. `javascript()` from `@codemirror/lang-javascript`; language packages are peer/consumer-installed, none are bundled). The `EditorView` is created once and reconfigured in place via compartments, so undo history and cursor survive prop changes. Extends `HTMLAttributes<HTMLDivElement>` (minus `onChange`/`defaultValue`).

Auto-grows with content by default; give the root a `height` (via `style`/`className`) to fix its size and let it scroll. `CodeEditor` requires the `@codemirror/*` + `@replit/codemirror-vim` packages (declared dependencies, externalized like `react-markdown`); `sfCodeTheme` is also exported for advanced composition.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `string` | n/a | Controlled document text. |
| `defaultValue` | `string` | `""` | Initial text when uncontrolled. |
| `onChange` | `(value: string) => void` | n/a | Fires with the full document on every edit. |
| `extensions` | `Extension[]` | `[]` | Language / feature extensions. **Memoize**: a new array each render reconfigures the editor. |
| `theme` | `"minimal" \| "bold" \| "primary"` | `"primary"` | Syntax theme (all restrained). `minimal` dims comments only; `bold` adds weight/slant; `primary` adds the brand accent. |
| `vim` | `boolean` | `false` | Enable Vim keybindings (`@replit/codemirror-vim`). |
| `readOnly` | `boolean` | `false` | Read-only (still selectable/focusable). |
| `editable` | `boolean` | `true` | Whether content is editable. |
| `placeholder` | `string` | n/a | Shown when empty. |
| `lineNumbers` | `boolean` | `true` | Line-number + fold gutter. |
| `lineWrapping` | `boolean` | `false` | Soft-wrap instead of horizontal scroll. |
| `tabSize` | `number` | `2` | Spaces per indent level. |
| `autoFocus` | `boolean` | `false` | Focus on mount. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `2` | Resting depth, same `--sf-elevation-N` scale as `Box`/`Input`. |
| `onCreateEditor` | `(view: EditorView) => void` | n/a | Receive the underlying CodeMirror `EditorView`. |

The palette lives in tokens: `--sf-color-code-{bg,fg,comment,accent,punctuation,cursor,gutter-fg,selection,active-line,matched-bracket}`: monochrome, so only `accent`/`cursor` carry the brand hue; every value rides a semantic token or `color-mix`, so dark mode needs no override.

## CodeEditorInline

`import { CodeEditorInline } from "@tarassov-ch/swiss-function/code-editor-inline"`

A `CodeEditor` that rests as a **single line** and expands to a full multi-line
editor on focus, the code sibling of [TextEditInline](#texteditinline). The
editor is always a live CodeMirror instance, so the collapsed first line shows
**syntax-highlighted** (a real preview, not a label) and undo/cursor survive
across expand/collapse. Expanded, it's absolutely positioned so it **floats
over** the content below (`elevation-3`) instead of pushing it down, grows with
the document up to `maxRows` (then scrolls) and is vertically resizable by drag
while active; blur collapses it back to one line.
Takes every `CodeEditor` prop (`value`/`onChange`/`extensions`/`theme`/…) plus:

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Resting one-line height on the control ladder (≈ 1u / 1.5u / 2u); scales the code font + padding together. |
| `maxRows` | `number` | `12` | Max code lines the expanded overlay grows to before it scrolls. |
| `collapsedElevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `1` | Resting depth; the expanded overlay is always `elevation-3`. |
| `lineNumbers` | `boolean` | `false` | Default off for a one-liner (`true` shows the gutter in both states). |

The one-line and `maxRows` heights are measured from the live editor's line
height. Reach for this in dense forms/tables where a cell holds a short
expression that occasionally needs room to read.

## ContextEditor

`import { ContextEditor } from "@tarassov-ch/swiss-function/context-editor"`

Assemble the context window for an LLM: a `<div>` split into a budget gauge on
the left and an editable list of context blocks on the right. Extends
`HTMLAttributes<HTMLDivElement>` (minus `onChange` / `defaultValue`). Each block
is `{ id, kind, title, detail?, tokens, salience?, pinned?, enabled? }`: you
supply the token count and (optionally) a `salience` rerank score. Blocks read
in send order; drag the grip to reorder (keyboard-operable, dnd-kit loaded
lazily). Set `enabled: false` to keep a block in the list but out of the packed
window (dimmed, struck); `pinned` holds a block regardless. The gauge stacks the
enabled blocks by token share against the full window, paints a positional-
attention gradient (strong at the two ends, faded at the **lowest-attention**
line — the "lost in the middle" trough), marks a danger zone near the cap, and
flags each block **strong** / **buried** / **wasted** (attention = position ×
salience). The list header carries a flag legend and, when `models` is given, a
model selector that sets the window. The parent must constrain the height.
Presentational: token counting and the model call are yours.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `ContextBlock[]` | n/a | The blocks, in send order (controlled). Pass with `onChange`. |
| `defaultValue` | `ContextBlock[]` | `[]` | Initial blocks (uncontrolled). |
| `onChange` | `(blocks: ContextBlock[]) => void` | n/a | Fires after a reorder. |
| `onExternalDrop` | `(drop: ContextEditorExternalDrop) => void` | n/a | Under a shared `SfDndProvider`, fires when a foreign element is dropped onto a block row: `{ active, overId }`. See SfDndProvider. |
| `contextWindow` | `number` | `128000` | The model's window in tokens; the gauge's full scale. Overridden by the selected `models` entry. |
| `models` | `ContextModel[]` | n/a | `{ id, label, contextWindow, scale? }[]` offered by a header dropdown; selecting one sets the window (and scale). Omit to hide the selector. |
| `model` / `defaultModel` | `string` | first model | Selected model id (controlled / initial). |
| `onModelChange` | `(id: string, model: ContextModel) => void` | n/a | Fires when the selected model changes. |
| `scale` | `"linear" \| "log"` | `"linear"` | Gauge scale. `"log"` spans three decades (`contextWindow / 1000` up to the cap) so a small used fraction stays readable against a very large window. |
| `lowestAttention` | `{ at?: number; label?: string }` | `{ at: contextWindow/2, label: "lowest attention" }` | The line + gradient trough: a token count mapped onto the rail, with a centred label. |
| `railColors` | `{ edge?: string; quarter?: string; middle?: string }` | `--sf-color-primary` alpha ramp | Colours of the positional-attention gradient (edge = the two ends, middle = the lowest-attention line). |
| `readOnly` | `boolean` | `false` | Render the context without the reorder grip (a static viewer). |
| `kindLabel` | `(kind: string) => string` | known kinds → `SYS`/`DOC`/…, else first 4 letters | Short uppercase type tag per kind. |

```tsx
<div style={{ blockSize: "40rem" }}>
  <ContextEditor value={blocks} onChange={setBlocks} contextWindow={128000} />
</div>
```

The gauge column width is `--sf-context-editor-left` (default `15rem`); set it on
the root to widen or narrow the gauge. Not a `Chat` (that renders the message
stream) and not a `CodeEditor` (that edits source text).

## ColorPicker

`import { ColorPicker, ColorSwatch } from "@tarassov-ch/swiss-function/color-picker"`

A channel-slider colour picker: a stack of labelled sliders with live gradient
tracks, switchable across colour spaces, plus a hex field, alpha, an optional
screen eyedropper, and sRGB-gamut handling. Reads as an instrument panel
(oklch.com / DevTools), not a consumer swatch. Built on the hand-rolled colour
engine at `@tarassov-ch/swiss-function/lib/color`. The value is a CSS colour
string; `onChange` also hands back the parsed colour. Renders a `<div>`; extends
`HTMLAttributes<HTMLDivElement>` (minus `color`/`defaultValue`/`onChange`). Drop
it inline, or as the panel inside a `Popover` triggered by a `ColorSwatch`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` / `defaultValue` | `string` | `"#3b82f6"` | Controlled / initial colour (any CSS colour string). |
| `onChange` | `(value: string, color: ColorValue) => void` | n/a | Live; the CSS string + parsed `{ space, channels, alpha, hex, rgb, inGamut }`. |
| `onChangeComplete` | `(value, color) => void` | n/a | On commit (slider release / numeric or hex entry / swatch / clamp). |
| `format` | `"auto" \| "rgb" \| "hsl" \| "oklch" \| "oklab" \| "lch" \| "lab"` | `"auto"` | Output space. `"auto"` = `#rrggbb[aa]` in sRGB, else `oklch()`. |
| `defaultSpace` | `SpaceId` | `"oklch"` | Initial editing space (`oklch`/`oklab`/`rgb`/`hsl`/`hsv`/`lch`/`lab`). |
| `spaces` | `SpaceId[]` | all seven | Which spaces the dropdown offers. |
| `onSpaceChange` | `(space: SpaceId) => void` | n/a | Fired when the editing space changes. |
| `alpha` | `boolean` | `true` | Show the alpha channel (over a checkerboard). |
| `eyedropper` | `boolean` | `true` | Show the screen eyedropper **iff** the browser supports `EyeDropper`. |
| `swatches` | `string[]` | n/a | Preset colours shown as a row of `ColorSwatch` buttons. |
| `gamutWarning` | `boolean` | `true` | Show the `OUT OF GAMUT (sRGB)` chip + a Clamp action, and mark the out-of-sRGB part of each channel track (see below). |
| `diagram` | `boolean` | `false` | Show a CIE 1931 chromaticity diagram (see `ChromaticityDiagram`) with a dot at the current colour; click/drag it to pick a colour (keeping the current brightness). |
| `bare` | `boolean` | `false` | Drop the panel's own border/background/padding to embed it in a surface that already provides them (e.g. a `Popover.Popup`). |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Control size. |
| `disabled` | `boolean` | `false` | Dims and blocks interaction. |

Channels are labelled `<span>`s that name both the slider (via `aria-labelledby`)
and its numeric field; the gamut state is text, never colour-only. The gradient
tracks recompute as the other channels change, and (with `gamutWarning`) the part
of a track that leaves sRGB is shown uncoloured — a hatched "out of range"
backdrop past the reachable range, so you can see where e.g. chroma runs out.
HSV/HWB have no CSS function, so HSV is edit-only (never an output `format`);
CMYK is out of scope. The colour engine's `channelGradient(space, channels, i,
markOutOfGamut?)` builds these tracks.

**`ColorSwatch`** — a colour chip over a checkerboard (so alpha reads), sharp
corners. Props: `color` (any CSS colour), `size` (`sm`/`md`/`lg`), optional
`onClick` (makes it a keyboard-reachable button, e.g. a preset or a `Popover`
trigger); presentational (`role="img"`) otherwise.

**`ChromaticityDiagram`** — a CIE 1931 chromaticity diagram: the spectral-locus
horseshoe (filled with the chromaticity colours by default, Photoshop-style), the
sRGB gamut drawn as a triangle, the white point, and a dot at the current colour
(outside the triangle when the colour is outside sRGB). Props: `color` (a CSS
string) standalone, or `xy` + `dotColor` (as `ColorPicker` passes, so wide-gamut
colours plot unclamped); `gamut` (draw the triangle, default `true`); `fill`
(paint the colours, default `true` — `false` is pure line-art); `onPick(xy,
done)` makes it interactive (click/drag reports the CIE xy under the pointer;
points outside the horseshoe are ignored). The engine helpers `xyOf` / `srgbToXy`
give the CIE xy; `xyToDisplaySrgb`, `srgbToXyz` / `xyzToSrgb`, and
`inSpectralLocus` back the fill + picking.

```tsx
<ColorPicker value={color} onChange={setColor} format="oklch" />

// Triggered form. `bare` drops the picker's card so the popup is the only
// surface; lift the popup's width cap so the panel fits.
<Popover.Root>
  <Popover.Trigger><ColorSwatch color={color} size="lg" /></Popover.Trigger>
  <Popover.Portal><Popover.Positioner><Popover.Popup style={{ maxInlineSize: "none" }}>
    <ColorPicker bare value={color} onChange={setColor} />
  </Popover.Popup></Popover.Positioner></Popover.Portal>
</Popover.Root>
```

## DataTable

`import { DataTable } from "@tarassov-ch/swiss-function/data-table"`

Virtualized, spreadsheet-style data grid (`DataTable<T>`). Extends `HTMLAttributes<HTMLElement>` (minus `children` / `onChange`).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` | `T[]` | n/a | Rows. |
| `columns` | `ColumnDef<T>[]` | n/a | Column tree (leaves + groups). |
| `editable` | `boolean` | `false` | Click-to-edit + paste-to-update. Per-column via `edit`. An editable column with no custom `cell` renders its resting display the way its editor shows the value (boolean → `True`/`False`, select → the option's label, number → decimals + unit, date → ISO), so activating a cell doesn't jump the text. |
| `editOn` | `"single" \| "double"` | `"double"` | How editing starts on an editable cell. `"double"` = double-click / F2 / Enter, and with a finger a second tap on the active cell (the first tap selects it); `"single"` also opens on a single click. Override per column (`LeafColumnDef.editOn`) or per cell (`getEditActivation`). |
| `getEditActivation` | `(ctx: { rowIndex; columnId; row }) => "single" \| "double" \| undefined` | n/a | Per-cell override for the edit trigger (wins over column + table). Return `undefined` to fall through. |
| `onCellChange` | `(changes: CellChange[]) => void` | n/a | Edit/paste committed; consumer updates `data`. |
| `copyWithHeaders` | `boolean` | `true` | Prepend the selected columns' header names as the first row when copying cells (Cmd/Ctrl+C), so a paste into a spreadsheet/doc is self-labelling. Set `false` for a values-only copy (e.g. pasting straight back into editable cells). A non-string (`ReactNode`) header copies as the column `id`. |
| `cellPadding` | `"xs" \| "sm" \| "md" \| "lg"` | `"md"` | Horizontal cell padding (the cell "margins"): 6 / 8 / 12 / 18px. Header + body. |
| `cellFontSize` | `"xs" \| "sm" \| "md" \| "lg"` | `"md"` | Cell text size: 12 / 13 / 14 / 16px. Header + body. Independent of `cellPadding`. |
| `headerLines` | `number` | `1` | Lines a column title may take; a column's or group's own `headerLines` overrides it. A title never wraps past its count: the header floor becomes the narrowest width at which the title still fits in N lines (a binary search over the browser's own line breaking, so hyphens, CJK and the webfont all count), the key grows to hold the lines (two lines make a 2.5u key) and the title breaks evenly (`text-wrap: balance`). Carbon's "wrap to two lines, then truncate" reading, with the floor instead of the truncation (issue #102). |
| `cellOverflow` | `"clamp" \| "wrap" \| "hash"` | `"clamp"` | How body cells show a value that does not fit; a column's own `overflow` wins. `clamp`: one line, an ellipsis. `wrap`: the value wraps within the lines the row height holds (one line per unit of leading after half a unit of breathing: at the default density 25px holds one, 50px two, 70px three; rows stay uniform, so virtualization and snap are untouched) and clamps there. `hash`: Excel's `####`: while the value does not fit, the cell fills with `#` in the mono face, clipped to whole glyphs; the value stays in the DOM (copy, the accessibility tree) and in the cell's `title`, and comes back as soon as the column is wide enough. Auto-fit on a `wrap` column is the width at which the value takes one line. Hovering a clipped `clamp` or `wrap` cell reveals the whole value in the cell's `title` (the browser tooltip), as a hashed cell does; a value that fits carries none. Excel, Sheets and Calc hash numbers, dates and times only; put `hash` on those columns (a cut number reads as a different number, a cut word does not) (issue #102). |
| `onSelectionChange` | `(selection: Selection) => void` | n/a | Active cell / range changed. Full-row / full-column selections (see `rowNumbers` and the header select zones) arrive as ordinary `CellRange`s spanning the whole axis, so highlights and copy compose unchanged. |
| `minWidth` (per column) | `number` | `3` (units) | Lower bound in `--sf-unit` multiples. Honoured by **every** path: the auto-shrink `minmax()` track, a pointer drag, the keyboard resize on a focused handle, and double-click auto-fit. Use it for a column that must stay readable however hard the table is squeezed (issue #100). It is raised to the **header floor** (below) when the title needs more; the handle's `aria-valuemin` reports the result. |
| `color` (per column) | `string` | n/a | Tints that heading's key. Any CSS colour or token, on a leaf **or** a group (a collapsed group keeps its tint). Mixed in OKLCH so the hue stays true and the result is always in gamut; the key keeps its material, since the concave face, edge bands, hover lift and pressed/sorted step are all relative moves from the tinted base. `--sf-header-tint` (default `22%`) sets how far it goes. A tint, not a fill: a full-bleed colour would flatten the key (issue #99). |
| `rowNumbers` | `boolean` | `false` | Excel-style row-number gutter: a slim frozen leading track numbering the visible rows (1-based display order — numbers stay put on sort/filter). Click a number to select the whole row, drag to sweep a span, Shift+click to extend; the corner cell above the gutter selects the whole grid. Not a data column: `col` coordinates in selections/highlights/spans are unshifted. |
| `selectionMode` | `"cell" \| "row" \| "column"` | `"cell"` | What a plain cell click selects. `"row"` widens every cell-driven selection to the full row (list/master-detail: click anywhere in a row, get the row), `"column"` to the full column — click, drag, Shift+click and arrow keys all produce full-axis ranges, while the active cell stays the clicked cell. Explicit gestures (gutter, header select zones, Cmd/Ctrl+A) keep their own shapes. |
| `cellBackground` | `(ctx) => CellBackground \| undefined` | n/a | Paint a body cell's **whole background** from its own data. `ctx` is `{ value, row, rowIndex, columnId, column }`, `rowIndex` being the *data* index (as `LeafColumnDef.cell` receives), so the colour **travels with the row through sorting and filtering**, the opposite of `highlights`, which mark a fixed screen region. Return a CSS colour, or `{ color, textColor }` to pin the ink; `undefined` leaves the cell alone. The fill is the cell's own `background-color`, so it sits **under** the range tint and the highlight overlay, and a coloured cell still shows both. The ink picks itself for contrast unless `textColor` is given (see below). Memoize the function to keep the virtualized rows' re-render bail-out. |
| `highlights` | `DataTableHighlight[]` | n/a | Persistent coloured range overlays (the Excel "coloured range reference" look: a light fill plus a solid border around the block). Each is `{ id?, range: CellRange, color?, label? }`. **Positional** (visible coordinates, like the selection and cell spans): a highlight marks a screen region and stays put when data is sorted or filtered. `color` is any CSS colour/token; omit it and colours cycle the semantic tokens by array position. Use several distinct colours to mark separate ranges (e.g. charting series). Declarative: to add one "with the mouse", capture the selection via `onSelectionChange` and push a highlight with a colour. |
| `totals` | `boolean \| TotalsConfig` | n/a | Tune the totals row. **A column declaring a `total` is what makes the row appear**; this shapes it, and `totals={false}` drops it. `TotalsConfig` is `{ label?: ReactNode; labelColumn?: string; position?: "top" \| "bottom" }`: `label` (default `"Total"`, `null` for none) sits in `labelColumn`, else in the first column with no total of its own (a column's total always wins over the label), and `position` pins the row under the header instead of at the bottom edge. The row lives inside the scrollport, so it holds its edge while the rows scroll past and scrolls sideways with the columns, frozen cells included. It is the header's band mirrored to the foot of the table: the same panel tone, the same keys (face from `headerSurface`, edge bands, seams), so the grid is framed top and bottom and the summary never reads as one more row. The keys are inert: no hover, no press, no sort. It is **not part of the selection grid**: no cell coordinates, no keyboard focus, not in a copy. `columnFit` / auto-fit measure its cells, so a column is never fitted too narrow for its own total. |
| `paginate` | `PaginateConfig` | n/a | Opt into pagination instead of virtualization. |
| `rowHeight` | `number` | `--sf-table-row-height` | Px. Default: the token, measured at mount (25px at the default compact density, 36px under `data-density="comfortable"`). |
| `height` | `number \| string` | `400` | Viewport cap; sizes to content when it fits. |
| `empty` | `ReactNode` | n/a | Empty-state slot. |
| `resizableColumns` | `boolean` | `true` | Drag/keyboard column resize, the spreadsheet model. **A column is never narrower than its title** (issue #102): the header floor is measured off the rendered header (its padding, its chevron, funnel and sort arrow, and the title on one line) and raises the declared minimum on every path, the auto-shrink `minmax()` track included, so a container squeeze scrolls instead of wrapping or clipping a title, and a frozen track is at least its floor. A sortable column reserves the arrow's space at rest, so sorting never moves a column edge. The floor is re-measured when the columns, `cellFontSize` or `cellPadding` change and once the webfont has loaded. Then dragging a column's trailing edge changes that column alone; its neighbours keep their widths and the row's total width follows (wider than the viewport scrolls, narrower leaves slack to the right). The first resize freezes every column at its measured width (the `1fr` filler ends), so persisting `onColumnWidthsChange` restores the exact layout. Every resizable column has a trailing handle, the last one included. Lock one via `resizable: false`. Gestures (issue #102): a drag is live and shows a **width readout** under the handle (unit multiples and px, `min` at the floor, the one place a stopped drag is explained); the pointer keeps the resize cursor over the body while a drag is captured, and at the floor the handle (and a clamped drag) show the one-way `e-resize` arrow (macOS draws it as a single arrow; Windows and GTK show the two-way one). On a focused handle, after the APG Window Splitter: arrows nudge 8px, Shift 24px, Page Up / Down 96px, Home goes to the floor, End and Enter / Space auto-fit (the twin of the double-click), Escape restores the width the handle had when it took focus. **A full-column selection resizes together** (select the columns by their header select zones or Ctrl+Space, then drag any edge inside the selection: every selected column takes the dragged width, each no lower than its own floor; double-click or Enter fits each to its own content, as Excel and Sheets do). A selection is a column selection by shape, a range spanning every row, as in Excel: the selection model carries no kind, so a cell range that happens to cover every row counts too. **Shift+drag** takes the space from the adjacent column instead of changing the row's total (AG Grid's gesture), both floors respected. **A group title never wraps either**: on the drag, keyboard and auto-fit paths a leaf stops where its group's title would need more than the group's leaves hold (the need is shared among the columns being moved); under a container squeeze the group label ellipsizes, since a grid template cannot express a constraint on a sum. **A group title stays in view**: the title and its chevron are centred over the group where the whole group shows, and in a table that scrolls sideways they keep to the visible part of the group (sticky on both inline edges, stopping at the frozen columns), so a group wider than the table, the usual case on a phone, never shows an empty band. Gestures are physical-direction in RTL (the edge follows the pointer / the arrow's direction; Page Up is always wider). The handle is a `role="separator"` with `aria-valuemin` (the column's floor), `aria-valuemax` (a 4096px cap, since the role defaults an absent maximum to 100), `aria-valuenow` once a px override exists and `aria-valuetext` ("240 px", "168 px, minimum"). |
| `frozenColumns` | `number` | `0` | Freeze the first N leaf columns (pinned at the inline start while the rest scroll: on the left, or on the right in a right-to-left table; the horizontal sticky-header analogue). Frozen columns keep a fixed width and don't shrink. A column group is pinned only when its whole span is inside the frozen region (a straddling group scrolls). **They release in a narrow table**: while the frozen columns' total width is more than half the width of the scroll viewport they scroll with the rest (pinned, they would leave the other columns less than half the table), and they pin again when the table grows. The rule is the same for a mouse and a finger, follows the table's own width (its container observer), and leaves the `rowNumbers` gutter pinned; the gutter's width is not counted. Released columns keep their fixed width. |
| `columnShrink` | `"auto" \| "squeeze" \| "hold"` | `"auto"` | What the columns do when they don't fit the table's width. `"squeeze"`: every column shrinks toward its minimum (`minWidth`, raised to what its title needs) and the table scrolls sideways only when even the minimums don't fit. `"hold"`: every column keeps its width (its `width`, the `defaultColumnWidth`, or the width a resize gave it) and the table scrolls sideways as soon as they don't fit; the last column still fills the slack when there is room. `"auto"`: squeeze for a mouse, hold where the primary pointer is a finger, since a squeezed column on a phone shows an ellipsis in every cell and the table scrolls anyway. `"auto"` reads the `--sf-table-column-hold` token (0, or 1 under `@media (pointer: coarse)`), so an ancestor can set it for a region. See "Columns that hold their width" below. |
| `headerSurface` | `"flat" \| "dish" \| "dome" \| "concave"` | `"flat"` | The face of the column-header keys (`lib/surface`). Flat by default; a curved face runs at 0.6 of the system amplitude (`--sf-curve-scale` on the table retunes it). The sorted header sits pressed. An ink rule (`--sf-color-border-strong`) runs under the header. |
| `scrollSnap` | `"none" \| "rows" \| "columns" \| "both"` | `"none"` | Proximity scroll-snap. |
| `edgeFade` | `boolean \| { rows?: number; density?: number }` | follows `columnShrink` | Dithered fades at the scroll edges. The **bottom** fade covers the last rows and is off unless `edgeFade` is set. The **trailing-edge** fade (the right edge in a left-to-right page) is the cue that the table scrolls sideways, for a touch screen whose scrollbars stay hidden until a swipe: it covers the header and the rows, and shows only while there is more to scroll that way (it goes when the last column is in view). Left unset, the trailing fade is on where the columns hold their width and off where they squeeze (see `columnShrink`). `true` or an object turns both fades on, `false` both off; an explicit value always wins. `rows` = depth of the bottom fade in rows (2), `density` = peak dot opacity 0 to 1 (1). |
| `columnFill` | `boolean \| { animated?: boolean; effect?: EffectName; color?: string; density?: number; speed?: number }` | `false` | Don't stretch the last column; keep columns fixed and fill the leftover space with a dither panel. `true` = static CSS dither; object opts into the animated WebGL dither / tunes it (`speed` is the animation rate, animated only). |
| `fillHeight` | `boolean` | `false` | Hold the full `height` even with too few rows (instead of shrinking to content), and dither the empty band below the last row — so a sparse table reads as one filled panel. Uses `columnFill`'s look when set, else a static dither; together with `columnFill` it fills both the right gutter and the bottom band. |
| `defaultColumnWidth` | `number` | `8` | Standard preferred width (in `--sf-unit` multiples) for columns without their own `width`. |
| `columnFit` | `"manual" \| "content"` | `"manual"` | How columns are sized at rest. `"manual"` keeps each column's declared `width` (or `defaultColumnWidth`), with the last one stretching into the slack. `"content"` fits every resizable column to the narrowest width that still shows its content, through the same measurement as the double-click on a header edge, so no column lands under its floor (its `minWidth` raised to what its title needs) and a group title still fits over its leaves. It fits once the first rows have mounted and again whenever `data` changes. **Not on scroll**: the body is virtualized, so the fit reads the *mounted* rows, and a longer value further down is measured only once it has been on screen and the table is fitted again. Refitting as rows scrolled past would move column edges under the reader, so it is left to `apiRef.autoFitColumns()`. A user resize wins until the next fit. Fitted columns rarely fill the container, so pair it with `columnFill` to dither the leftover space. |
| `headerMenu` | `boolean` | `false` | Give the headers a right-click menu with **Fit this column** and **Fit all columns** (the same measurement as above). Off by default, because it takes over the browser's own context menu on the header. "Fit this column" is disabled over a group header or a locked column. The menu is **lazy-loaded** (as TableInput's drag is), so a table that does not opt in carries none of it; the trigger is marked `data-header-menu` once armed, which is the short window after mount in which a right-click still gets the browser's own menu. |
| `reorderableColumns` | `boolean` | `false` | Drag a leaf header to reorder columns (a leaf only moves within its own group). Click still sorts; the edge still resizes. A collapsed group drags as one unit and keeps its position on expand; order arrays always carry real leaf ids, never a collapsed group's placeholder id. Loads dnd-kit on demand (see SfDndProvider → Loading). |
| `filterableColumns` | `boolean` | `false` | Show a per-column header filter (funnel). Control type follows the column's `edit.type` (text/select/boolean/date → value checklist; number → min/max range). Exclude a column with `filterable: false`. Applies live. On a tree table (`getSubRows`) the checklist lists the values of every level, and the filters apply to every level: a row stays when it matches or a descendant does (kept as the path to the match), and a matching row's children are filtered too. Matches under collapsed rows are found; see `expanded` for how the path shows. |
| `columnFilters` | `ColumnFiltersState` | n/a | Controlled filters (TanStack), with `onColumnFiltersChange`. |
| `defaultColumnFilters` | `ColumnFiltersState` | n/a | Uncontrolled initial filters. |
| `onColumnFiltersChange` | `(filters: ColumnFiltersState) => void` | n/a | Fired on each filter change. Persist to save it. |
| `apiRef` | `Ref<DataTableHandle>` | n/a | Imperative handle for a host that drives the cursor from outside (a formula bar, a hotkey layer): `setActive(cell \| null)` moves the active cell and focuses it, `startEdit(cell, initialText?)` opens its editor, `getSelection()` reads the active cell and range, `autoFitColumns(ids?)` fits the given columns (else every resizable one) to their content, never under a floor or a group title (Excel's select-all then double-click any edge). Visible coordinates, as in `Selection`. |
| `columnOrder` | `string[]` | n/a | Controlled column order (leaf ids), with `onColumnOrderChange`. |
| `defaultColumnOrder` | `string[]` | n/a | Uncontrolled initial order (e.g. restored from storage). |
| `onColumnOrderChange` | `(order: string[]) => void` | n/a | Fired with the full order on each reorder. Persist to save it. |
| `onExternalDrop` | `(drop: DataTableExternalDrop) => void` | n/a | Under a shared `SfDndProvider`, fires when a foreign element is dropped onto a column header: `{ active, overColumnId }`. Body rows are not droppable. See SfDndProvider. |
| `columnWidths` | `Record<string, number>` | n/a | Controlled px width overrides by column id (with `onColumnWidthsChange`). A full set (every column) is the fixed, spreadsheet state; a partial set leaves the last column stretching until the first resize. |
| `defaultColumnWidths` | `Record<string, number>` | n/a | Uncontrolled initial px overrides (e.g. restored from storage). |
| `onColumnWidthsChange` | `(widths: Record<string, number>) => void` | n/a | Fired on resize/auto-fit with every column's width (the first resize freezes them all). Persist it to "save" the user's widths. |
| `getCellSpan` | `CellSpanFn<T>` | n/a | Visually merge cells (return `{ rowSpan, colSpan }` at the lead cell). |
| `getSubRows` | `(row: T) => T[] \| undefined` | n/a | Tree rows. |
| `treeColumn` | `string` | first leaf | Column owning the tree chevron + indent. |
| `defaultExpanded` | `ExpandedState` | n/a | Initial expansion (`true` = all). |
| `expanded` / `onExpandedChange` | `Record<string, boolean>` / fn | n/a | Controlled expansion, keyed by row id (the index path, `"0.2"`). While a filter is active, the rows kept only as the path to a match show expanded without entering this state: collapsing one by hand applies to the filtered view alone, and clearing the filter brings the expansion back as it was. Toggling any other row updates it as usual. |
| `columnGroupsCollapsed` / `onColumnGroupsCollapsedChange` | `Record<string, boolean>` / fn | n/a | Controlled column-group collapse. |

**ColumnDef** is `LeafColumnDef<T> | GroupColumnDef<T>`:
- Leaf: `id`, `header`, `accessor` (`keyof T | (row) => unknown`), `cell?`,
  `width?` (u), `minWidth?` (u, default 3), `resizable?`, `headerLines?` (lines the title may take, see the table prop), `overflow?` (`"clamp" | "wrap" | "hash"`, see `cellOverflow`), `align?`
  (`start|center|end`), `total?` (`ColumnTotal<T>`, see below), `edit?` (`EditConfig`), `editOn?` (`"single" | "double"`,
  overrides the table's `editOn`), `sortable?`, `filterable?`.
- `align` **follows the data type when it is not declared**:
  a `number` edit column ends (its digits line up, and its heading sits over
  them), a `boolean` one centres, everything else starts. The type signal is the
  column's `edit` config, the same one that picks the cell editor and the filter
  control, so a column that declares none keeps starting. An explicit `align`
  always wins. `TableInput` already read a number column this way; the two now
  agree. The helper is exported as `resolveAlign(column)`.
- Group: `id`, `header`, `columns`, `defaultCollapsed?`, `collapsedCell?`, `color?`, `headerLines?` (kept by the collapsed placeholder).
- `EditConfig`, the cell editor, keyed by `type`:
  - `{ type: "text" }` is a `TextEditInline` (the floating expand-on-focus editor;
    Enter commits, Shift+Enter inserts a newline).
  - `{ type: "number"; decimals?; slots?; unit? }` is a `DigitInputMicro`; the extra
    fields are forwarded to it. Commits a `number | null`.
  - `{ type: "boolean" }` is a two-option `Picker` (True / False); commits a `boolean`.
  - `{ type: "select"; options: { value; label }[] }` is a searchable single-choice `Picker`.
  - `{ type: "date"; minDate?; maxDate? }` is a `DatePicker`; commits a `Date`.
    Render the read view via the column's `cell` (e.g. ISO). Its header filter
    falls back to a value checklist over the stringified dates.

**Totals row.** `total` on a column is both the opt-in and the
content:

- A named aggregate: `"sum"`, `"avg"`, `"min"`, `"max"` over the column's
  numeric values (numeric strings count; booleans and dates do not), `"count"`
  (rows carrying a value, a spreadsheet's COUNTA) or `"countUnique"` (distinct
  values). They print in Swiss typography (`1'284'500`) at the column's declared
  precision (`edit.decimals`), else at the precision of the values they were fed,
  so float noise never reaches the screen; an average keeps two decimals at the
  least.
- A function, `({ rows, values, column }) => ReactNode`, for anything else: a
  weighted average, a ratio of two columns, a unit, a label. `rows` are the rows
  behind the total and `values` their values in this column, in display order.

The aggregates cover **every filtered row**, not the page and not the rows on
screen, so the figure does not move as you scroll or page; on a tree table they
cover the **root rows**, so a parent's own subtotal is not counted twice. The
named aggregates stream their values, and only a function total materializes the
arrays it is handed, so the row costs one pass over the data per total column.

```tsx
<DataTable
  data={desks}
  columns={[
    { id: "desk", header: "Desk", accessor: "desk" },
    { id: "amount", header: "Amount", accessor: "amount",
      edit: { type: "number", decimals: 2 }, total: "sum" },
    { id: "share", header: "Share", accessor: "share",
      total: ({ values }) => `${formatNumber(sum(values) * 100, { decimals: 1 })}%` },
  ]}
  totals={{ label: "All desks" }}
/>
```

**Keyboard / selection:**
- With a selected cell, arrows move the active cell one cell and scroll it into
  view; Tab/Enter navigate Excel-style; Cmd/Ctrl+C/V copy/paste; Cmd/Ctrl+A
  selects all; Shift+Space selects the whole row(s) of the current range,
  Ctrl+Space the whole column(s) — the active cell stays put.
- On an editable cell, typing a printable character opens the editor seeded
  with it (Excel's "start typing to replace"); Space is excluded because of the
  row/column shortcuts. Delete or Backspace clears the selected block (the
  range, else the active cell) on editable columns in one `onCellChange` batch:
  text columns to `""`, every other editor type to `null`.
- Every leaf header carries a slim **select zone** along its top edge: click it
  to select the whole column (Shift+click extends the column span, dragging
  across zones sweeps several). The header label below it still sorts. A fully
  selected column tints its header; with `rowNumbers`, selected rows tint
  their number cells.
- With **no** selected cell, arrows scroll the viewport exactly one row / one
  column, snapped to the row-height grid and leaf-column boundaries.
- The range tint is a translucent overlay painted *on top* of cell content, so a
  consumer-set cell background never hides the highlight.

**Cell backgrounds vs highlights** (issue #99). Both colour cells; they answer
different questions.

- `highlights` is **positional**: a range in visible coordinates, framed with a
  border, that stays put when the grid is sorted and then frames whatever landed
  there. It is the Excel "coloured range reference": *this region matters*.
- `cellBackground` is **data driven**: a function of the row and the value, so
  the colour is a property of the datum and follows it through sorting and
  filtering. It is conditional formatting: *this value matters*.

They compose. The fill is the cell's own background and both the range tint and
the highlight overlay paint above it, so a coloured cell still shows that it is
selected and still shows the range it belongs to.

```tsx
<DataTable
  data={rows}
  columns={columns}
  cellBackground={({ value, columnId }) =>
    columnId !== "variance" || typeof value !== "number"
      ? undefined
      : value > 10
        ? "var(--sf-color-success)"
        : value < 0
          ? "color-mix(in srgb, var(--sf-color-danger), transparent 62%)"
          : undefined
  }
/>
```

**The ink looks after itself.** A fill the consumer chose can be anything from a
pale tint to a saturated block, and the default foreground is unreadable on the
second. Rather than measure a colour per cell in JS (a DOM probe per cell is not
viable in a virtualized grid), the cell derives its text colour from the fill in
CSS, at paint time: a light fill keeps the near-black ink, a dark one flips to
white. The calculation composites the fill over the page first, so a **tint** (a
saturated colour at low alpha, which is what `color-mix(..., transparent 62%)`
gives) is judged on the colour the reader actually sees rather than on its own
unmixed channels. Pass `{ color, textColor }` to decide the pair yourself.
`--sf-cell-ink-flip` (default `0.62`) moves the threshold.

With row snap (`scrollSnap="rows"`/`"both"`) the snap origin (`scroll-padding-top`)
must clear the sticky header, or the first row parks half-hidden behind it. The
header's real rendered height is measured (a `ResizeObserver`) and published as
`--sf-header-block-size` on the viewport, which the snap padding reads, so a
consumer-grown header (a two-line label, a taller cell) is tracked with no wiring.
Before the first measurement, the padding falls back to `calc(var(--sf-unit) * 1.5
* var(--sf-header-rows, 1))` (one 1.5u row per header group).

```tsx
<DataTable data={rows} columns={columns} scrollSnap="rows"
           edgeFade={{ rows: 4, density: 0.6 }} />
```

**Columns that hold their width** (`columnShrink`). A resting track is
`minmax(min, preferred)`, and the minimum is
`max(floor, calc(preferred * var(--sf-column-hold)))`: the floor is the
column's `minWidth` raised to its measured header need, and `--sf-column-hold`
is an internal property the table sets to 0 (`"squeeze"`), 1 (`"hold"`) or the
`--sf-table-column-hold` token (`"auto"`). At 0 the product is a zero length and
the track is today's `minmax(floor, preferred)`; at 1 it is the preferred width.
The choice is made in CSS, so there is no pointer test in JS and the template is
the same string either way. The last column keeps its `1fr` maximum and holds at
the width it would have as any other column. Every resize path is unchanged: a
drag, a key step, auto-fit and `columnFit="content"` write px widths, and a
written width is the preferred width, so it is held too.

```tsx
// Hold everywhere, with the sideways cue.
<DataTable data={rows} columns={columns} columnShrink="hold" />

// Keep squeezing on touch, for a table of two or three short columns.
<DataTable data={rows} columns={columns} columnShrink="squeeze" />
```

## DatePicker

`import { DatePicker } from "@tarassov-ch/swiss-function/date-picker"`

Date input + calendar popup, ISO 8601 by default: the field renders `YYYY-MM-DD`, weeks start on Monday, week numbers are ISO. The text field is the primary control: typing narrows the calendar (`2026-07` jumps to July; `2026-07-1` highlights the 1st and 10th to 19th; `12 jul`, `12/7` and `12.7.2026` parse **day-first, never month-first**; `today`/`tomorrow`/`yesterday`/`+7`/`-3` work) and Enter commits the candidate echoed in the popup footer. The grid is keyboard-navigable from the field via ArrowDown (arrows move by day/week, PageUp/PageDown by month, Shift+PageUp/PageDown by year, Home/End to week bounds, Enter selects). The field ends in a chevron that opens the calendar and turns over while it is open, as on [Picker](#picker): it stays off the tab order (the input owns `role="combobox"` and `aria-expanded`), and its glyph goes through the `chevronDown` slot, so an [`IconProvider`](#icon) swaps it. The clear key draws its cross from the `close` slot. Extends `HTMLAttributes<HTMLDivElement>`.

`precision` picks whole periods instead of days. `"week"`: the calendar selects entire ISO-week rows (click any row or its week number; the week column is forced on) and the field shows `YYYY-Www`; typed entry accepts `w29` / `2026-w29` plus any day-level form, which resolves to its week. `"month"`: the popup becomes a year of month cells (paddles page by year); type `2026-07`, `jul` or `jul 2027`. `"year"`: a 12-year page (paddles move a dozen years); type `2028`. The committed `Date` is always the period start: the ISO week's Monday, the 1st, or Jan 1.

`path` picks the date by stepping down a trail instead of from the calendar:
the popup shows one level at a time, each pick narrowing the next, and the last
one commits. `["year", "month", "day"]` asks for the year, then its months, then
that month's days; `["year", "quarter", "month"]` is the reporting-period
reading, `["year", "week", "day"]` the ISO-week one, `["month", "day"]` picks
within the year the paddles are on.

- **The chain is fixed.** Each step narrows the one before it: a quarter follows
  a year, a month follows a year or a quarter, a week follows a year (an ISO
  week straddles month ends, so it is never inside a month), and a day follows a
  month or a week. A step that cannot is dropped, with a `console.warn` naming
  the path it used instead. The first step always stands: it carries its own
  context.
- **The last step is the precision.** The value commits there and nowhere
  earlier, so `["year", "month"]` always hands back a month start and the field
  reads `2026-07`; a path ending in `quarter` reads `2026-Q3`. `path` wins over
  `precision`, and the field is read-only (the calendar's typed entry does not
  apply to a path).
- **The header is the trail.** It carries the context the step sits in and every
  value picked so far, each a button back to its own step; the paddles step that
  context (the year over a month, the month over a day, a page of twelve at the
  year step). Keyboard: ArrowDown from the field enters the grid, arrows move
  within the step, Enter picks, Backspace goes back a step, Escape closes.
- **Every step can be vetoed.** `isDateDisabled` is called with the period's
  start **and the level**, so a whole year, quarter, month, week or day greys
  out (struck through, skipped by the arrows). A step is not disabled because
  all its children are: say so at the step you mean, since scanning a year's
  days to find out would cost 365 calls per cell. `minDate` / `maxDate` keep
  bounding every step by overlap.

```tsx
<DatePicker
  path={["year", "quarter", "month"]}
  value={period}
  onChange={setPeriod}
  isDateDisabled={(d, level) => level === "year" && d.getFullYear() < 2024}
/>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Date \| null` | n/a | Selected date (controlled; pair with `onChange`). |
| `defaultValue` | `Date \| null` | n/a | Initial selection (uncontrolled). |
| `onChange` | `(date: Date \| null) => void` | n/a | Fires on commit or clear. At coarser precisions always the normalized period start. |
| `precision` | `"day" \| "week" \| "month" \| "year"` | `"day"` | The unit the picker commits; see above. Display, placeholder and typed entry follow. Ignored when `path` is set (its last step is the unit). |
| `path` | `DateLevel[]` | n/a | Pick by stepping down a trail instead of from the calendar; see above. `DateLevel` is `"year" \| "quarter" \| "month" \| "week" \| "day"`. |
| `placeholder` | `string` | precision's ISO shape | Field placeholder (`YYYY-MM-DD` / `YYYY-Www` / `YYYY-MM` / `YYYY`). |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Field size, mirrors `Input`. |
| `disabled` | `boolean` | `false` | Disable the control. |
| `clearable` | `boolean` | `true` | × button once a date is selected. |
| `minDate` / `maxDate` | `Date` | n/a | Inclusive selectable range (day granularity). At coarser precisions a period stays pickable while it overlaps the range. |
| `isDateDisabled` | `(date: Date, level: DateLevel) => boolean` | n/a | Veto a period on top of min/max; vetoed options are struck through and skipped by keyboard nav. Called with the period's start and the level being picked at. On the calendar it is asked at day precision only (a coarser period has no single day to ask about); with `path` it is asked at **every** step, so a whole year, quarter, month or week can be greyed out. |
| `showWeekNumbers` | `boolean` | `false` | ISO week numbers in a leading column. Forced on at week precision. |
| `formatValue` | `(date: Date) => string` | the unit's ISO form | Custom display format for the committed value; always receives the normalized period start. Parsing still accepts ISO and day-first fragments. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | n/a | A cast below the field (`--sf-elevation-N`). Omitted, the field sits flush as a groove (`--sf-groove`). |
| `aria-label` | `string` | n/a | Accessible name when not wrapped in a `Field`. |

## Dialog

`import { Dialog } from "@tarassov-ch/swiss-function/dialog"`

Compound modal dialog with optional dragging, resizing, and window chrome
(maximize / close). Wraps Base UI's Dialog.

**Elements / Parts:** `Root`, `Trigger`, `Portal`, `Backdrop`, `Popup`, `Handle`
(drag grip + title-bar row, active only in a draggable Popup), `Actions`
(right-aligned chrome-button row, place inside `Handle`), `Maximize` (icon button
that toggles fullscreen), `PopOut` (icon button that pops the content out into a
separate browser window), `Title`, `Description`, `Close` (Base UI close, render
your own button), `CloseButton` (pre-styled icon ✕).

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `draggable` | `Popup` | `boolean` | n/a | Drag by `Handle`; sets `--sf-dialog-x` / `--sf-dialog-y`. |
| `resizable` | `Popup` | `boolean` | n/a | Resize from any edge or corner; the opposite edge stays anchored. Arrow keys adjust the focused (SE) grip, Escape exits. |
| `defaultWidth` | `Popup` | `number` | n/a | Initial width in px (else content-driven, capped at 32rem). A resize takes over. |
| `defaultHeight` | `Popup` | `number` | n/a | Initial height in px (else content-driven, capped at viewport). A resize takes over. |
| `fullscreen` | `Popup` | `boolean \| "narrow"` | `"narrow"` when `draggable` or `resizable`, else `false` | Fill the viewport instead of floating: always, or only while the viewport is under 30rem wide (a phone). Edge to edge, padded by the safe-area tokens; drag and resize are off and `Maximize` renders nothing while it applies. |
| `poppedOut` / `defaultPoppedOut` / `onPoppedOutChange` | `Popup` | `boolean` | `false` | The content shows in a separate browser window (via `PopOut`) while the dialog stays open as a placeholder. Toggle from `Dialog.PopOut` (a user gesture) or popup blockers refuse the window. |
| `popOutTitle` | `Popup` | `string` | `"Dialog"` | The popup window's `document.title` while popped out. |
| `popOutPip` | `Popup` | `boolean` | `false` | Prefer a chromeless Picture-in-Picture window (no address bar) for the popped-out content where supported (Chromium). See PopOut `pip`. |
| `popOutPlaceholder` | `Popup` | `ReactNode` | built-in | Replaces the "This dialog is open in a separate window" placeholder shown in the dialog while popped out. |

`Maximize` reads the Popup's fullscreen state from context (so it must live
inside a `Popup`); while maximized the Popup fills the viewport (`inset: 0`), drag
and resize are suspended, and the geometry restores on toggle-off. `Maximize` /
`PopOut` / `CloseButton` swallow pointer-down, so placing them in a draggable
`Handle` never starts a drag. Fullscreen state is internal and resets each time
the dialog reopens.

A sized popup never exceeds the viewport less 8px a side (`defaultWidth={520}`
on a 390px screen gives 374px), the bound the resize gestures keep. Heights
follow the dynamic viewport (`dvh`), so the popup stays clear of a phone's
toolbars.

`PopOut` moves the dialog's content into a separate browser window (see the
PopOut section) placed over the dialog's on-screen spot; the dialog stays open
as a placeholder, so its modal focus trap keeps trapping in the opener and
closing the dialog (or the popup, or Escape inside it) brings the content back.
`CloseButton` inside the popup still closes the whole dialog (Base UI context
crosses the cross-document portal). Drag, resize, and maximize are suspended
while popped out, and `Maximize` renders nothing (a placeholder can't maximize).
Note the content subtree remounts on pop-out and return, so lift any state you
need to keep.

## DigitInput

`import { DigitInput } from "@tarassov-ch/swiss-function/digit-input"`

Fixed-capacity numeric input rendered as individual digit cells (`[0][4][2].[5][0] %`) with two typing models. **`mode="push"`** (default, calculator): the whole control is one focus target (a hidden real input overlays the cells), digits push in from the right, always leaving a complete number; no per-cell cursor. **`mode="mask"`** (2FA style, built on Base UI's OTPField): each cell is a focus stop, typing fills left-to-right with auto-advance, Backspace steps back, and the value stays `null` until every cell is filled. Untouched, both show a faded `_` mask and report `null`. With `decimals={0}` and no `unit` it doubles as a numeric PIN/code input. Extends `HTMLAttributes<HTMLSpanElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `digits` | `number` | n/a | Integer places. The capacity is the input's contract; max value is all-nines. |
| `decimals` | `number` | `0` | Decimal places. |
| `mode` | `"push" \| "mask"` | `"push"` | Typing model: calculator vs 2FA-cell (see above). Not meant to change at runtime (a flip remounts the control). |
| `decimalSeparator` | `ReactNode` | `"."` | Display glyph only. The form/clipboard value always uses `"."`. |
| `unit` | `ReactNode` | n/a | Suffix inside the control (e.g. `"%"`). String units join `aria-valuetext`. |
| `signed` | `boolean` | `false` | Allow negatives: a leading `+`/`-` cell (click to toggle, or type `-`/`+`), ArrowDown crosses zero, and the value + form string carry the sign. **`push` mode only** (mask has no sign position; dev-warns and ignores it there). |
| `value` / `defaultValue` / `onValueChange` | `number \| null` | `null` | `null` = pristine mask. Reported values are always complete (untyped positions are 0). Controlled values clamp to capacity + round to `decimals` (dev-warn on clamp). With `signed`, a negative value shows the minus; without it, negatives clamp to 0. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Cell heights 1u / 1.5u / 2u (Input parity). |
| `elevation` | `0` to `5` | n/a | A cast below every cell (`--sf-elevation-N`). Omitted, the cells sit flush as grooves (`--sf-groove`). |
| `surface` | `"flat" \| "concave" \| "dome"` (+ `"dish"`) | `"concave"` | The floor of each cell (`lib/surface`): scooped into the page by default; `dome` makes it a convex pad. |
| `curve` | `number` | `2` | Amplitude of the face ramp as a multiple of `--sf-curve` (a cell is a small deep window, so it defaults to twice the token; 0 flattens). Sets `--sf-curve-scale` on the root. |
| `name` | `string` | n/a | Form participation; submits the canonical string (e.g. `"4.25"`). |

Keyboard (`push`): **0 to 9** push in from the right; **Backspace** pops (last digit → pristine `null`); **Delete** clears to pristine in one keystroke; **ArrowUp/Down** step ±1 least-significant unit, clamped to `[0, max]` (from pristine: down → 0, up → 1 ulp); Enter/Tab/Escape pass through (form submit, Field validation). Typing at full significant capacity is ignored. No wheel handling (deliberate). Paste/autofill parse free-form text (`"42 %"`, `"1,234.56"`, comma separators); a leading `-` in pasted text sets the sign when `signed`, otherwise negatives clamp to 0. With `signed`, `-`/`+` set the sign, ArrowDown steps below zero, and the ± magnitude clamps to capacity in both directions.

Keyboard (`mask`): OTPField's native model: typing fills the focused cell and advances, Backspace clears and steps back, ArrowLeft/Right move between cells; there is no ulp stepping. Paste is decimal-aware: text containing a separator (`"12.34"`) fills positionally (→ `012.34`), plain digit strings fill left-to-right like typing.

The hidden input is `role="spinbutton"` with `aria-valuemin/max/now/valuetext` (typing is intercepted, so spinbutton value announcements are the reliable screen-reader channel). Works inside `Field`: label and description wire to the hidden input automatically. Focus is indicated by the least-significant cell rendering as an inverse-video block caret, and there is deliberately **no** focus ring (an exception to the `--sf-focus-ring-*` convention; the caret is the indicator). The changed cell gets one `--sf-ease-snap` micro-pop per edit; disabled under `prefers-reduced-motion`.

```tsx
<DigitInput digits={3} decimals={2} unit="%" onValueChange={setPct} />
<DigitInput digits={4} decimals={2} decimalSeparator="," unit="CHF" />
<DigitInput digits={6} />  {/* numeric PIN entry */}
```

## DigitInputMicro

`import { DigitInputMicro } from "@tarassov-ch/swiss-function/digit-input-micro"`

A regular, **variable-length** numeric input that shows a few faded placeholder
digit slots at rest and fills them left-to-right as you type (the "mask" hint),
but never caps length: type past the slots and the number just grows. The lighter
sibling of `DigitInput` (a fixed-capacity grid of digit cells): this is a single,
ordinary text input, so caret, selection, backspace and paste are all native.
Value is `number | null` (`null` while empty or holding an incomplete number like
a lone `-` or `.`). Reach for this for numeric cells/fields where the width is a
hint, not a contract; reach for `DigitInput` when the capacity IS the contract
(PINs, fixed-width amounts). Extends `HTMLAttributes<HTMLSpanElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `slots` | `number` | `4` | Faded placeholder digit slots shown at rest; they recede as you type. Purely a hint: the field is variable-length. |
| `decimals` | `number` | `0` | `0` is integer-only; `> 0` permits one decimal point, capped to this many places. |
| `fixedDecimals` | `boolean` | `false` | Always show `decimals` places, padding with trailing zeros (`0.5` → `0.500`) so a column keeps a stable width and aligned decimals. Free typing is unaffected; normalises on blur and on controlled-value changes. Needs `decimals > 0`. |
| `unit` | `ReactNode` | n/a | Suffix rendered inside the control after the digits (e.g. `"%"`). |
| `placeholderChar` | `string` | `"░"` | Glyph used for the empty slots: a dithered shade block by default (matches the library's dither vocabulary). |
| `align` | `"start" \| "end"` | `"start"` | `"start"` grows the number and its placeholder slots left to right. `"end"` right-aligns the digits with the slots leading, so a column of these aligns on the right (used by `TableInput` numeric cells so decimals line up). |
| `value` / `defaultValue` / `onValueChange` | `number \| null` | `null` | Lossy-controlled: an incomplete draft (`"1."`) stays local until `value` reports a different number. |
| `min` / `max` | `number` | n/a | Bounds; clamp on blur. A negative or absent `min` also enables typing a leading `-`. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Heights 1u / 1.5u / 2u (Input parity). |
| `elevation` | `0` to `5` | n/a | A cast below the field (`--sf-elevation-N`). Omitted, the field sits flush as a groove (`--sf-groove`). |
| `surface` | `"flat" \| "concave"` (+ `"dish"` / `"dome"`) | `"flat"` | The floor of the slot (`lib/surface`); concave scoops it into the page. |
| `curve` | `number` | `1` | Amplitude of the face ramp as a multiple of `--sf-curve` (2 doubles it, 0 flattens). Sets `--sf-curve-scale` on the root. |
| `name` | `string` | n/a | Form participation; submits the canonical numeric string. |

Non-numeric characters are rejected; a second decimal point and extra decimal
places are dropped. Focus is shown by the frame highlighting (border → primary),
mirroring `Input`, the same input-family convention. Works inside `Field`. The
placeholder slots use `Input`'s `::placeholder` strength; block caret via
`caret-shape: block`. `prefers-reduced-motion` disables the frame transition.

```tsx
<DigitInputMicro slots={4} onValueChange={setQty} />       {/* integer */}
<DigitInputMicro slots={4} decimals={2} unit="%" />        {/* percentage */}
<DigitInputMicro slots={3} min={0} max={100} />            {/* bounded */}
```

## DotPlot

`import { DotPlot } from "@tarassov-ch/swiss-function/dot-plot"`

Ranked comparison of many categories with almost no ink: Cleveland's dot plot. Categories run down the side, one row each, with one dot per series along a shared value axis; two series can join into a range bar (the dumbbell), a marker tick shows a current value inside it, and a lollipop stem grows from the baseline when that baseline means something. Reach for it where a horizontal bar chart would go and the baseline carries no meaning. Mixes in the shared `ChartScaffoldingProps` (frame/fullscreen/controls/zoom/annotations/labels/posture, issue #35) plus `ChartSelectionProps` (click-to-freeze a dot with a pinned popover). Extends `HTMLAttributes<HTMLDivElement>`.

Every category keeps its row: the category labels are ellipsized to the side column (full text in a `title`) but never thinned, and rows never drop under one `--sf-unit`. The row pitch is `max(one --sf-unit, plot height / rows)`, so the rows fill the plot and the value axis sits right under the last one; only when the minimum wins does the chart grow past `height`, and `rowHeight` pins the pitch instead. Along the bottom (`orientation="vertical"`) the category labels go through the shared band-fitting ladder instead (ellipsize, then thin, first and last kept). The value axis is the continuous axis: it zooms, it carries the gridlines, and in the `hover` posture it fades in with them while the category list stays readable.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `categories` | `string[]` | n/a | One row (or column) each. |
| `series` | `DotSeries[]` | n/a | `{ name, values, color? }`; `values` parallel to `categories`, `null` leaves the row without that dot. Default colours cycle primary / ink / muted, and odd-numbered series draw as rings, so two series stay apart in ink alone. |
| `range` | `boolean \| [string, string]` | n/a | Connect two dots per row with a bar: `true` pairs the first two series (exactly two must exist), or name the `[from, to]` pair. |
| `rangeTone` | `"direction" \| "none"` | `"none"` | Colour the bar by its move from `from` to `to`: rising in success, falling in danger. |
| `marker` | `(number \| null)[]` | n/a | A current-value tick per category, e.g. the last price inside a 52-week low / high range. |
| `markerLabel` | `string` | `"Current"` | The marker's name in the tooltip and legend. |
| `sort` | `"none" \| "asc" \| "desc" \| string` | `"none"` | Row order: as given, by the first series, or by a named series (descending, the ranked reading). Missing values sink to the end. |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Categories down the side with values along x, or along the bottom with values up y. |
| `lollipop` | `boolean` | `false` | A hairline from the baseline to each dot; the value extent then includes zero. |
| `showValues` | `boolean` | on in `minimal` / `hover`, off in `full` | Print the values: beside each dot (one series), at the row's lowest and highest dot (several series), or at both ends of a range. A label flips to the other side of its dot rather than run off the plot, and a range too narrow for its low label prints both values past the high dot (`18.9 to 31.2`). |
| `valueFormat` | `(value: number) => string` | compact (`1.2k`) | Formats the printed values and the crosshair readout. |
| `valueDomain` | `[number, number]` | auto-fit | Value range: the data's extent widened to round ticks, zero pulled in only for a lollipop. While zoomed, the value axis follows this extent. |
| `xLabel` / `yLabel` | `string` | n/a | `xLabel` names the category axis, `yLabel` the value axis, whatever the orientation. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | Component height. Rows spread over the plot (pitch = plot height / row count) down to one `--sf-unit` each; with more rows than fit, a horizontal plot grows past this height instead of squeezing them. |
| `rowHeight` | `number` | n/a | A fixed row pitch in px, the compact reading: the plot is exactly `rows * rowHeight` tall and `height` is ignored. Horizontal only. |
| `showLegend` | `boolean` | `true` when >1 series or a marker | Legend below the chart, with the ring / disc glyph of each series. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. |
| `zoomable` | `boolean` | `false` | Interactive **value-axis zoom**: wheel / drag / arrow keys / `+` / `-` / `0` window the value axis (x when horizontal); the toolbar marquee zooms to a band; `aria-live` range announcements. |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go past the data, as a multiple of the data span; `Infinity` = arbitrary. |
| `onValueDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every value-axis zoom / pan (`null` = full range). |
| `annotations` | `ChartAnnotation[]` | n/a | Data-anchored overlays. The value axis is the continuous coordinate (`x` when horizontal, so `vline` is the natural reference level there; `hline` when vertical), the other coordinate a fractional row / column index. |
| `onAnnotationsChange` | `(annotations: ChartAnnotation[]) => void` | n/a | With `controls`, enables annotation editing. |
| `controls` | `boolean` | `false` | On-chart toolbar: zoom cluster (when `zoomable`) + annotation tools (when editable). |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `onPointActivate` | `(datum: DotPlotDatum) => void` | n/a | Click / Enter on a dot, the drill-down hook. |
| `renderTooltip` | `(datum: DotPlotDatum) => ReactNode` | the row | Custom tooltip. The datum carries the dot's `category` / `series` / `value`, every series value of the row in `values`, and the row's `marker`. |
| `selectable` / `selection` / `defaultSelection` / `onSelectionChange` / `renderSelection` | see Scatterplot | off | Click-to-freeze a dot with a pinned popover that tracks it through zoom, sort and resize. |

With `controls` on in the horizontal layout the rows start below the toolbar, two `--sf-unit` down or half a unit under the toolbar's measured bottom when it wraps taller (the annotation tools add a row), so it sits in empty space above the first row; the growth rule counts that inset, and nothing changes with `controls` off or in the vertical layout.

Hovering anywhere in a row tints the row band and opens the tooltip for the whole row; hovering a dot adds the crosshair projecting its value onto the value axis. Set `--sf-axis-label-width` on a container to pin the category column (it measures to the widest label, capped at 176px).

```tsx
<DotPlot
  categories={["Switzerland", "Germany", "France"]}
  series={[{ name: "Revenue", values: [412, 388, 271] }]}
  sort="desc"
  yLabel="Revenue (k CHF)"
/>
<DotPlot
  categories={regions}
  series={[
    { name: "Before", values: before },
    { name: "After", values: after },
  ]}
  range
  rangeTone="direction"
  sort="After"
/>
<DotPlot
  categories={tickers}
  series={[
    { name: "52w low", values: low, color: "var(--sf-color-muted)" },
    { name: "52w high", values: high, color: "var(--sf-color-muted)" },
  ]}
  range
  marker={last}
  markerLabel="Last"
/>
<DotPlot categories={days} series={[{ name: "PRs", values: prs }]} lollipop />
```

## Drawer

`import { Drawer } from "@tarassov-ch/swiss-function/drawer"`

A panel that slides in from the left, right, or bottom edge. Wraps Base UI's
Drawer (slide, swipe-to-dismiss, focus/a11y); **non-modal by default** so the page
stays interactive.

**Elements / Parts:** `Root`, `Trigger`, `Portal`, `Backdrop`, `Popup`,
`Viewport`, `Content`, `SwipeArea`, `Title`, `Description`, `Close`.

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `side` | `Root` | `"left" \| "right" \| "bottom"` | `"right"` | Edge to slide from (maps to Base UI `swipeDirection`). |
| `modal` | `Root` | `boolean \| "trap-focus"` | `false` | `true` adds a backdrop + focus trap. |
| `open` / `defaultOpen` / `onOpenChange` | `Root` | n/a | n/a | Base UI open-state API. |

Render a `Drawer.SwipeArea` (a grab rail pinned to the edge) **outside the
`Portal`** for an optional persistent handle that stays visible while closed and
reopens on swipe/drag. Panel size is set on `Drawer.Popup` (default 18u wide /
16u tall); put a `<Pane>` inside `Drawer.Content` for a header + scrollable body.

## Dropzone

`import { Dropzone } from "@tarassov-ch/swiss-function/dropzone"`

Drag-and-drop file zone (with click-to-browse) that surfaces chosen files and renders them as a removable list. Presentational only: the actual upload (network, progress) is the consumer's job; feed per-file state back via `fileStatus`. Extends `HTMLAttributes<HTMLDivElement>` (minus `onChange`).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `files` | `File[]` | n/a | Controlled list (pass with `onFilesChange`). |
| `defaultFiles` | `File[]` | `[]` | Uncontrolled initial list. |
| `onFilesChange` | `(files: File[]) => void` | n/a | Fired with the full list after drop / browse / remove. |
| `accept` | `string` | n/a | Forwarded to the native input (e.g. `"image/*,.pdf"`). |
| `multiple` | `boolean` | `true` | When `false`, a new pick replaces the list. |
| `disabled` | `boolean` | n/a | Disable the control. |
| `label` | `ReactNode` | `"Drop files here"` | Primary prompt. |
| `description` | `ReactNode` | `"or click to browse"` | Secondary line. |
| `icon` | `ReactNode` | `"⤓"` | Glyph above the label. |
| `showList` | `boolean` | `true` | Render the built-in removable file list. |
| `fileStatus` | `(file: File, index: number) => ReactNode` | n/a | Per-file trailing slot (progress/error). |

Files dedupe by name + size + lastModified. Drag-over and keyboard focus share the accent treatment.

## Explorer

`import { Explorer } from "@tarassov-ch/swiss-function/explorer"`

Virtualized tree grid (`Explorer<M>`) with drag-to-reorder, rename-in-place, and a context menu. It also carries the DataTable-style column affordances that fit a tree: **column sorting, filtering, resizing, reordering**, an empty state, and a dithered edge-fade. Fully controlled. Keyboard: arrows, Cmd/Ctrl+A, Delete, F2/Enter to edit.

Sorting reorders each folder's children in place (hierarchy preserved, like Finder); filtering keeps the path to every match and auto-expands it. Reorder drag is ignored while a sort is active.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `nodes` | `ExplorerNode<M>[]` | n/a | Root nodes; a node is a folder iff `children` is defined (even `[]`). |
| `columns` | `ExplorerColumn<M>[]` | n/a | First column becomes the tree column (chevron + indent + name). |
| `selectedIds` | `Set<string>` | `new Set()` | Controlled selection. |
| `onSelectionChange` | `(ids: Set<string>) => void` | n/a | Click / Shift-range / Ctrl-toggle / Cmd-A. |
| `expandedIds` | `Set<string>` | `new Set()` | Controlled expansion. |
| `onExpandedChange` | `(ids: Set<string>) => void` | n/a | Chevron click or Left/Right arrow. |
| `editingId` | `string \| null` | `null` | Controlled edit mode (one row at a time). |
| `onEditingChange` | `(id: string \| null) => void` | n/a | Double-click or F2/Enter. |
| `editable` | `boolean` | `false` | Enable context menu, DnD, rename, add, delete. Row drag is disabled while a `sort` is active (the visual order is the sort's, not the tree's). Row drag loads dnd-kit on demand: a row takes `data-draggable` once it can be dragged (see SfDndProvider → Loading). With a finger: a swipe scrolls the tree over any row, a finger that rests 250ms and then moves drags the row, and a long press (500ms) opens the context menu, on a row or on the empty part of the tree. |
| `onRename` | `(id, newName) => void` | n/a | Rename committed. |
| `onAdd` | `(parentId: string \| null, kind: "file" \| "folder") => void` | n/a | From context menu (null = root). |
| `onMove` | `(id, newParentId, beforeId?) => void` | n/a | Drag drop; `beforeId` for order, null = append. Append-to-root requires dropping inside the tree below the last row; releasing the drag outside the widget cancels. |
| `onExternalDrop` | `(drop: ExplorerExternalDrop) => void` | n/a | Under a shared `SfDndProvider`, fires when a foreign element is dropped onto a node: `{ active, overNode }`. See SfDndProvider. |
| `onDelete` | `(ids: string[]) => void` | n/a | Context menu or Delete/Backspace. |
| `resizableColumns` | `boolean` | `false` | Drag column borders to resize, the spreadsheet model as in DataTable: a drag changes the dragged column alone, the others keep their widths and the row's total width follows; the first resize freezes every column at its measured width. Widths are **raw px** (unlike DataTable's `--sf-unit` multiples). A column is never narrower than its title: the measured header floor (title, reserved sort arrow, funnel, padding) raises `minWidth` on every path and in the grid template, with or without resizing (issue #102). The gestures match DataTable's: a live drag with the width readout under the handle (`min` at the floor, where the cursor turns one-way and the wrapper keeps the resize cursor); a focused handle takes arrows (8px, Shift 24px), Page Up / Down (96px), Home (the floor), End / Enter / Space (auto-fit) and Escape (restore the width at focus), and announces `aria-valuemin` / `aria-valuemax` / `aria-valuetext`. Every resizable column has a trailing handle, the last one included. Arrows on a focused handle nudge 8px, Shift 24px (shared with DataTable); double-click auto-fits; the handle carries `aria-valuemin`/`aria-valuenow` like DataTable's. Composes with `columnFill` (the filler absorbs slack). |
| `columnWidths` / `defaultColumnWidths` | `Record<string, number>` | n/a | Controlled / initial px width overrides, keyed by column id. |
| `onColumnWidthsChange` | `(widths) => void` | n/a | Fires on resize; persist for sticky widths. |
| `reorderableColumns` | `boolean` | `false` | Drag metadata headers to reorder. The tree column stays pinned at index 0. Loads dnd-kit on demand. |
| `columnOrder` / `defaultColumnOrder` | `string[]` | n/a | Controlled / initial order, **non-tree column ids only** (the tree id is never included). |
| `onColumnOrderChange` | `(order) => void` | n/a | Fires on reorder. |
| `sort` / `defaultSort` | `ExplorerSort \| null` | `null` | `{ columnId, dir: "asc" \| "desc" }`. Header click cycles asc → desc → off. |
| `onSortChange` | `(sort) => void` | n/a | Fires on header click. |
| `sortFoldersFirst` | `boolean` | `true` | Keep folders above files within each sibling group when sorting. |
| `filterableColumns` | `boolean` | `false` | Show per-column filter funnels (checklist or numeric range, inferred from values). |
| `columnFilters` / `defaultColumnFilters` | `ColumnFiltersState` | `[]` | Controlled / initial filters (`{ id, value }[]`). |
| `onColumnFiltersChange` | `(filters) => void` | n/a | Fires on filter change. |
| `icon` | `(node) => ReactNode` | n/a | Override the per-node glyph. |
| `showHeader` | `boolean` | `true` | Column header row. |
| `empty` | `ReactNode` | `"No data"` | Shown when there are no rows (empty `nodes` or a filter pruned everything). |
| `columnShrink` | `"auto" \| "squeeze" \| "hold"` | `"auto"` | What the columns do when they don't fit the tree's width, as in DataTable. `"squeeze"`: every shrinkable column shrinks toward its minimum and the tree scrolls sideways only when the minimums don't fit. `"hold"`: every column keeps its width and the tree scrolls sideways as soon as they don't fit; the header follows the scroll. `"auto"`: squeeze for a mouse, hold where the primary pointer is a finger (the `--sf-table-column-hold` token). With `resizableColumns` every track is `minmax(max(floor, calc(preferred * var(--sf-column-hold))), preferred)`. Without it a numeric `width` is a fixed track and holds either way, and a column with no `width` (`1fr`) holds at 120px (the first one, the tree column, at 200px, so a name two levels down is not cut) and still fills the slack when there is room. A `width` written as a flexible track size (`"2fr"`, `"auto"`) has no length to hold and keeps squeezing. |
| `edgeFade` | `boolean \| { rows?, density? }` | follows `columnShrink` | Dithered fades at the scroll edges, as in DataTable. The bottom fade is off unless `edgeFade` is set. The trailing-edge fade, over the header and the rows, shows only while there is more to scroll that way; left unset it is on where the columns hold their width and off where they squeeze. `true` or an object turns both on, `false` both off. |
| `gridLines` | `boolean` | `false` | Spreadsheet look: every body cell draws its own right + bottom hairline (the same per-cell edge model as DataTable). |
| `headerSurface` | `"flat" \| "dish" \| "dome" \| "concave"` | `"flat"` | The face of the column-header keys (`lib/surface`), flat by default; the sorted header sits pressed. |
| `cellPadding` | `"xs" \| "sm" \| "md" \| "lg"` | `"md"` | Horizontal cell padding (the cell "margins"): 6 / 8 / 12 / 18px. Header + body. |
| `cellFontSize` | `"xs" \| "sm" \| "md" \| "lg"` | `"md"` | Cell text size: 12 / 13 / 14 / 16px. Header + body. Independent of `cellPadding`. |
| `columnFill` | `boolean \| { animated?, effect?, color?, density?, speed? }` | `false` | Dither filler right of fixed-width columns; a no-op when the last column already stretches (the default). |
| `rowHeight` | `number` | `--sf-table-row-height` | Px. Default: the token, as DataTable (25px compact, 36px comfortable). |
| `height` | `number \| string` | `"100%"` | Viewport height; number = px, string = CSS. |

**`ExplorerColumn<M>`** adds per-column: `minWidth` (px, resize floor, default 48, raised to the measured header floor), `resizable` (default true), `sortable`, `sortType` (`"string" \| "number" \| "date"`, inferred otherwise), `sortComparator` (full override), `filterable` (default true when filtering is on), and `filter` (`{ kind, options? }` to force the filter UI instead of inferring it).

## Field

`import { Field } from "@tarassov-ch/swiss-function/field"`

Compound form field with label, description, and error. Wraps Base UI's Field.

**Elements / Parts:** `Root`, `Label` (shows `*` when `required`), `Description`
(supplementary copy below the control, full-strength `--sf-color-fg`, never grey),
`Error` (in the danger colour; Base UI renders nothing when valid).

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `orientation` | `Root` | `"vertical" \| "horizontal"` | `"vertical"` | Stack vs side-by-side. |
| `required` | `Root` | `boolean` | `false` | Visual `*` on Label; add `required` to the control for HTML validation. |
| `hotkey` | `Root` | `string` | n/a | "Jump to this field" shortcut (issue #32). Shows the keys as small outline `Kbd` boxes in the label row, at its end (right after the label in the horizontal orientation), so they never lie over the control; uses the `Kbd` combo syntax, e.g. `"mod+e"`, or `"g u"` for a sequence. Tags the field with `data-hotkey`. Field binds **no key itself**: your app's central hotkey system handles the press and calls `focusFieldHotkey(combo)` (or focuses the control via your own ref). |

`Field.Description` and `Field.Error` wire to the control via `aria-describedby`. Write the description **right after the control it explains**.

`focusFieldHotkey(combo, root = document)` (also exported from the package root) is a pure helper for the "jump" side: it finds the `[data-hotkey="combo"]` field under `root`, focuses its first focusable control, and returns whether it did. Call it from your own shortcut layer. The library owns no keyboard listener.

## FieldLayout

`import { FieldLayout } from "@tarassov-ch/swiss-function/field-layout"`

Justified form rows of rigid / flexible / filler fields. A form is Sections; a Section is a `flex-wrap` container whose wrapped lines *are* the rows: each line justifies (fills the left padding to the right padding) because the flexible fields and fillers in it grow, and because it is flex-wrap (not grid auto-flow) fields keep **strict source order** and never migrate between lines. Narrowing the container simply carries fewer fields per line, a gradual collapse with no breakpoints, driven by the container, not the viewport. Layout is pure CSS; no ResizeObserver.

**Elements / Parts:** `FieldLayout` (Root: padding + section stacking), `FieldLayout.Section` (a justified `flex-wrap` group; hierarchy comes from the 2u/1u rhythm, no headings), `FieldLayout.Field` (label + control + optional hint), `FieldLayout.Filler` (absorbs slack).

Compose each intended row with at least one grower (a flexible field, a rigid field *with a hint*, or a `Filler`) so it can always justify.

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `padding` | `Root` | `number` | `1` | Padding around the sections, in `--sf-unit` multiples. |
| `kind` | `Field` | `"flexible" \| "rigid" \| "prose" \| "filler"` | `"flexible"` | `rigid` holds a whole-unit width; `flexible` flexes min 10u / basis 14u / max 36u; `prose` = basis 20u, grow 3, no max; `filler` absorbs slack. |
| `label` | `Field` | `ReactNode` | n/a | Rendered above the control and wired to it via `aria-labelledby` (so composite controls like `DatePicker` take the label as their accessible name instead of a placeholder). |
| `hint` | `Field` | `ReactNode` | n/a | Text beside the control (below it when narrow). Renders as the row's inner filler: it justifies a rigid control's line and wraps beneath last. |
| `width` | `Field` | `number` | `8` | Fixed width for `rigid`, in units. |
| `preferred` / `min` / `max` / `grow` | `Field` | `number` (`max`: `number \| false`) | per-kind | Override the kind's flex-basis / min / max / grow (all in units; `max={false}` = none). |
| `min` | `Filler` | `number` | `10` | Min inline size before it wraps away, in units. |

The **36u flexible ceiling** is deliberately above the widest row a field can end up alone in (its basis + gap + the next field's min), so a lone field still justifies instead of leaving dead space at the row's end; the genuinely-sparse case (a lone field on a wide screen) is composed with an explicit `Filler`.

A resizable control inside a `Field` (e.g. `TextEdit`, which paints at a half-unit-off height) is snapped to a whole-unit height on first paint and again after a drag settles.

## Flows

`import { Flows } from "@tarassov-ch/swiss-function/flows"`

Per-period fund-flow ribbon (issue #36): each period is a within-period waterfall: `open` → subscriptions (up) → redemptions (down) → performance (±) → fxEffect (±) → closing AUM, and the periods connect close→open into one continuous stepped AUM ribbon. The compact, candle-like read of how subscriptions, redemptions, performance and FX move a fund's AUM over time. Mixes in the shared `ChartScaffoldingProps` (frame/fullscreen/controls/zoom/annotations/labels/posture, issue #35). Extends `HTMLAttributes<HTMLDivElement>`.

`FlowPeriod = { x: number | string | Date; open: number; subscriptions?; redemptions?; performance?; fxEffect? }`. Subscriptions/redemptions are **magnitudes** (≥0) drawn up/down; performance/fxEffect are **signed**. Closing AUM is derived; omitted components draw no segment.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `periods` | `FlowPeriod[]` | n/a | One entry per period, chronological. Set each period's `open` to the previous period's closing AUM for a continuous ledger. |
| `yDomain` | `[number, number]` | auto-fit | AUM range (auto-fits across every open/close/step level). While zoomed, the value axis follows this extent. |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | px or CSS value. |
| `colors` | `FlowColors` | success/danger/primary/warning | Per-component fill overrides (`{ subscriptions?, redemptions?, performance?, fxEffect? }`). |
| `showConnectors` | `boolean` | `true` | Dashed ribbon connectors (open marker, step links, close→open). |
| `showLegend` | `boolean` | `true` | Legend of the components present. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. |
| `zoomable` | `boolean` | `false` | Interactive **value-axis (AUM) zoom**: x is per-period, so wheel/drag/`↑`/`↓`/`+`/`-`/`0` window the AUM axis; toolbar marquee zooms to a band. |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go **past** the data, as a multiple of the AUM span; `Infinity` = arbitrary. `1` stops at the data. Reset still returns to the data. |
| `onValueDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every AUM zoom/pan (`null` = full range). |
| `annotations` / `onAnnotationsChange` | `ChartAnnotation[]` / `(a) => void` | n/a | Data-anchored overlays (see Scatterplot); an `hline` is the natural reference level. `x` anchors to a fractional period index. The change handler (with `controls`) enables editing. |
| `controls` | `boolean` | `false` | On-chart toolbar (zoom + annotation tools). |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `renderTooltip` | `(datum: FlowTooltipDatum) => ReactNode` | default formatter | Receives the period, component, signed delta and resulting AUM level. |

For a single-total decomposition across categories (not per-period), use `BridgeChart`; for OHLC price bars, `CandlestickChart`.

## Form

`import { Form, FormField, FormError } from "@tarassov-ch/swiss-function/form"`

The layer above `Field` / `FieldLayout` (issue #49): form-level submit + validation wiring and error surfacing. Wraps Base UI's Form (consolidated per-field errors, native constraint validation) and our `Field`. **Headless about the validation library**: bring your own `resolver` (adapt Zod / Valibot / react-hook-form into the `(values) => errors` shape). Renders a `<form>`.

**Elements / Parts:** `Form` (Root: orchestration + vertical rhythm), `FormField` (binds one control to a named field; renders label + control + description + live error), `FormError` (a form-level message, a submit error not tied to any single field).

Validation runs in two tiers, and both feed the same error display:

- **Per-field**: `FormField`'s `validate` (and the browser's native constraints, e.g. `type="email"`, `required`) run per `validationMode`. Native constraint failures block submit *before* the resolver runs.
- **Whole-form**: `Form`'s `resolver` runs on submit once per-field validation passes; it's the place for cross-field checks (password confirmation, "at least one of…"). It gates `onSubmit`.

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `onSubmit` | `Form` | `(values) => void \| Promise<void>` | n/a | Called with the collected values (keyed by field `name`) only when per-field validation **and** the `resolver` pass. |
| `resolver` | `Form` | `(values) => FormValidationResult \| null \| Promise<…>` | n/a | Whole-form validation. Return `{ fields?, form? }` to block the submit (`fields` keyed by `name`, `form` = a form-level message), or a falsy value to let it through. Sync or async. |
| `errors` | `Form` | `Record<string, string \| string[]>` | n/a | Per-field errors supplied from outside (e.g. a server response), keyed by `name`. Merged with resolver output; each clears when its field changes. |
| `error` | `Form` | `ReactNode` | n/a | A controlled form-level message surfaced by `FormError`; takes precedence over the resolver's `form`. |
| `validationMode` | `Form` | `"onSubmit" \| "onBlur" \| "onChange"` | `"onSubmit"` | When per-field `validate` runs (Base UI passthrough; a `FormField`'s own `validationMode` overrides). |
| `name` | `FormField` | `string` | n/a | **Required.** Identifies the field on submit and keys its error. |
| `label` / `description` | `FormField` | `ReactNode` | n/a | Label above (or beside) the control; supplementary copy below it (full-strength `--sf-color-fg`). |
| `validate` | `FormField` | `(value, formValues) => string \| string[] \| null \| Promise<…>` | n/a | Per-field validation (Base UI Field signature). |
| `orientation` | `FormField` | `"vertical" \| "horizontal"` | `"vertical"` | Stack label above, or beside (for a `Switch` / `Checkbox` row). |
| `children` | `FormField` | `ReactNode` | n/a | The control, an `Input`, `DigitInput`, `DatePicker`, `Checkbox`, … |
| `children` | `FormError` | `ReactNode` | n/a | Overrides the message; omit to show the form-level message from the enclosing `Form`. Renders nothing when there's no message; carries `role="alert"`. |

**Composes with `FieldLayout`** for justified multi-column forms: wrap each `FormField` in a `FieldLayout.Field` cell: the layout owns the sizing, the `FormField` owns the label / control / error and the form binding.

```tsx
<Form
  resolver={(v) => (v.password === v.confirm ? null : { fields: { confirm: "Passwords don't match." } })}
  onSubmit={(values) => save(values)}
>
  <FormError />
  <FormField name="email" label="Email" validate={(v) => (String(v).includes("@") ? null : "Invalid email.")}>
    <Input />
  </FormField>
  <FormField name="password" label="Password"><Input type="password" /></FormField>
  <FormField name="confirm" label="Confirm"><Input type="password" /></FormField>
  <Button type="submit">Create account</Button>
</Form>
```

For a single labelled row without form-level orchestration, drop to `Field`; for the justified whole-form layout primitive, see `FieldLayout`.

## Fullscreen

`import { Fullscreen, FullscreenToggle } from "@tarassov-ch/swiss-function/fullscreen"`

Container that toggles into a fixed CSS viewport overlay (not OS fullscreen); Escape exits. `FullscreenToggle` is a reusable corner icon button.

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `expanded` | both | `boolean` | n/a | Controlled state. |
| `defaultExpanded` | `Fullscreen` | `boolean` | `false` | Uncontrolled initial state. |
| `onExpandedChange` | `Fullscreen` | `(expanded: boolean) => void` | n/a | Button click or Escape. |
| `onToggle` | `FullscreenToggle` | `() => void` | n/a | Button click. |
| `buttonPosition` / `position` | `Fullscreen` / `Toggle` | `"top-right" \| "top-left" \| "bottom-right" \| "bottom-left"` | `"top-right"` | Corner. |

## Graph

`import { Graph } from "@tarassov-ch/swiss-function/graph"`

Network graph (Sigma.js) with force/tree/org/radial/concentric/grid layouts and optional drag-to-connect editing. `layout="org"` + `nodeStyle="card"` is the org-chart mode: a tidy hierarchical layout spaced by real card sizes, with stacking strategies for horizontal space.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` | `GraphData` | n/a | `{ nodes, edges }` with arbitrary per-item data. |
| `layout` | `LayoutKind` | n/a | Controlled layout (animated transition on change). |
| `defaultLayout` | `"force" \| "tree" \| "org" \| "radial" \| "concentric" \| "grid"` | `"force"` | Uncontrolled initial layout. |
| `layoutOptions` | `GraphLayoutOptions` | n/a | Per-layout tuning (only the active layout's block is read); each field defaults to the size-derived value. `force` (`iterations` plus the full ForceAtlas2 settings: `gravity`, `scalingRatio`, `strongGravityMode`, `linLogMode`, `outboundAttractionDistribution`, `adjustSizes`, `edgeWeightInfluence`, `slowDown`, `barnesHutOptimize`, `barnesHutTheta`), `radial`/`concentric` (`scale`), `tree` (`rootId`/`direction`/`levelGap`), `grid` (`columns`), `org` (`rootId`/`direction`/`levelGap`/`nodeGap`/`stack`/`stackIndent` — gaps in absolute card px; `stack` is `"none"` (default) / `"leaves"` (leaf children as an indented vertical list under their parent, the org-chart IC list) / `{ depth: n }` (whole subtrees below that depth as nested lists) / `"auto"` (least stacking whose bounding box fits the container's aspect)). Force settings override `forceAtlas2.inferSettings` (which auto-tunes gravity/scalingRatio/BarnesHut by node count). Changing it re-runs the current layout. |
| `onLayoutChange` | `(next: LayoutKind) => void` | n/a | Layout changed (prop/toolbar/keyboard). |
| `nodeStyle` | `"disc" \| "card"` | `"disc"` | `"card"` renders rectangular org-chart cards: the node `label` (semibold) and optional `sublabel` (subtle) inside, a kind-coloured accent stripe on the leading edge, sized by measured text (72–224 card px). Cards bypass the 300-node label gate (density + on-screen-size culling still bound cost) and the whole card is the hover/click target. Under `layout="org"` card sizes reference graph positions, so cards keep exact proportion to the layout gaps at every zoom; under other layouts they keep Sigma's screen-referenced sizing. With cards every layout is spaced by the card boxes, so cards never overlap: `tree` is the tidy tree without stacking (parents centred over their children, elbow connectors; `layoutOptions.tree` sets root, direction and level gap), and `grid` / `radial` / `concentric` / `force` keep their shape, scaled until the boxes clear each other (the force layout then runs synchronously, without the worker settle). |
| `onNodeClick` / `onEdgeClick` | `(id: string) => void` | n/a | Clicks (edges clickable when `editable` or this is set). |
| `onSelectionChange` | `(id: string \| null) => void` | n/a | Selected node id (or `null`). The selected node gets a built-in persistent emphasis — accent fill + Sigma's highlight ring/label box — the node analogue of the selected-edge double stroke. |
| `selected` | `string \| null` | n/a | Controlled selected node id. When set, that node carries the emphasis and the component reflects the prop. Omit for uncontrolled selection (a node click selects, a stage click clears, both still reported via `onSelectionChange`). `null` selects nothing. |
| `selectedNodeVisual` | `NodeVisual` | n/a | Override the built-in selected-node emphasis. Each returned field (accent `color`, `size`, `label`) replaces that part of the default; omitted fields keep it. `renderNode` still supplies the base attributes underneath. |
| `highlightConnectionsOnHover` | `boolean` | `true` | On node hover, emphasize its incident edges (both directions) + neighbours and fade the rest, so a node's connections read at a glance. `false` keeps hover to just the label box. A selected node stays emphasized through the fade. |
| `onNodeHover` | `(id: string \| null) => void` | n/a | Pointer entered a node (`id`) or left it (`null`). Independent of `highlightConnectionsOnHover`. |
| `renderNode` / `renderEdge` | `(item) => NodeVisual \| EdgeVisual \| undefined` | n/a | Override visual attrs; omitted fields use defaults. `EdgeVisual.style` (`"solid" \| "dashed" \| "dotted"`) picks the line style per edge — dashed/dotted render through dash-capable WebGL programs on straight, arrow, and elbow edges alike (straight styled edges keep their arrowheads; hit targets stay continuous). The edge's first in-edge in data order marks its primary parent for the org layout, so later cross-link edges (e.g. dotted-line reporting) never re-home a node. |
| `edgeStateVisuals` | `{ selected?, incident?, faded?: EdgeVisual }` | n/a | Override the built-in per-state edge treatments: the `selected` edge and hover-`incident` edges default to accent color + doubled thickness, the `faded` rest to the fade color. Each field merges over that state's default (e.g. `{ incident: { style: "dashed" } }`). |
| `onNodeContextMenu` | `(id, event) => void` | n/a | Before right-click menu opens. |
| `contextMenuItems` | `(target: GraphMenuTarget) => GraphMenuItem[]` | n/a | Custom menu (`[]` suppresses). |
| `editable` | `boolean` | `false` | Connect-mode edge creation + deletion. |
| `onEdgeCreate` | `({ id, source, target }) => void` | n/a | Connect drag completed. |
| `onEdgeDelete` | `(id: string) => void` | n/a | Edge deleted (menu/keyboard). |
| `generateEdgeId` | `() => string` | `edge-UUID`/counter | Custom edge id. |
| `fullscreen` | `boolean` | `true` | Corner fullscreen toggle. |
| `defaultFullscreen` | `boolean` | `false` | Uncontrolled fullscreen. |
| `onFullscreenChange` | `(expanded) => void` | n/a | Maximized/restored. |
| `fill` | `boolean` | `false` | Fill parent height (parent must set height). |
| `frame` | `boolean` | `true` | Border + corner; false when nested in a frame. |

**Org layout** (`layout="org"`): a hand-rolled linear-time tidy pass
(Buchheim/Walker adapted to variable node widths) over a spanning forest —
directed edges define parentage (`manager → report`), extra parents/cycle
edges still render but don't nest, unreached nodes seed further trees laid
side by side. Ranks top-align; parents centre over their children's span.
Stacked groups leave the rank grid and list vertically (indented) under their
parent. `stack: "auto"` measures the drawable container and applies the least
stacking whose aspect fits (≤ 12 passes). A `data` change does not re-run the
layout (positions/camera are preserved, like every non-force layout);
re-trigger via `layoutOptions` or a layout switch. Under org + cards, edges
render as **orthogonal elbow connectors** (parent bottom → vertical drop →
horizontal bus → drop into the child's top; side-edge routing between
vertically overlapping boxes under `direction: "right"`), meeting the card
edges exactly; hover/click follow the elbow path. Other layouts keep straight
center-to-center edges.

**Scale gates** (automatic, from the live graph size): node/edge labels render
only up to 300 nodes (except card labels, see `nodeStyle`). Above 5,000 edges, edges are hidden while the camera is
moving (they reappear at rest) and arrowheads are dropped, edges render as
thickness-preserving quads when interactive (`editable` or `onEdgeClick`), else
as 1-device-pixel GL lines: thickness then ignores per-edge `size` *and* zoom,
and hover/selection emphasis degrades to color-only. Above 2,000 nodes the
`force` layout settles in a background worker, the graph is interactive at its
seed positions immediately and the layout streams in (one final snap instead
under `prefers-reduced-motion`).

**Elements / Parts:** `Graph.Controls` (zoom/fit/reset/layout/Connect toolbar;
`layouts` restricts which layouts the switcher offers, in the given order —
`layouts={[]}` removes the switcher entirely while zoom/fit/reset stay),
`Graph.Minimap` (viewport overlay).

## Grid

`import { Grid } from "@tarassov-ch/swiss-function/grid"`

CSS-Grid layout wrapper with unit-scaled templates/gaps and optional draggable track resizing.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `columns` | `number \| string \| (number \| string)[]` | n/a | `number` → `repeat(N, minmax(0, 1fr))`; `string` → raw template; `array` → joined tracks. |
| `minColumnWidth` | `number \| string` | n/a | As many equal columns as fit, none narrower than this (`number` → `--sf-unit` multiples), down to one column in a container narrower than it: `repeat(auto-fit, minmax(min(100%, W), 1fr))`. Reflows with the container, no breakpoint. Ignored when `columns` is set; `resizable` does not apply to such columns. |
| `rows` | `number \| string \| (number \| string)[]` | n/a | Same shape, for rows. |
| `areas` | `string[]` | n/a | `grid-template-areas` row strings. |
| `gap` / `columnGap` / `rowGap` | `number \| string` | n/a | `number` → `--sf-unit` multiples; `string` → raw CSS. |
| `flow` | `"row" \| "column" \| "dense" \| "row dense" \| "column dense"` | n/a | `grid-auto-flow`. |
| `autoColumns` / `autoRows` | `string` | n/a | `grid-auto-columns` / `-rows`. |
| `alignItems` / `justifyItems` / `alignContent` / `justifyContent` | `CSSProperties[...]` | n/a | Alignment. |
| `inline` | `boolean` | `false` | `inline-grid` instead of `grid`. |
| `resizable` | `boolean \| "columns" \| "rows" \| "both"` | `false` | Draggable track boundaries. |
| `minTrackSize` | `number` | `48` | Min track px during resize. |
| `onTrackSizesChange` | `(axis, sizes: number[]) => void` | n/a | Resize settled (drag end / key / double-click reset). |
| `render` | `RenderProp` | `<div />` | Base UI render prop. |

**Elements / Parts:** `Grid.Item` occupies cells via `area`, `col`/`row`, or
`colSpan`/`rowSpan`.

## GridOverlay

`import { GridOverlay } from "@tarassov-ch/swiss-function/grid-overlay"`

A development overlay that draws the unit grid over a region and names its cells, so a person and an agent can point at the same place: "the title belongs at 3:2", "the panel runs 5:1-12:16". Extends `HTMLAttributes<HTMLDivElement>`.

**Names.** A cell is one unit square (`--sf-unit`, so it follows the density: 20px compact, 24px comfortable). Rows and columns count from 1 at the top left of the covered region, row first: `3:2` is the third row, second column. A range is two cells joined by a hyphen, `3:2-5:10`, from the top-left cell to the bottom-right cell, both included. The region is the overlay's positioned container (give it `position: relative`), or the viewport with `fixed`.

**Layers.** A hairline at every cell edge, stronger every `major` cells; `row:col` at every major crossing; and a line in the accent at the body text's baseline in every unit line. The baseline is measured from the region's own face at the body size and leading, so it is where text sits, not an estimate. The cell under the pointer is outlined and named beside it. The layers are backgrounds, so they cost nothing however large the region; only the labels in view are rendered.

**Picking.** The overlay takes no pointer events, so the app works under it. The panel (bottom right) holds the layer toggles, the cell size (1, 2 or 4 units) and **Pick**: in pick mode a press names a cell and a drag a range, the name is copied to the clipboard and passed to `onPick`, and it stays outlined with its size in rows and columns. While picking, presses do not reach the app; Escape leaves pick mode.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `cell` | `number` | `1` | The cell size in units, to start with. |
| `major` | `number` | `5` | Cells between the stronger, labelled lines. |
| `layers` | `{ baseline?, cells?, labels? }` | all `true` | The layers shown to start with. |
| `fixed` | `boolean` | `false` | Cover the viewport instead of the positioned container. |
| `panel` | `boolean` | `true` | Show the panel. |
| `marks` | `string[]` | n/a | Places to outline by name (`"3:2"`, `"3:2-5:10"`), labelled with their names: how an agent shows what it means. A name that does not parse is skipped. |
| `onPick` | `(pick: GridPick) => void` | n/a | `{ range, text }` for a picked cell or range. |

The naming helpers are exported for tools of the host's own: `cellAt(x, y, size)`, `rangeOf(a, b)`, `formatCell`, `formatRange`, `parseRange(text)`, `rangeSize`, `rangeBox(range, size)`.

**In the story server.** `?grid` on any story shows the overlay over the story, its top left 1:1 (`?grid=2` for 2u cells); `&mark=3:2-5:10,7:1` outlines places; Alt+Shift+G toggles it. The parameters work with `&mode=preview`, so a screenshot can show the same names a person reads.

```tsx
<div style={{ position: "relative" }}>
  <App />
  {import.meta.env.DEV ? <GridOverlay fixed onPick={(p) => console.info(p.text)} /> : null}
</div>
```

## Heatmap

`import { Heatmap } from "@tarassov-ch/swiss-function/heatmap"`

2D heatmap of a gridded field `z = f(x,y)` (SVG filled cells) with an optional
marching-squares contour overlay. The flat, Swiss-friendly read of a 2-variable
field; reach for this before a 3D `Surface`. Shares the `GridData` shape
(`{ x: number[]; y: number[]; z: number[][] }`, `z[j][i]` at `x[i]`,`y[j]`) with
`Surface`. Mixes in the shared `ChartScaffoldingProps` (frame/fullscreen/controls/zoom/annotations/labels/posture, issue #35) plus `ChartSelectionProps` (`selectable` click-to-freeze selection + a pinned popover — see Scatterplot; the selected cell is outlined). Extends `HTMLAttributes<HTMLDivElement>` (minus `onChange`).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` | `GridData` | n/a | The gridded values. |
| `zDomain` | `[number, number]` | data min/max | Value range for the color ramp. |
| `colorScale` | `[string, string]` | primary tint → primary | `[low, high]` ramp colors (any CSS color / token). |
| `contours` | `number \| number[]` | n/a | Iso-line overlay: a level count, or explicit levels. |
| `showValues` | `boolean` | n/a | Print each cell's value on top of its colour (crisp-outlined for legibility). For coarse, table-like grids only; a dense grid is unreadable. |
| `valueFormat` | `(z: number, d: HeatmapDatum) => string` | `formatNumber(z)` | Format a cell value when `showValues`. |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 14)` | Plot height. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"full"` | Axis posture. Defaults to `"full"` (axes always shown, unlike the line/bar charts' `"hover"`) to preserve the heatmap's always-labelled read; `"minimal"` hides the tick axes, `"hover"` fades them in. |
| `zoomable` | `boolean` | `false` | Interactive **value-axis (y/row) zoom**: the grid is categorical, so wheel/drag/`↑`/`↓`/`+`/`-`/`0` window a vertical sub-range of rows (the cell SVG's viewBox clips to the band). |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go **past** the rows, as a multiple of the row span; `Infinity` = arbitrary. `1` stops at the data. Reset still returns to the data. |
| `onValueDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every row-axis zoom/pan (`null` = full range). |
| `annotations` | `ChartAnnotation[]` | n/a | Data-anchored overlays in a pixel-space layer stacked on the grid; `rect`/`text` fit a heatmap naturally. While editing, the overlay takes the pointer, so cell hover is suppressed. |
| `onAnnotationsChange` | `(annotations: ChartAnnotation[]) => void` | n/a | With `controls`, enables annotation editing. |
| `controls` | `boolean` | `false` | On-chart toolbar (zoom + annotation tools). |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `renderTooltip` | `(d: HeatmapDatum) => ReactNode` | x/y/z | Custom hover tooltip. |

## Histogram

`import { Histogram } from "@tarassov-ch/swiss-function/histogram"`

The distribution of one numeric variable: values binned on a nice-number
threshold ladder and drawn as flush bars, with an optional kernel density
curve and a cumulative (ECDF) mode. Several samples overlay on the same bins.
Built on the shared chart scaffolding (frame, fullscreen, controls, a zoomable
x axis, annotations, click-to-freeze selection, measured labels). Renders a
`<div>`; extends `HTMLAttributes<HTMLDivElement>` (minus `onChange`). Reach for
`BoxPlot` to compare distributions across categories, and `BarChart` for
categorical magnitudes.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` | `number[]` | n/a | One sample. Shorthand for a single series. Non-finite entries are ignored. |
| `series` | `HistogramSeries[]` | n/a | `{ name, data: number[], color? }[]`, overlaid on one shared set of bins with translucent fills. Supply explicit colours. |
| `bins` | `number \| number[]` | automatic | A bin count (a hint: edges snap to the nice-number ladder the axis ticks use, so the count comes out near the request) or explicit ascending thresholds (`k + 1` edges make `k` bins, irregular widths allowed). Automatic: Freedman-Diaconis, falling back to Sturges when the IQR is zero, capped at 200. |
| `domain` | `[number, number]` | data extent | Fixes the binned range with exactly `bins` uniform bins; values outside are dropped. |
| `normalize` | `"count" \| "percent" \| "density"` | `"count"` | The bar unit: raw counts, the share of the binned sample in percent, or a probability density (bar areas sum to 1, so irregular bins stay comparable). |
| `cumulative` | `boolean` | `false` | The running total as a step line (the ECDF) instead of bars, in the unit of `normalize`; hover and selection still work per bin. |
| `density` | `boolean \| { bandwidth?: number }` | `false` | A Gaussian kernel density curve scaled onto the bar unit. `true` picks the bandwidth by Silverman's rule of thumb. Large samples are pre-binned so the curve costs the same at 100k points. |
| `showValues` | `boolean` | `false` | Prints each bin's value above its bar where the label fits the bin. |
| `valueFormat` | `(value: number) => string` | compact | Formats x values: bin edges on the axis, the tooltip range, the annotation ruler. |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | px or CSS value. |
| `showLegend` | `boolean` | `true` when >1 series | Legend below the x axis. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. The Tufte modes label the bin edges themselves (thinned by measurement, first and last kept); full mode uses adaptive nice ticks and gridlines. |
| `zoomable` | `boolean` | `false` | Windows the x axis: wheel zooms at the cursor (plain wheel after a click), drag pans, double-click resets; arrows, `+`, `-`, `0` on the focused chart; an `aria-live` range readout; a corner Reset while zoomed. Off-window bins are not rendered. The y axis stays fixed to the full sample. |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go past the data, as a multiple of the x span; `Infinity` for arbitrary. |
| `onXDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every viewport change (`null` = reset). |
| `annotations` / `onAnnotationsChange` | `ChartAnnotation[]` / `(next) => void` | n/a | Data-anchored overlays (`hline`/`vline`/`line`/`rect`/`text`/`measure`), editable with `controls`. Same contract as Scatterplot. |
| `controls` / `fullscreen` / `frame` | `boolean` | `false` | The on-chart toolbar, the maximize toggle, the framed panel. |
| `onPointActivate` | `(datum: HistogramBinDatum) => void` | n/a | Click/Enter on a bin, the drill-down hook. |
| `renderTooltip` | `(datum: HistogramBinDatum) => ReactNode` | range, count, share | Custom tooltip. |
| `selectable` / `selection` / `defaultSelection` / `onSelectionChange` / `renderSelection` | `ChartSelectionProps<HistogramBinDatum>` | off | Click-to-freeze selection of one bin with an anchored popover that tracks zoom/pan. In cumulative mode the pin sits on the step's corner. |

`HistogramBinDatum` is `{ series, x0, x1, count, value, cumulative }`: the bin
range (`[x0, x1)`, closed on the last bin), its raw count, its height in the
chart unit, and the running total at `x1`.

The binning is one pass over the sample (uniform edges index in constant time,
explicit irregular edges by binary search), so 100k values bin within a frame.
The thresholds are shared across series, so overlaid histograms always align.
The `HistogramBin` shape and `HistogramNormalize` union are exported for
consumers that pre-bin on a server.

```tsx
<Histogram data={returns} xLabel="Daily return (%)" yLabel="Days" valueFormat={(v) => `${v.toFixed(1)}%`} />
<Histogram data={returns} bins={[-8, -4, -2, -1, 0, 1, 2, 4, 8]} normalize="density" />
<Histogram data={returns} density cumulative={false} scaffolding="full" />
<Histogram data={latencies} cumulative normalize="percent" yLabel="Requests at or below" />
<Histogram
  series={[
    { name: "Balanced", data: balanced, color: "var(--sf-color-primary)" },
    { name: "Growth", data: growth, color: "var(--sf-color-success)" },
  ]}
  bins={30}
  density
/>
<Histogram data={returns} bins={60} zoomable controls frame selectable scaffolding="full" />
```

## HorizonChart

`import { HorizonChart } from "@tarassov-ch/swiss-function/horizon-chart"`

Dozens of time series in dense rows, each folded into layered bands (Saito's
horizon graph, the form Heer, Kong and Agrawala found the most readable at
small heights). Every row folds its deviation from a baseline into `bands`
stacked layers, so a row of height h shows a range of `bands` times h: the
darker the fill, the larger the move. Values above the baseline fill in the
accent, values below in danger, either mirrored upward (default) or hung from
the row's ceiling (`mode="offset"`). One shared time axis at the bottom, a
crosshair that reads every row at the hovered x, a measured label column, an
optional column of the last visible value, and the shared 2D-chart
scaffolding: frame, fullscreen, controls, zoom on the time axis with the
calendar tick ladder and decimation, annotations, click-to-freeze selection.
Renders a `<div>`; extends `HTMLAttributes<HTMLDivElement>`. For a handful of
series on one shared value axis reach for `Scatterplot` with lines; this is
for the many.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `series` | `HorizonSeries[]` | n/a | `{ name, data: { x: number \| Date, y }[] }`, one row per series, top to bottom. Points in ascending x (an unsorted row is sorted on a copy). |
| `bands` | `number` | `3` | Layers a row folds its range into. |
| `mode` | `"mirror" \| "offset"` | `"mirror"` | Negative values flipped upward in the negative hue so both signs rise from the row's floor, or hung from the row's ceiling (Saito's original two-tone form). |
| `baseline` | `number \| "mean" \| "first"` | `0` | The value each row folds around: a number, the row's mean, or its first value. |
| `sharedScale` | `boolean` | `true` | One band range across rows (the largest deviation), so a taller fill means a larger move in any row. `false` gives every row its own range. |
| `domain` | `[number, number]` | n/a | Explicit band range for every row, read as the larger magnitude of its edges; overrides `sharedScale`. |
| `rowHeight` | `number` | 1.5 × `--sf-unit` | Row height in px. |
| `colors` | `{ positive?, negative? }` | accent / danger | The two hues. Band k mixes the hue toward the page background, from 55% for the first band to the full hue for the last, so the ramp is single-hue and reads in both themes. |
| `labels` | `"left" \| "overlay" \| "none"` | `"left"` | Row names: a measured column to the left (ellipsized past 8u, full text in a title), printed over the row's left edge with a background stroke, or hidden. |
| `showValues` | `boolean` | `false` | A mono column of the last visible value per row at the right. |
| `valueFormat` | `(value: number) => string` | Swiss, up to 2 decimals | Formats the value column and the tooltip values. |
| `height` | `number \| string` | rows + axis | When set, the rows scroll inside it and the axis stays. |
| `xLabel` / `yLabel` | `string` | n/a | The axis label under the chart; `yLabel` names the chart for assistive tech (there is no value axis). |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. Tufte modes tick one label per visible datum (thinned, first and last kept); full mode walks the calendar ladder (or adaptive numeric ticks) with vertical gridlines. |
| `zoomable` | `boolean` | `false` | Zoom the time axis: wheel at the cursor (plain wheel after a click; ctrl/⌘+wheel and pinch always), drag pans, double-click resets, `←`/`→` `+` `-` `0` on the focused chart, an `aria-live` range readout, a Reset button while zoomed. Rows past ~4 points per px decimate (min/max per pixel column). Band ranges come from the full data, so the bands hold still while zooming. |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go past the data, as a multiple of the x span. |
| `xDomain` | `[number, number] \| [Date, Date]` | data extent | Fixes the x range; with `zoomable`, the controlled visible window (pair with `onXDomainChange`). |
| `onXDomainChange` | `(domain \| null) => void` | n/a | Fires on every viewport change (`null` = reset). |
| `annotations` / `onAnnotationsChange` / `controls` | as Scatterplot | n/a | Data-anchored overlays and their editing toolbar. The annotation y coordinate is a **row index** (0 at the top edge of the first row, 1 at its bottom), since there is no shared value axis. |
| `fullscreen` / `frame` | `boolean` | `false` | The corner maximize toggle; the 1px framed panel. |
| `onPointActivate` | `(point: HorizonPoint) => void` | n/a | Click on the row under the pointer, or Enter / Space on a focused row (its last visible value): the drill-down hook. `HorizonPoint` is `{ x, y, series }`. |
| `renderTooltip` | `(hover: HorizonHover) => ReactNode` | x, then every row's name and value | `HorizonHover` is `{ x, rows: HorizonPoint[], active: HorizonPoint }`: every row's nearest datum at the hovered x and the row under the pointer. The default lists all rows up to 16, then only the active one. |
| `selectable` / `selection` / `defaultSelection` / `onSelectionChange` / `renderSelection` | `ChartSelectionProps<HorizonPoint>` | off | Click-to-freeze selection: the pinned datum gets an accent ring at its row centre and a popover that tracks it through zoom. `renderSelection` defaults to the tooltip body for that one row. |

With `controls`, the rows start two `--sf-unit` below the top of the plot so the toolbar sits in empty space above them instead of over the first row's left end; the label and value columns move with the rows, and a fixed `height` still scrolls them. The annotation y (a row index) counts from the first row's top edge either way.

Rows are focusable (`role="button"`) only when `onPointActivate` or `selectable`
is set. Hover re-renders bail out at the memoized band layer, so a crosshair
sweep over 60 rows stays cheap; the hairline row separators and gridlines snap
to the pixel grid, the band edges do not. The gridlines fade in on hover
(`scaffolding="hover"`) and respect `prefers-reduced-motion`.

```tsx
<HorizonChart series={dailyChanges} showValues valueFormat={(v) => `${v}%`} />
<HorizonChart series={prices} baseline="mean" bands={4} />
<HorizonChart series={sixtyRows} height={480} rowHeight={24} sharedScale={false} />
<HorizonChart
  series={dailyChanges}
  scaffolding="full"
  zoomable
  controls
  fullscreen
  frame
  annotations={annotations}
  onAnnotationsChange={setAnnotations}
/>
```

## Icon

`import { Icon, Check, ChevronDown /* … */ } from "@tarassov-ch/swiss-function/icon"`

A consistent, tree-shakeable icon set matched to the library's aesthetic (issue #51): a `16×16`, `currentColor`, **square-capped line** glyph on the `--sf-unit` grid: the Swiss/monospace posture, no fills, no colour, no emoji or mascot art. Each bundled icon is its **own named export** (`<Check />`, `<Search />`, …), so a consumer's bundler drops the ones they don't import.

**Open question resolved toward a bundled set** (not a wrapper over an external icon library): keeps the posture aligned and the dependency footprint zero, while `Icon` still renders any custom `16×16` path you pass as `children`.

`Icon` (the primitive) and every bundled icon accept:

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `number \| string` | `"1em"` | A **number** is a multiple of `--sf-unit` (on the grid); a string is any CSS length. The `1em` default makes an icon track the surrounding text: it lines up inside a `Button` or beside a label with no extra sizing. |
| `label` | `string` | n/a | Accessible name for a **standalone, meaningful** icon (`role="img"` + `<title>`). **Omit** it for a **decorative** icon next to text: it then renders `aria-hidden` (the default). |
| `strokeWidth` | `number` | `1.5` | Stroke weight in viewBox units (the library's glyph weight). |
| `children` | `ReactNode` | n/a | Path content for a **custom** icon on the `Icon` primitive; the bundled icons supply it. |

Plus any `SVGProps` (e.g. `color`, `className`) spread to the `<svg>`.

Bundled icons (`createIcon` builds more): chevrons (`ChevronUp/Down/Left/Right`, `ChevronsUpDown`), arrows (`ArrowUp/Down/Left/Right`), actions (`Check`, `X`, `Plus`, `Minus`, `Search`, `Trash`, `Pencil`, `Copy`, `Download`, `Upload`, `ExternalLink`, `Hamburger`, `MoreHorizontal`, `MoreVertical`, `Filter`, `Sliders`, `Refresh`), status (`Info`, `Warning`, `Circle`, `CircleCheck`, `CircleX`), files (`File`, `Folder`), visibility/security (`Eye`, `EyeOff`, `Lock`), time/people (`Calendar`, `Clock`, `User`, `Star`), theme (`Sun`, `Moon`), window chrome (`Expand`, `Collapse`, `Split`, `PopIn`), viewport controls (`ZoomIn`, `ZoomOut`, `Fit`, `Connect`), outline commands (`Indent`, `Outdent`, `Undo`, `Redo`, `Task`, `KeyboardHide`). `createIcon(displayName, pathContent)` builds a new tree-shakeable icon in the same posture. (The hamburger glyph is `Hamburger`, not `Menu`, to avoid colliding with the `Menu` component.)

### Pluggable icons

The bespoke set is the default, but a consumer can redirect the glyphs the library renders internally (a Dialog's close, a chart's zoom controls, a Picker chevron) to another set: Feather, Lucide, Tabler, or their own. The library takes no dependency on any icon package; a consumer who does nothing gets the bespoke set exactly as before.

The mechanism is a React context, `IconProvider`, that maps **slots** (semantic names the library commits to) to components. Internally every glyph is rendered through `<Glyph slot="…" fallback={<Bespoke>} />`, so the slot resolves to the provider's override if present, else the bespoke fallback (which stays a static import, so unused icons still tree-shake).

| Export | Kind | Notes |
| --- | --- | --- |
| `IconProvider` | component | `icons: IconOverrides`, `children`. Redirects glyphs for its subtree. Nested providers compose (the child wins per slot). |
| `iconAdapter` | function | `iconAdapter(External)` wraps an external-library icon (Feather/Lucide/Tabler) so it satisfies the icon contract: normalizes `size` to the `--sf-unit` grid, preserves the `label` → `role="img"` / decorative → `aria-hidden` a11y. Caps and stroke weight stay the external library's own. |
| `Glyph` | component | `slot`, `fallback`, plus `IconRenderProps`. The call-site form the library uses internally; also public for building parts in the library's vocabulary. |
| `useIcon` | hook | `useIcon(slot, fallback)` returns the resolved renderer. The primitive under `Glyph`. |
| `SF_ICON_SLOTS` / `IconSlot` | const / type | The slot vocabulary and its union type. |
| `IconOverrides` / `IconRenderer` / `IconRenderProps` | types | The override-map, renderer, and render-prop types. |

Slots: `chevronUp/Down/Left/Right`, `close`, `expand`, `collapse`, `split`, `popOut`, `popIn`, `zoomIn`, `zoomOut`, `fit`, `reset`, `connect`, `add`, `delete`, `search`, `check`, `menu`, `moreHorizontal`, `moreVertical`, `eye`, `eyeOff`, `lock`, `folder`, `file`, `eyedropper`, `fail`, `pending` (the run state of a step in a fan-out; `check` marks the done one), and the keys of the Outliner's touch toolbar: `indent`, `outdent`, `arrowUp`, `arrowDown`, `task`, `undo`, `redo`, `keyboardHide`. `SF_ICON_SLOTS` is **append-only**: adding a slot is additive (override maps are `Partial`, and each call site ships a fallback), so only renaming or removing one is a breaking change.

Swap the whole set, or a single slot (unmapped slots stay bespoke):

```tsx
import { IconProvider } from "@tarassov-ch/swiss-function";
import { iconAdapter } from "@tarassov-ch/swiss-function/icon";
import { ChevronDown, X, Plus, Trash2 } from "lucide-react";

<IconProvider
  icons={{
    chevronDown: iconAdapter(ChevronDown),
    close: iconAdapter(X),
    add: iconAdapter(Plus),
    delete: iconAdapter(Trash2),
  }}
>
  {app}
</IconProvider>;
```

External sets render `24×24`, round-cap, `strokeWidth 2` glyphs; `iconAdapter` normalizes only the box size, so a swapped-in set reads in its own posture (that is the point of swapping). Slot → Lucide / Feather / Tabler name mappings are yours to write from the slot list above.

## Input

`import { Input } from "@tarassov-ch/swiss-function/input"`

Text input wrapping Base UI's Input. Extends `HTMLAttributes<HTMLInputElement>` and Base UI Input props.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `inputSize` | `"sm" \| "md" \| "lg"` | `"md"` | Visual size. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | n/a | A cast below the field (`--sf-elevation-N`). Omitted, the field sits flush as a groove cut into the page (`--sf-groove`). |
| `surface` | `"flat" \| "concave"` (+ `"dish"` / `"dome"`) | `"flat"` | The floor of the slot (`lib/surface`); concave scoops it into the page. |
| `curve` | `number` | `1` | Amplitude of the face ramp as a multiple of `--sf-curve` (2 doubles it, 0 flattens). Sets `--sf-curve-scale` on the root. |

## Kbd

`import { Kbd } from "@tarassov-ch/swiss-function/kbd"`

Renders a keyboard shortcut as OS-aware keycaps, for labels, menus, tooltips. Extends `HTMLAttributes<HTMLSpanElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `combo` | `string` | n/a | Keys held together are `+`-separated, e.g. `"mod+shift+k"`, `"alt+enter"`. A space separates the steps of a sequence: `"g u"` is G, then U. |
| `variant` | `"keycap" \| "outline"` | `"keycap"` | `keycap` is the raised 3D key. `outline` is a flat ruled box per key, lower than a line of small text, for a label row or a dense list (`Field`'s `hotkey` uses it). |
| `mac` | `boolean` | auto | Force macOS rendering. Auto-detected from the browser otherwise; pass it for SSR/tests so output is deterministic. |
| `surface` | `"flat" \| "dish" \| "dome"` | `"dish"` | The face of each keycap (`lib/surface`). No effect on the outline variant. |
| `curve` | `number` | `1` | Amplitude of the face ramp as a multiple of `--sf-curve` (2 doubles it, 0 flattens). Sets `--sf-curve-scale` on the root. |

`mod` is the **primary modifier**: `⌘` on macOS, `Ctrl` elsewhere (its aliases `cmd`/`command`/`meta` follow suit, so a "cmd" shortcut never shows `⌘` off-Mac). Other modifiers: `ctrl` (`⌃`/Ctrl), `alt`/`opt` (`⌥`/Alt), `shift` (`⇧`/Shift). Named keys resolve to glyphs (`enter` → `↵`, `esc` → `Esc`, `tab` → `⇥`, `arrowup` → `↑`, …); single letters uppercase. On macOS the glyphs render adjacent (`⌘⇧K`); elsewhere modifiers join with `+` (`Ctrl + Shift + K`).

```tsx
<Kbd combo="mod+k" />            // ⌘K on macOS, Ctrl+K elsewhere
<Kbd combo="mod+shift+enter" />
```

## Knob

`import { Knob } from "@tarassov-ch/swiss-function/knob"`

A rotary control, the round sibling of `Slider`: a volume knob on a hi-fi front
panel. A machined cylinder (a domed cap over a knurled side wall, in the
material layer's one light) turns in a recessed sector well that holds the
accent value arc; ticks and labels are printed on the panel around it. Wraps
Base UI Slider for accessibility (`role="slider"` on the range input, the aria
value attributes, keyboard control, `Field` labelling, form submission) and
adds its own angular pointer model. Renders a `<div>` (`role="group"`); extends
`HTMLAttributes<HTMLDivElement>` (minus `color`/`defaultValue`). Drops into
`Field` for a labelled control. For a dragged value along a track reach for
`Slider`; for a typed number, `DigitInput` / `DigitInputMicro`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` / `defaultValue` | `number` | `min` | A single value (no range). |
| `onValueChange` | `(value: number) => void` | n/a | Fires live (drag / keyboard / wheel). |
| `onValueCommitted` | `(value: number) => void` | n/a | Fires once at the end of a drag and after a keyboard change. |
| `min` / `max` | `number` | `0` / `100` | Range. |
| `step` | `number` | `1` | Snap increment (the detents). |
| `largeStep` | `number` | `10` | PageUp/PageDown, Shift+Arrow, Shift+wheel. |
| `sweep` | `number` | `270` | Angular travel in degrees, centred on 12 o'clock (stops at 7 and 5 o'clock). `360` for a full turn. |
| `disabled` | `boolean` | `false` | Dims and blocks interaction. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Cap diameter on the unit grid: 1.5u / 2u / 3u. The cylinder's height and the arc width follow. |
| `diameter` | `number` | n/a | Explicit cap diameter in `--sf-unit` multiples; wins over `size`. |
| `tone` | `"neutral" \| "primary" \| "success" \| "warning" \| "danger"` | `"primary"` | Semantic accent of the value arc (mirrors Slider/Progress/Chip). |
| `color` | `string` | n/a | Explicit accent (any CSS colour / `--sf-*` token); wins over `tone`. |
| `fill` | `"color" \| "dither" \| "none"` | `"color"` | Solid, the house halftone dot field, or no arc (the pointer alone). |
| `fillOrigin` | `"start" \| "center"` | `"start"` | The arc grows from the left stop (a level) or from 12 o'clock (a bipolar control: balance, pan, tone). |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `2` | The knob's cast (`--sf-elevation-N`, drawn by the side wall). |
| `surface` | `"dome" \| "dish" \| "flat"` | `"dome"` | The face of the cap (`lib/surface`): crowned toward the light, scooped, or plain. |
| `curve` | `number` | `1.5` | Amplitude of the face ramp as a multiple of `--sf-curve`. A knob is taller than a key, so it reads at 1.5 by default. |
| `finish` | `"knurled" \| "plain"` | `"knurled"` | A knurled side wall and a spun cap, or a plain turned cylinder. |
| `marks` | `boolean \| Array<number \| { value, label }>` | n/a | Ticks around the dial: `true` = one per step (capped at 40), or explicit values / labels (labels sit outside the ticks). |
| `valueLabel` | `"hover" \| "always" \| "off"` | `"hover"` | The mono readout under the dial; hover, drag and keyboard focus reveal it. |
| `formatValue` | `(value: number) => ReactNode` | raw number | Formats the readout and tick labels. |
| `format` / `locale` | `Intl.NumberFormatOptions` / `Intl.LocalesArgument` | n/a | Intl formatting for the readout / aria text. |
| `drag` | `"rotate" \| "vertical"` | `"rotate"` | The value follows the pointer's angle around the dial, or a vertical drag turns it (up raises; 160px of travel covers the range; Shift for quarter speed). |
| `wheel` | `boolean` | `false` | Turn with the mouse wheel over the dial (Shift = `largeStep`). Opt-in, since it takes the wheel from the page. |
| `name` / `form` | `string` | n/a | Form integration (submits the value). |
| `aria-label` | `string` | n/a | Names the knob when it is not inside a `Field`. |

Keyboard: Arrow Up/Right raise by `step`, Arrow Down/Left lower, PageUp/PageDown
by `largeStep`, Home/End go to the stops. A drag past a stop holds at that stop
(the dead zone at the bottom is split in the middle); it never jumps across to
the other end. The pointer and the knurl turn with the value; the lit faces
stay fixed toward the light. Pressed is travel: while dragged the cap sinks 1px
along the light vector and the cast drops one step. Rotation never animates (an
instrument has no inertia); depth and the readout do, and respect
`prefers-reduced-motion`.

**Material:** the cap is `--sf-cap` (the page background) under the `surface`
ramp, with `--sf-edge-soft` at its rim and a hairline edge; the side wall sits
2 / 3 / 4px (by size) away from the light and carries `--sf-elevation-N`; the
well is a sector of `--sf-groove`; the pointer wears `--sf-engrave`. All of it
follows `--sf-light-x` / `-y`.

```tsx
<Knob defaultValue={6} min={0} max={10} marks valueLabel="always" aria-label="Volume" />
<Knob
  min={-50}
  max={50}
  fillOrigin="center"
  marks={[
    { value: -50, label: "L" },
    { value: 0, label: "0" },
    { value: 50, label: "R" },
  ]}
  aria-label="Balance"
/>
<Knob size="lg" fill="dither" tone="success" defaultValue={80} aria-label="Level" />
<Knob min={0} max={360} step={15} sweep={360} marks={[0, 90, 180, 270]} aria-label="Angle" />
<Knob drag="vertical" wheel defaultValue={45} aria-label="Gain" />
```

## LaunchButton

`import { LaunchButton } from "@tarassov-ch/swiss-function/launch-button"`

A guarded, missile-launch-style two-step control: a hinged protective lid over a recessed well holding the activation control. The guard must be flipped open (click, or Enter/Space) before the action can fire — a physical-feeling confirm for destructive or irreversible actions. Extends `HTMLAttributes<HTMLDivElement>` (except `onClick`, which is repurposed for the revealed control).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `mode` | `"button" \| "switch"` | `"button"` | `"button"`: open → press → `onClick` fires once → the guard snaps shut on its own. `"switch"`: an on/off armed state under the guard. |
| `onClick` | `(event) => void` | n/a | Button mode: fires once per open/press cycle. |
| `checked` / `defaultChecked` / `onCheckedChange` | `boolean` / `boolean` / `(checked) => void` | n/a / `false` / n/a | Switch mode: the armed state (controlled or uncontrolled). |
| `open` / `defaultOpen` / `onOpenChange` | `boolean` / `boolean` / `(open, reason) => void` | n/a / `false` / n/a | Guard state (controlled or uncontrolled). Reasons: `"toggle"`, `"escape"`, `"focus"`, `"pointer"`, `"fired"`. |
| `guardLabel` | `string` | n/a | Legend engraved on the lid (e.g. `"ARM"`); also names the guard for assistive tech (`"<guardLabel> guard"`). Omit → stripes only. |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Vertical is the fighter-panel column: in switch mode a bat-handle toggle lever (3D flip, danger tip when armed) between engraved ON/OFF marks, `children` as the panel legend below; in button mode a covered push-button column. |
| `children` | `ReactNode` | required | Action label on the revealed control (Button label / armed-switch label / vertical panel legend). |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Horizontal: tracks Button sizes, well block-size 1.5u / 2u / 2.5u. Vertical: sizes the column — minimum width 2u / 3u / 4u with the lever and legend scaled to match (`sm` is the narrow column). |
| `tone` | `"danger" \| "primary"` | `"danger"` | Danger: hazard-striped lid + danger action (the default; the component exists for destructive actions). Primary: plain lid, for deliberate but non-destructive actions. |
| `disabled` | `boolean` | `false` | Disables the guard and the covered control. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `2` | Resting depth of the lid — same scale as Box. |
| `surface` | `"flat" \| "dish" \| "dome"` | `"dish"` | The face of the lid plate (`lib/surface`). |
| `curve` | `number` | `1` | Amplitude of the face ramp as a multiple of `--sf-curve` (2 doubles it, 0 flattens). Sets `--sf-curve-scale` on the root. |

Behavior contract:

- **Button mode.** Escape and focus leaving the component close the guard **without firing**; after a fire the guard snaps shut on its own (reason `"fired"`). A keyboard open (Enter/Space on the guard) moves focus to the revealed control; Escape returns it to the guard.
- **Switch mode: the slam.** While checked, the open lid is the status display — blur never closes it and never changes state. Closing the guard (clicking the raised lid, or Escape) while checked **forces the switch off first**, like the physical guard it emulates. With controlled `checked`, the slam emits `onCheckedChange(false)`; a consumer who ignores it gets a closed guard rendered over a checked switch.
- The covered well is `inert`, so assistive tech can never reach a control a sighted user would have to uncover.
- The open lid changes no layout: it flips up over the top hinge and rests as a slim strip projected above the component's top edge (an ancestor with `overflow: hidden` will clip it).

```tsx
<LaunchButton guardLabel="ARM" onClick={launchMissile}>Launch</LaunchButton>
<LaunchButton mode="switch" guardLabel="ARM" checked={armed} onCheckedChange={setArmed}>
  Autopilot override
</LaunchButton>
```

## Login

`import { Login } from "@tarassov-ch/swiss-function/login"`

A compact, terminal-styled sign-in panel: a dithered title bar, an identifier and
a password field (monospace with the DOS block caret, plus a mono show/hide
toggle), a terminal error line, and slots for a footer and for other auth
methods. Self-contained: it holds the field state and reports the values on
submit; the authentication, and the `loading`/`error` it drives, is yours. It
renders a `<form>`, so Enter submits and the browser password manager works.
There is no separate password primitive; a plain password field is `<Input
type="password" />`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `onSubmit` | `(c: { identifier, password }) => void` | n/a | Called with the typed credentials on submit. Drive `loading`/`error` from the result. |
| `title` | `ReactNode` | `"Sign in"` | Text in the dithered title bar. |
| `identifierLabel` | `ReactNode` | `"User"` | Label for the first field. |
| `identifierType` | `"text" \| "email"` | `"text"` | `"email"` sets the email keyboard, validation, and autocomplete. |
| `passwordLabel` | `ReactNode` | `"Password"` | Label for the password field. |
| `submitLabel` | `ReactNode` | `"Sign in"` | Submit button label. |
| `error` | `ReactNode` | n/a | A failed-sign-in message, shown as a terminal error line (`role="alert"`). |
| `loading` | `boolean` | `false` | Disables the fields and shows a spinner in the button while you authenticate. |
| `footer` | `ReactNode` | n/a | Slot below the form for links (e.g. "forgot password"). |
| `alternatives` | `ReactNode` | n/a | Slot for other auth methods (passkey, SSO), rendered below a dithered "or" divider. You supply the buttons. |

```tsx
<Login
  identifierLabel="Email"
  identifierType="email"
  loading={pending}
  error={error}
  onSubmit={async ({ identifier, password }) => {
    setPending(true);
    setError(await signIn(identifier, password));
    setPending(false);
  }}
  footer={<a href="/reset">Forgot password?</a>}
  alternatives={<Button variant="secondary">Continue with a passkey</Button>}
/>
```

## Map

`import { Map } from "@tarassov-ch/swiss-function/map"`

Geographic map (MapLibre GL JS) with a token-tinted vector basemap and declarative
point / area / vector overlays.

Like every component, it needs the library tokens at app root:

```ts
import "@tarassov-ch/swiss-function/tokens.css";
```

With Vite, leave `maplibre-gl` out of the dev pre-bundle (`optimizeDeps: { exclude: ["maplibre-gl"] }`): version 6 loads its worker from a file next to its own module, which the pre-bundle moves away, and the map then stays blank in dev.

MapLibre's own stylesheet (`maplibre-gl/dist/maplibre-gl.css`) is **required** for
the map to lay out; without it the GL canvas escapes its container and grows
unbounded. The `Map` module imports it itself (resolved against your installed
`maplibre-gl` peer dependency), so you don't import it separately.

All coordinates are **GeoJSON `[longitude, latitude]`**, not the spoken "lat,
lng". Tile attribution is a license requirement and stays visible.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `center` | `[lng, lat]` | `[0, 20]` | Initial camera center. |
| `zoom` | `number` | `1` | Initial zoom (0 world … ~22 building). |
| `bounds` | `[[lng,lat],[lng,lat]]` | n/a | Fit on mount (wins over center/zoom); re-fits on change. |
| `basemap` | `"minimal" \| "street" \| "terrain"` | n/a | Controlled basemap preset. |
| `defaultBasemap` | `Basemap` | `"minimal"` | Uncontrolled initial basemap. |
| `onBasemapChange` | `(next: Basemap) => void` | n/a | Basemap changed (prop/toolbar/`setBasemap`). |
| `styleUrl` | `string \| StyleSpecification` | n/a | Override basemap entirely (self-hosted/keyed tiles). |
| `points` | `MapPoint[]` | n/a | Circle markers: `{ at, radius?, color?, label?, data? }`. |
| `areas` | `MapArea[]` | n/a | Polygons: `{ polygon, strokeColor?, strokeWidth?, fillOpacity?, … }`. |
| `vectors` | `MapVector[]` | n/a | Poly-lines: `{ path, width?, arrow?, dashed?, color?, label? }`. |
| `geojson` | `FeatureCollection` | n/a | Power-user path; token-tinted defaults. |
| `height` | `number \| string` | n/a | Fixed height (number → px). Ignored when `fill`. |
| `fill` | `boolean` | `false` | Fill parent height (parent must set one). |
| `frame` | `boolean` | `true` | Border + corner; false when nested in a frame. |
| `fullscreen` | `boolean` | `true` | Corner fullscreen toggle. |
| `interactive` | `boolean` | `true` | Pan/zoom/rotate; `false` for a static map. |
| `onFeatureClick` | `(hit: MapFeatureHit) => void` | n/a | Click on a point/area/vector. |
| `renderTooltip` | `(hit: MapFeatureHit) => ReactNode` | label | Custom hover tooltip (`null` = none). |

Basemap notes: `minimal` (the default) is a restrained vector style colored from
`--sf-*` tokens and re-tinted on dark-mode switch; `street` and `terrain` are
richer, intentionally off-aesthetic opt-ins backed by free no-key providers
(OpenFreeMap, Mapterhorn DEM), best-effort, no SLA. WebGL is required; without it
the map renders a `NonIdealState` fallback.

**Elements / Parts:** `Map.Controls` (zoom/fit/reset/basemap toolbar),
`Map.Minimap` (overview inset, a second WebGL context; use deliberately).

## Marimekko

`import { Marimekko } from "@tarassov-ch/swiss-function/marimekko"`

A Marimekko (mosaic) chart: 100% stacked columns whose widths carry a second measure, so two part-to-whole readings share one panel (market share by segment within regions that are sized by revenue). Each column is a stack of one segment per series; its width is its share of the width measure, its segments the shares of its own total. Series fill with a neutral ramp of the ink or the house halftone at stepped densities, never a rainbow, and a per-series `color` wins. Segment labels are measured and print only where they fit; category labels are confined to their column, ellipsized with the full text in a `title`, and dropped when fewer than three characters survive (the first and last always stay). Mixes in the shared `ChartScaffoldingProps` (frame / fullscreen / controls / annotations / labels / posture, issue #35) and `ChartSelectionProps` (click-to-freeze selection with a pinned popover). The value axis zooms only when the stacks are not normalized. Extends `HTMLAttributes<HTMLDivElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `categories` | `string[]` | n/a | The columns (rows when horizontal). |
| `series` | `MarimekkoSeries[]` | n/a | `{ name, values, color? }`; one segment per series per column. Values below zero, missing or not finite count as zero. |
| `widthBy` | `"total" \| number[]` | `"total"` | Column widths from each column's total, or from an explicit measure parallel to `categories`. |
| `normalize` | `boolean` | `true` | Stack every column to 100%. `false` keeps the values' units: a variable-width stacked bar chart whose value axis can zoom. |
| `orientation` | `"vertical" \| "horizontal"` | `"vertical"` | Columns along x, or rows down the side with the stacks running left to right. |
| `gap` | `number` | `1` | Page px between columns. |
| `fill` | `"ramp" \| "dither"` | `"ramp"` | How the default series fills step: the ink mixed into the page (first series darkest), or the halftone at falling dot densities. |
| `showValues` | `boolean \| "percent" \| "value" \| "both"` | `true` | Segment labels where they fit. `true` is the share when normalized and the value otherwise; `"both"` prints the share and the value together, falling back to the share alone. |
| `valueFormat` | `(value: number) => string` | compact / Swiss | Formats printed values: compact (`1.2k`) on the chart, Swiss typography (`1'234`) in the tooltip; one formatter given here is used for both. |
| `columnLabels` | `"name" \| "name+share" \| "none"` | `"name"` | The category label under (beside) each column, optionally with the column's share of the width axis. |
| `valueDomain` | `[number, number]` | auto | Value-axis range when not normalized; zero anchored to the tallest column when omitted. |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | px or CSS value. |
| `showLegend` | `boolean` | `true` | Series legend below the chart. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. The value axis (percent or units) fades in on hover; the segment labels are the numbers at rest. |
| `zoomable` | `boolean` | `false` | Value-axis zoom (wheel / drag / keyboard / marquee) **only with `normalize={false}`**; a normalized chart has nothing to window and ignores it. |
| `zoomOutLimit` | `number` | `1` | Zoom-out past the data as a multiple of the span; `Infinity` = arbitrary. |
| `onValueDomainChange` | `(domain: [number, number] \| null) => void` | n/a | Fires on every value-axis zoom / pan (`null` = full range). |
| `annotations` | `ChartAnnotation[]` | n/a | Data-anchored overlays. Vertical: `x` is a fractional column index (piecewise over the column widths), `y` the value (0..1 when normalized). Horizontal: the roles swap. |
| `onAnnotationsChange` | `(annotations: ChartAnnotation[]) => void` | n/a | With `controls`, enables annotation editing. |
| `controls` | `boolean` | `false` | On-chart toolbar: the zoom cluster (when zoomable) and the annotation tools (when editable). |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `selectable` / `selection` / `defaultSelection` / `onSelectionChange` / `renderSelection` | `ChartSelectionProps<MarimekkoDatum>` | off | Click a segment to pin a popover that tracks it through resize; the pinned segment wears an accent ring. |
| `onPointActivate` | `(datum: MarimekkoDatum) => void` | n/a | Click / Enter on a segment, the drill-down hook. |
| `renderTooltip` | `(datum: MarimekkoDatum) => ReactNode` | category, series and value, share of column and of total | Custom tooltip. |

`MarimekkoDatum` is `{ category, series, value, share, total, width }`: the segment's share of its column, of the grand total, and the column's share of the width axis.

```tsx
<Marimekko
  categories={["North America", "Europe", "Asia Pacific"]}
  series={[
    { name: "Enterprise", values: [420, 310, 260] },
    { name: "Mid-market", values: [260, 240, 210] },
    { name: "SMB", values: [180, 170, 240] },
  ]}
  xLabel="Region, sized by revenue"
  yLabel="Share of revenue"
/>
<Marimekko categories={regions} series={segments} widthBy={addressableMarket} columnLabels="name+share" />
<Marimekko categories={regions} series={segments} normalize={false} zoomable controls scaffolding="full" />
<Marimekko categories={regions} series={segments} orientation="horizontal" fill="dither" height={320} />
```

## Markdown

`import { Markdown } from "@tarassov-ch/swiss-function/markdown"`

Rendered Markdown (react-markdown + GFM) with optional double-click edit mode and an inline variant.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `string` | n/a | Markdown source. |
| `editable` | `boolean` | `false` | Double-click to edit. |
| `onChange` | `(next: string) => void` | n/a | Commit (blur or Cmd/Ctrl+Enter). |
| `placeholder` | `string` | `"Nothing here yet."` | Shown when empty and not editing. |
| `editRows` | `number` | `4` | Min textarea rows when editing. |
| `preprocess` | `(source: string) => string` | n/a | Transform source before parse (render mode only). |
| `components` | `ReactMarkdown["components"]` | n/a | Override renderers. |
| `urlTransform` | `ReactMarkdown["urlTransform"]` | n/a | Custom URL sanitization. |
| `remarkPlugins` | `ReactMarkdown["remarkPlugins"]` | n/a | Further remark plugins, run after remark-gfm: a syntax extension that needs the parsed tree (the Outliner's highlights use it). Pass a stable array (module scope or a memo); a new array re-parses on every render. |
| `inline` | `boolean` | `false` | `<span>` wrappers, flattened paragraphs; editing unsupported. |
| `measured` | `boolean` | `false` | Cap prose to `--sf-measure`. `<Prose>` sets this. |
| `variant` | `"prose" \| "terminal"` | `"prose"` | The reading. `"prose"` is the document: the sans face, sized headings, boxed code. `"terminal"` is markdown as a terminal renders it, which `Chat` uses for a reply: one size on the unit grid, monospace by default (`--sf-prose-font` sets the text face and `--sf-prose-code-font` the code face; Chat sets both from its `fonts`) with one blank line between blocks; h1 bold and underlined, h2 bold, deeper headings keep their `###`; inline code in the accent with no box; a fenced block keeps its fences (the language after the opening one, from `data-lang` on the `pre`; `--sf-prose-code-fence: none` on any ancestor drops them), takes two cells of indent (`--sf-prose-code-indent`) and no box, is followed by the paragraph spacing (`--sf-prose-code-after` sets it, and also keeps it where the block ends the text), and its code is highlighted when the fence names a language this reading knows (see below); `-` bullets; a quote behind a 1px rule, italic; a rule as one line with a stroke through it; tables ruled around every cell, one line per row, scrolling inside themselves when wider than the text. The last block carries no trailing margin. |

### Code in the terminal reading

A fenced block whose language the terminal reading knows is highlighted as
CodeEditor's default `primary` theme sets code: keywords in the one accent
(`--sf-color-code-accent`), the names of functions and types bold, strings
italic, comments and punctuation a step back (`--sf-color-code-comment`,
`--sf-color-code-punctuation`). A `diff` (or `patch`) marks added lines in the
success colour, removed lines in the danger colour and its headers muted. The
text is unchanged, so a copy is the code as written.

The highlighter is small and reads surface rules (comments, strings, keywords,
a name before `(`, capitalised and built-in type names); it parses no grammar,
so it is for reading code in a reply, and a `CodeEditor` with the host's
language is the place to edit it. It knows JavaScript and TypeScript, Rust, Go,
the C family (C, C++, C#, Java, Kotlin, Scala, Swift, Dart, PHP, Zig), Python,
Ruby, shell, SQL (any case), JSON, YAML and TOML, and CSS, under the fence names
models write (`ts`, `tsx`, `py`, `sh`, `bash`, `psql`, `yml`, …). A fence with no
language, or one it does not know (`text`, `console`), stays plain: that is
usually output, where a guess would colour the wrong things. A block the
streaming reveal is still writing stays plain until its text has landed.

### Text links

Every text link the library renders (Markdown, and through it Prose, Chat,
StreamingTerminalText, Notebook prose and the Outliner) is styled from link
tokens, the text and the decoration apart (issue #109). None is declared in
`tokens.css`: each is read at the link with its default as the fallback, so
a token set on any ancestor (`:root`, a panel, a theme scope) applies below
it. By default a link is set in the text colour around it, under a thin
accent rule; hover thickens the rule.

| Token | Sets | Default |
| --- | --- | --- |
| `--sf-link-color` | Text colour | `currentColor` (the text around the link) |
| `--sf-link-font-weight` | Weight | inherited |
| `--sf-link-font-style` | Style | inherited |
| `--sf-link-decoration-line` | `underline`, `none`, `overline`, `line-through` | `underline` |
| `--sf-link-decoration-style` | `solid`, `dotted`, `dashed`, `wavy`, `double` | `solid` |
| `--sf-link-decoration-color` | Decoration colour | `--sf-color-primary` |
| `--sf-link-decoration-thickness` | Rule weight | `1px` |
| `--sf-link-underline-offset` | Gap under the baseline | `0.2em` |
| `--sf-link-hover-color` | Text colour on hover | the rest colour |
| `--sf-link-hover-decoration-color` | Decoration colour on hover | the rest colour |
| `--sf-link-hover-decoration-thickness` | Rule weight on hover | the rest weight + 1px |

Three kinds read their own set, `--sf-link-<kind>-<property>` with each
property above (`--sf-link-tag-color`, `--sf-link-external-hover-color`, …),
which falls back to the base token; a kind's hover falls back to the base
hover, then to the kind's rest value.

| Kind | Which links | Default |
| --- | --- | --- |
| `wiki` | The Outliner's `[[wiki links]]` | As the base. |
| `tag` | The Outliner's `#tags` | Accent text, no decoration (`--sf-link-tag-decoration-line: none`); `--sf-color-primary-hover` on hover. |
| `external` | A link whose `href` starts with `http:`, `https:` or `mailto:` | As the base, followed by a `↗` marker in the link's face and colour. `--sf-link-external-marker` sets the marker's text; `none` hides it. |

A focused link shows the library's focus ring. Inside an Outliner highlight a
link stays in the ink, its rule too, whatever the tokens say: the accent reads
2.5:1 on a dark mark.

```css
/* Accent links with a dotted rule, and no marker on external links. */
:root {
  --sf-link-color: var(--sf-color-primary);
  --sf-link-decoration-style: dotted;
  --sf-link-decoration-color: currentColor;
  --sf-link-external-marker: none;
}
```

## Menu

`import { Menu } from "@tarassov-ch/swiss-function/menu"`

Dropdown menu wrapping Base UI's Menu. Parts forward all Base UI props.

**Elements / Parts:** `Root`, `Trigger`, `Portal`, `Positioner`, `Popup`, `Item`,
`Separator`, `Group`, `GroupLabel`, `SubmenuRoot`, `SubmenuTrigger`.

A submenu is a `SubmenuRoot` in a popup, holding a `SubmenuTrigger` (an item
with a mark at its end, which opens the submenu on hover, a press or →) and
the same `Portal` / `Positioner` / `Popup` tree as the menu:

```tsx
<Menu.Popup>
  <Menu.Item>Edit</Menu.Item>
  <Menu.SubmenuRoot>
    <Menu.SubmenuTrigger>Turn into</Menu.SubmenuTrigger>
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup>
          <Menu.Item>Heading 1</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.SubmenuRoot>
</Menu.Popup>
```

`Popup` adds `returnFocus` (`boolean`, default `true`): whether to move focus back
to the trigger when the menu closes. Set `false` to leave focus where it is, so a
custom hotkey layer isn't disturbed and a stray Space/Enter doesn't reopen the
trigger. Maps to Base UI `finalFocus` (pass that directly for a specific target).

## ContextMenu

`import { ContextMenu } from "@tarassov-ch/swiss-function/context-menu"`

Right-click (context) menu wrapping Base UI's ContextMenu. Reuses every `Menu`
part and its styling verbatim; only `Root`/`Trigger` differ. `ContextMenu.Trigger`
renders the region that opens the menu on right-click (rather than a button that
opens it on click). Parts forward all Base UI props.

**Elements / Parts:** `Root`, `Trigger`, `Portal`, `Positioner`, `Popup`, `Item`,
`Separator`, `Group`, `GroupLabel`, `SubmenuRoot`, `SubmenuTrigger`.

## MenuBar

`import { MenuBar } from "@tarassov-ch/swiss-function/menu-bar"`

Application menu bar (`role="menubar"`, top or bottom edge) wrapping Base UI's
Menubar/Menu: menu triggers open dropdowns with shortcuts and nested submenus,
plus `Logo`/`Search` slots. It can **also** host in-place controls (`Control`).
Two opt-in responsive modes (both container-width via `ResizeObserver`, so they
work in sidebars/split panes): `collapse="all"` folds the whole bar (menus and
controls) behind one hamburger (☰) `Popover` when narrower than `collapseAt`;
`collapse="items"` folds items **progressively** into a ⋯ overflow menu from the
trailing edge, keeping as many inline as fit (only `Logo` pinned). Default is no
collapse. **Not** a Cmd-K command palette.

**Elements / Parts:** `Root` (bar container), `Menu`, `Trigger` (full-width row in
the collapsed panel), `Content` (portal + Box popup, elevation 3), `Item`,
`Separator` (a menu separator inside `Content`; a bar rule when placed directly in
the bar), `Submenu`, `SubmenuTrigger`, `SubmenuContent`, `Logo` (persistent left
slot), `Search` (right-aligned, wraps `Input` size `sm`, half a unit after the last
item; `fill` stretches it across the bar's remaining room), `Control` (generic in-place
control slot, you supply the `Button`/`Switch`/`Input`/…), `Spacer` (pushes
following row items right; no-op in the panel).

`MenuBar.Content` adds `returnFocus` (`boolean`, default `true`): whether to move
focus back to the trigger when the menu closes. Set `false` to leave focus where
it is, so a custom hotkey layer isn't disturbed and a stray Space/Enter doesn't
reopen the trigger. Maps to Base UI `finalFocus`.

`MenuBar.Root` props (extends Base UI `Menubar` props):

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `position` | `"top" \| "bottom"` | `"top"` | Edge with the hairline; flips menu open direction. |
| `transparent` | `boolean` | `false` | No fill, no edge rule and no inline padding of its own, for a bar set into another surface (a drawer header, a toolbar) whose colour shows through and whose gap is the spacing. Implies `bordered={false}`. |
| `bordered` | `boolean` | `true` | Draw the hairline on the `position` edge. Set `false` when the bar already sits inside a bordered surface. |
| `collapse` | `"none" \| "all" \| "items"` | `collapseAt ? "all" : "none"` | Responsive mode. `"all"` folds the whole bar behind one ☰ at `collapseAt`; `"items"` folds items progressively into a ⋯ overflow menu from the trailing edge (only `Logo` pinned; `collapseAt`/`menuAlign` ignored). |
| `collapseAt` | `number \| string` | n/a | Threshold for `collapse="all"`. `number` → `--sf-unit` multiples; `string` → any CSS length. |
| `gap` | `number \| string` | `0` | Gap between bar items; `number` → `--sf-unit` multiples. |
| `menuAlign` | `"start" \| "end"` | `"end"` | (`collapse="all"` only) Side the collapsed ☰ trigger sits on. `"start"` keeps it next to the `Logo`. |
| `menuLabel` | `string` | `"Menu"` | Accessible name for the icon-only collapsed trigger. |
| `menuIcon` | `ReactNode` | inline ☰ | Override the hamburger glyph. |

Other parts: `Item` takes `shortcut?: string` (right-aligned hint, mirrored to
`aria-keyshortcuts`); `Control` takes `label?: ReactNode` (shown beside the control
in the collapsed panel; omit for self-describing controls).

```tsx
<MenuBar.Root collapseAt={48} gap={0.5}>
  <MenuBar.Logo>Editor</MenuBar.Logo>
  <MenuBar.Menu>
    <MenuBar.Trigger>File</MenuBar.Trigger>
    <MenuBar.Content>
      <MenuBar.Item shortcut="⌘S" onClick={save}>Save</MenuBar.Item>
    </MenuBar.Content>
  </MenuBar.Menu>
  <MenuBar.Separator />
  <MenuBar.Control label="Wrap"><Switch checked={wrap} onCheckedChange={setWrap} /></MenuBar.Control>
  <MenuBar.Spacer />
  <MenuBar.Control><Button variant="danger" size="sm">Delete</Button></MenuBar.Control>
</MenuBar.Root>
```

## Minimap

`import { Minimap } from "@tarassov-ch/swiss-function/minimap"`

A scroll-overview rail beside a component-owned scroll container, in the manner
of the VS Code minimap but built from **structural markers**, not a scaled
content clone. `block` markers are thin dither rules (the density read);
`header` markers render their text as truncated, level-indented, clickable
labels with active tracking (`aria-current`). The viewport indicator is the
**honestly proportional band** of the document currently visible in the main
view: the markers inside it always correspond to the content on screen. The
minimum target size (24px) lives on an invisible grab/focus zone centered on
the band, never on the band itself.

The component owns the scroll container (like `Pane.Body`): a CSS Grid wrapper
holds its own scroll element plus the rail as a real grid column (never an
overlay). **The parent must constrain the wrapper's height**; dropped into an
unconstrained div the content never overflows and the rail never appears. The
rail hides entirely (with hysteresis, so width-dependent content cannot make it
flicker) when the content fits. The scroll element hides its own native
scrollbar (`scrollbar-width: none` on that one element, non-inheriting): the
rail is that element's scroll affordance; nested scrollables keep their own.

Gestures: drag the band (relative, preserves grab offset; grabbing wins where
the band covers a label, and the label is clickable again once the band moves
away), press empty rail to jump (centers the viewport on the pressed position)
and keep dragging, wheel over the rail forwards to the content, header label
click jumps top-aligned (smooth, instant under reduced motion). Keyboard (on the `role="scrollbar"`
zone): Down/Up arrows step, PageDown/PageUp page, Home/End to the extremes.
All programmatic gesture scrolls use `behavior: "instant"` explicitly, so a
consumer's `scroll-behavior: smooth` cannot make a drag rubber-band.

**Markers are always data.** You supply the `markers` array in content
coordinates; the component does not scan the DOM. This is what makes
virtualized bodies (Prose, DataTable, Explorer) work: they mount roughly one
viewport plus overscan, so a DOM scan would see only the current window, but a
data array covers the whole document. Under estimate-based virtualization the
offsets are themselves estimates until measured, so re-supply the array
whenever the virtualizer's measurements change, and route jumps through
`onJump`. In v1 the component always owns its scroll container; attaching to an
external host-owned scroller is a planned follow-up.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `markers` | `MinimapMarker[]` | n/a | Structural markers in content coordinates: `block` spans (dither rules) and `header` markers (clickable labels). |
| `side` | `"left" \| "right"` | `"right"` | Rail edge, by grid placement (logical, so RTL flips it). DOM order stays content-then-rail, so the tab order is stable either way. |
| `width` | `number` | n/a | Rail width in `--sf-unit` multiples; defaults to the `--sf-minimap-width` token (4u: 80px at the default density). |
| `ariaLabel` | `string` | `"Scroll position"` | Accessible name for the `role="scrollbar"` zone. |
| `onJump` | `(marker: MinimapMarker) => void` | n/a | Intercepts header-label jumps (virtualized hosts scroll their own scroller here). Without it the component scrolls its own container. |
| `minMarkerSize` | `number` | n/a | Minimum block height in `--sf-unit` multiples. When set, block spans never compress below it: once the content is dense enough that they would, the rail's inner content grows taller than the rail and **the rail itself scrolls**, in step with the content like an editor minimap: the band is at the top of the visible rail at the start, at its bottom at the end, and travels it steadily in between. A drag moves the band 1:1 through the visible rail, from the start of the content to its end. Unset keeps the fit-everything proportional overview. |
| `stretch` | `boolean` | `true` | Stretch the markers to fill the rail. On, the rail is a map of the whole document, so its picture spans its height whatever there is to show. Off (with `minMarkerSize`, which then sets the scale: the smallest span is exactly that tall and the rest are proportional to it), the markers keep that size and **accumulate from the top**, leaving the rail empty below until the content grows into it, and past that the rail scrolls as it does in min-block mode. Reach for it when the markers **tile** content that grows, like a conversation, where a few blocks blown up to the rail's full height say nothing about how much there is (`Chat`'s rail turns it on). Leave it on when they annotate parts of a fixed document, where the picture would collapse to a sliver of the rail, or when the rail is an index of names, where a smaller picture collides their pills and the rail thins them out. |
| `maxMarkerSize` | `number` | n/a | Maximum block height in `--sf-unit` multiples, a bound on outliers: a block outsized at the natural scale is compressed to the cap in place, everything after it moves up, and the rail it gives up is shared out so the picture still fills the rail with proportions among the other blocks intact (a block that only reaches the cap through that share-out is left alone). No other block is shrunk (the whole-rail scale of 2.27 bunched the rest toward the top) and no hole is left behind (the render-time cap of 2.29 to 2.34 did). The viewport band, presses, drags and header labels go through the same piecewise mapping. |
| `jumpAlign` | `"start" \| "center"` | `"start"` | Where a label-click jump lands the target: at the viewport top, or its middle. Also anchors which header reads active. |
| `scrollProps` | `HTMLAttributes<HTMLDivElement>` | n/a | Attributes merged onto the **scroll element**. The component owns that element, but the semantics of the scrolling region belong to the host: a chat transcript is a `role="log"`, a document body carries its own label, and a test needs a handle on the thing that actually scrolls. An `onScroll` here is the host's (the component listens on its own). The component's ref, id, class and tabIndex always win. |
| `children` | `ReactNode` | n/a | The scrollable content. |

`MinimapMarker`: `{ id?, top?, topFraction?, height?, heightFraction?, kind?, label?, level?, emphasis?, tone? }`.
`top` is a content offset in px; `topFraction` a fraction of `scrollHeight` in
[0, 1]; exactly one is required (`top` wins when both are set; a marker with
neither is dropped with a one-time dev warning). `height`/`heightFraction`
give block spans an extent (px or fraction; `height` wins when both are set).
`kind` is `"block"` (default)
or `"header"`; `label` and `level` apply to headers (`level` drives indent and
collision priority); `tone` (`primary`/`success`/`warning`/`danger`) recolors a
marker (and its header label) only where the color means something; `emphasis`
renders a header label in italics (for a grouping heading). Each level indents
the label a further quarter-unit. Colliding labels decimate
deepest-level-first, then by document order; dropped labels are not rendered at
all (nothing invisible in the tab order) while their dither rules stay.

The forwarded ref targets the **scroll element** (read the offset, scroll
programmatically, or hand it to a virtualizer's `getScrollElement`).

Tokens: `--sf-minimap-width` (rail width, default `calc(var(--sf-unit) * 4)`),
`--sf-minimap-label-size` (heading-label font size, default `0.65rem`; below the
sm..lg body ladder because the rail is a dense navigation affordance). Header
labels are a compact caption that hugs its text (an opaque `--sf-color-bg` pill
on the leading edge), so block markers stay the main density read and the
heading rides on top of the block.

Not `Graph.Minimap` / `Map.Minimap`: those are canvas overviews of a canvas
viewport (camera recentering); this maps a 1D DOM scroll offset.

```tsx
<Minimap
  markers={[
    { id: "intro", top: 0, kind: "header", label: "Introduction", level: 1 },
    { id: "data", topFraction: 0.4, kind: "header", label: "Data", level: 2 },
    { id: "risk", topFraction: 0.7, height: 1200, tone: "warning" },
  ]}
>
  {longContent}
</Minimap>
```

**Markers from the DOM.** For content you do not lay out yourself (rendered
markdown, a document, a form of mixed parts), `useMinimapMarkers(rootRef,
sources)` measures the markers instead of you supplying them. Point `rootRef` at
the element you render as the Minimap's child and describe what counts with
selectors: `{ selector: "h2, h3", kind: "header" }` turns headings into labels
(the level from the tag, the label from the text; `label` / `level` / `tone` /
`emphasis` override per source) and `{ selector: "p" }` turns elements into
blocks the height of the element (`extent: false` for a bare rule). The hook
re-measures on the next frame when the root resizes or its subtree mutates, and
once the document's fonts are in, and returns a stable array. `measureMinimapMarkers(root, sources)` is the one-shot measure behind it.

```tsx
const rootRef = useRef<HTMLDivElement>(null);
const markers = useMinimapMarkers(rootRef, [
  { selector: "h2, h3", kind: "header" },
  { selector: "p", kind: "block" },
]);
<Minimap markers={markers}>
  <div ref={rootRef}>{children}</div>
</Minimap>
```

## Multiples

`import { Multiples } from "@tarassov-ch/swiss-function/multiples"`

Tufte's small multiples: a grid of N panels of the same chart over different
slices, with shared scales and linked zoom, one title per panel, and, with
`axes="outer"`, the axes drawn once per row and column instead of in every
panel. A layout and coordination component: it renders the panels you give it
(a `Scatterplot`, `BarChart`, `Histogram`, any chart that takes a domain and
reports its zoom) and holds the shared domain state between them. Columns
follow the **container** width through a `ResizeObserver` (no media queries),
so the grid reflows inside a sidebar or a split pane. Renders a `<div>`;
extends `HTMLAttributes<HTMLDivElement>` (minus `title`). Generic in the item
type.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `T[]` | required | One panel per item. |
| `render` | `(item: T, shared: MultiplesShared) => ReactNode` | required | Renders a panel's chart. Spread `shared` onto the chart's domain props (see below). |
| `title` | `(item: T, index: number) => ReactNode` | n/a | The panel title, above each panel and inset to the plot's left edge. |
| `titleKey` | `keyof T` | n/a | A property of `T` used as the title when `title` is not given. |
| `columns` | `number \| "auto"` | `"auto"` | A fixed column count, or as many panels of at least `minPanelWidth` as the container fits. |
| `rows` | `number` | n/a | A fixed row count (auto layout only); the columns derive from it. |
| `minPanelWidth` | `number \| string` | `calc(var(--sf-unit) * 12)` | Smallest panel the auto layout accepts; a number is px, a string any CSS length. |
| `panelHeight` | `number` | `calc(var(--sf-unit) * 6)` | Panel chart height in px, handed to the panel as `shared.height`. Keep it at or above the chart's own minimum (a Scatterplot or Histogram holds a four-unit plot plus its axis row, about 5.5 units). |
| `gap` | `number` | `1` | Gap between panels in `--sf-unit` multiples. |
| `dividers` | `boolean` | `false` | Hairline dividers drawn in the gaps between neighbouring panels. |
| `xDomain` / `defaultXDomain` | `[number, number] \| [Date, Date]` | n/a | The shared x window (controlled / initial). Pair the controlled form with `onXDomainChange`. |
| `onXDomainChange` | `(domain \| null) => void` | n/a | Fires when any panel zooms x; `null` resets every panel to its own extent. |
| `yDomain` / `defaultYDomain` | `[number, number]` | n/a | The shared value domain (controlled / initial). |
| `onYDomainChange` | `(domain \| null) => void` | n/a | Fires when any panel zooms its value axis. |
| `link` | `"x" \| "y" \| "both" \| "none"` | `"x"` | Which domains the panels share and zoom together. |
| `axes` | `"each" \| "outer"` | `"each"` | `each`: every panel keeps its own axes. `outer`: the panels render axis-less (their `data-orientation` axes are hidden) and the grid draws one x axis under each column and one y axis left of each row, positioned over the measured plot of the column's bottom / the row's first panel. An outer axis needs its domain known: given, or reported by a panel's zoom. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | The posture passed to the panels (`"minimal"` is forced under `axes="outer"`). |
| `frame` | `boolean` | `false` | A 1px border + padding wrapper around the grid. |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle for the whole grid; Escape exits. The panels keep their height and the grid scrolls. |
| `height` | `number \| string` | natural | Root height. |
| `xLabel` / `yLabel` | `string` | n/a | Labels under the outer x axes / left of the outer y axes (`axes="outer"`). |

**`MultiplesShared`** (the second argument of `render`): `index`, `row`, `col`;
`xDomain` and `yDomain` (the shared domains when linked, else undefined);
`onXDomainChange` and `onValueDomainChange` (report a zoom back; inert when
that axis is not linked); `scaffolding` (the posture to render with);
`height` (the panel height, pass it as the chart's `height`). Wire a
Scatterplot or Histogram with `xDomain` + `onXDomainChange`, a BarChart with
`yDomain` + `onValueDomainChange`.

**Linked zoom:** a zoom in one panel is reported through `shared`, Multiples
stores it as the shared domain and every panel receives it as its controlled
window, so all panels follow the gesture; a reset (`null`) remounts the panels
so each returns to its own full extent together. Shared scales without zoom
are the same wiring with `zoomable` off on the panels: the given domain fixes
every panel's range.

**Outer axes:** the grid measures each panel's chart SVG and positions the
outer axes over it, so they line up with the data whatever the chart's own
margins are. Ticks come from the shared domains: the calendar ladder for dated
x, adaptive nice steps for numbers, always inside the domain.

```tsx
<Multiples
  items={tickers}
  titleKey="symbol"
  columns="auto"
  render={(t, shared) => (
    <Scatterplot
      series={[{ name: t.symbol, data: t.data, showLine: true, showPoints: false }]}
      height={shared.height}
      scaffolding={shared.scaffolding}
      zoomable
      xDomain={shared.xDomain}
      onXDomainChange={shared.onXDomainChange}
    />
  )}
/>

<Multiples
  items={regions}
  titleKey="region"
  link="y"
  yDomain={[0, 100]}
  columns={3}
  render={(r, shared) => (
    <BarChart
      categories={quarters}
      series={[{ name: r.region, values: r.values }]}
      height={shared.height}
      scaffolding={shared.scaffolding}
      yDomain={shared.yDomain}
      onValueDomainChange={shared.onValueDomainChange}
    />
  )}
/>

<Multiples
  items={tickers}
  titleKey="symbol"
  axes="outer"
  link="both"
  xDomain={[new Date(2025, 8, 1), new Date(2026, 7, 20)]}
  yDomain={[70, 140]}
  yLabel="indexed to 100"
  render={(t, shared) => <Scatterplot {...panelProps(t, shared)} />}
/>
```

## NonIdealState

`import { NonIdealState } from "@tarassov-ch/swiss-function/non-ideal-state"`

Empty / no-results / error / loading state rendered as a block with a dithered WebGL fill and centered message.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `"empty" \| "no-results" \| "error" \| "loading"` | `"empty"` | Picks default effect/tint/a11y. `error`→`role="alert"`; `loading`→`role="status"` + `aria-busy`. |
| `title` | `ReactNode` | n/a | Headline. |
| `description` | `ReactNode` | n/a | Secondary line. |
| `action` | `ReactNode` | n/a | Action slot (usually a `Button`). |
| `effect` | `EffectName` | per-variant | Override fill effect. The `breathe`/`twinkle`/`interleave`/`rotate`/`blocks`/`shimmer`/`sparkle`/`blink` set are subtle and evenly-covered (toggling dot patterns); `life` is Conway's Game of Life. |
| `speed` | `number` | `1` | Animation speed multiplier. |
| `density` | `number` | `0.6` | Fill coverage 0 to 1. |
| `effectOptions` | `EffectOptions` | n/a | Advanced tuning (ripple `wavelength`, `seed`). |
| `cellSize` | `number` | `7` | Dither cell px. |
| `color` | `string` | muted token | Base fill colour; `error` uses danger token. |
| `opacity` | `number` | `0.85` | Fill opacity 0 to 1. |
| `width` / `height` | `number \| string` | n/a | `number` → `--sf-unit` multiples; `string` → raw CSS. |

## Notebook

`import { Notebook, proseCellType, createSqlCellType } from "@tarassov-ch/swiss-function/notebook"`

A reactive notebook surface: cells form a dependency graph, editing a cell re-runs its dependents, and results render through sf components. Both engines are the consumer's: the data engine is injected as the SQL executor, and further languages plug in through the `CellType` contract. The library ships no execution language and no eval; its reactive scheduler is in-house (spec: `src/lib/notebook/SPEC.md`).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `document` | `NotebookDocument` | n/a | Controlled document: `{version: 1, cells: [{id, type, name?, source}]}`. Plain JSON, host-persisted. |
| `onDocumentChange` | `(next: NotebookDocument) => void` | n/a | Fires on every edit/add/move/delete. |
| `cellTypes` | `readonly CellType[]` | n/a | The explicit registry; nothing is implicit. Pass `proseCellType` plus the app's engine adapters. |
| `defaultRenderResult` | `(value: unknown) => ReactNode` | Arrow → DataTable, else code | Fallback renderer when the cell type has none. |

**The `CellType` contract** (the extension point for any language or engine):

| Field | Type | Notes |
| --- | --- | --- |
| `type` | `string` | Matches `NotebookCell.type`. |
| `label` | `string` | Add-cell affordance label. |
| `editorExtensions?` | `() => Extension[]` | CodeMirror language support (consumer-installed packages, per the CodeEditor convention). |
| `findDependencies?` | `(source, knownNames) => string[]` | Names of referenced cells. Identifier-based languages intersect with `knownNames` (unknown identifiers then fail at run time); explicit-reference languages (SQL's `${name}`) can report unknown names, which show as `unresolved` until defined. |
| `execute?` | `(ctx: CellRunContext) => unknown \| Promise<unknown>` | Omit for display-only types. `ctx` = `{source, inputs, signal}`; throw/reject → the cell's error state; the signal aborts when the run goes stale. |
| `renderResult?` | `(value: unknown) => ReactNode` | Successful values; falls back to `defaultRenderResult`. |
| `renderStatic?` | `(source: string) => ReactNode` | Display-only types render the source instead. |

**Built-ins**: `proseCellType` (markdown, display-only, edit via double-click). `createSqlCellType({executor, extensions?})` is the flagship adapter: `${name}` interpolations reference other cells (scalars, Dates, and arrays inline; table values are not interpolable), dependencies parsed string/comment-aware, results rendered as a DataTable. `executor: (sql, signal) => Promise<unknown>` is the app's engine seam; wire DuckDB-WASM (or anything) there, the library never imports an engine.

**Cell states** (visible as `data-status` on each cell): `idle`, `pending` (spinner in the status rail), `success`, `error`, `upstream-error` (an upstream cell failed; named in the message), `cycle`, `unresolved` (references a name no cell defines), `doc-error` (duplicate/invalid name or unknown type), `static` (display-only). Scheduler guarantees: same-task edits batch into one wave, diamond dependencies re-run a dependent exactly once with consistent inputs, stale runs are aborted and their results discarded.

**Keyboard**: cells are focusable; ArrowUp/Down move between cells, Enter enters the editor, Escape returns to the cell, Mod+Enter commits and runs, Alt+ArrowUp/Down moves the cell.

Also exported: `fromArrow` / `isArrowTableLike` / `ArrowTableLike` (re-exported from `@tarassov-ch/swiss-function/lib/from-arrow`): converts Arrow-shaped results (proxy rows, epoch-ms timestamps, BigInt/HUGEINT values) to plain row arrays with schema-driven `Date` coercion and a documented BigInt policy (`"string"` default, `"number"`, `"throw"`). Importable without the notebook.

## Outliner

`import { Outliner } from "@tarassov-ch/swiss-function/outliner"`

An outline edited as one document, after Roam Research and Logseq. A block is a
textarea over its markdown source while the caret is in it and rendered markdown
otherwise; entering a block changes nothing on screen but the caret. Enter,
Backspace, Tab and the arrow keys carry the caret and the structure from block
to block. `[[wiki links]]` and `((block-id))` references render inline. Forwards
its ref to the root and extends `HTMLAttributes<HTMLDivElement>`. The root is
the frame; the blocks sit in a `role="tree"` element inside it, which takes
`aria-label` / `aria-labelledby` (named "Outline" when neither is given). Each
block is a `treeitem` with `aria-level`, `aria-posinset` and `aria-setsize`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Bullet[]` | n/a | Tree; each bullet `{ id, content, collapsed?, children? }`, `content` is markdown. |
| `onChange` | `(next: Bullet[]) => void` | n/a | Every change: a keystroke, a split, a merge, an indent, a move, a fold. Text is live, like a controlled input. Unchanged bullets keep their identity. |
| `readOnly` | `boolean` | `false` | No editing; a click selects, the arrows walk and fold the tree. |
| `generateId` | `() => string` | `crypto.randomUUID()` | New-bullet id factory. |
| `onWikiLinkClick` | `(name: string) => void` | n/a | `[[wiki link]]` clicked. Pass a stable function: it is a dependency of every row. |
| `resolveBlockRef` | `(id: string) => string \| null` | n/a | Resolve `((block-id))`; null → "missing" placeholder. |
| `completions` | `(request) => OutlinerCompletion[] \| Promise<OutlinerCompletion[]>` | n/a | Suggestions while typing `[[`, `((`, `#` or `/`. `request` is `{ trigger, query, blockId }`; an entry is `{ label, description?, insert? }`. Without it nothing pops up. Pass a stable function. |
| `blockTypes` | `readonly OutlinerBlockType[]` | n/a | Block types of the app's own, asked before the built-in ones (below). Pass a stable array. |
| `commands` | `boolean` | `true` | Offer the block commands when `/` is typed. |
| `onUpload` | `(files: File[]) => string[] \| Promise<string[]>` | n/a | Files pasted or dropped into the outline: store them and return one URL per file. An image becomes an image block, any other file a link. Without it files are ignored. |
| `placeholder` | `ReactNode` | `"Empty outline. Click to write."` | Shown while `value` is empty; a click or Enter on it starts the first block. |
| `root` | `string \| null` | n/a | The zoomed block (controlled); `null` shows the whole outline. An id that is not in the tree shows the whole outline. |
| `defaultRoot` | `string \| null` | `null` | The zoomed block when uncontrolled. |
| `onRootChange` | `(root: string \| null) => void` | n/a | The user zoomed: a bullet click, the zoom keys, a breadcrumb click, an undo into another zoom. |
| `zoomable` | `boolean` | `true` | Lets the user zoom. `root` applies either way. |
| `rootLabel` | `ReactNode` | `"Outline"` | The breadcrumb's first entry, which zooms out to the whole outline. |
| `reorderable` | `boolean` | `true` | Drag a block (or the selected blocks) by its bullet. Off in read-only mode. Loads dnd-kit on demand; joins an `SfDndProvider`. |
| `virtualized` | `boolean` | `false` | Render only the rows on screen. The outline then scrolls inside itself: give it, or its parent, a height. |
| `frame` | `boolean` | `true` | The border, background and padding around the outline. |
| `toolbar` | `boolean \| "auto"` | `"auto"` | The touch toolbar (below): the structure commands as keys above the on-screen keyboard while a block is edited. `"auto"` shows it where the primary pointer is a finger (`(pointer: coarse)`), `true` on any device, `false` never. Never in read-only mode. |
| `marks` | `Record<string, OutlinerMark[]>` | n/a | Marks on blocks from outside, by block id (below). Keep the object, and the array of a block whose marks did not change, stable: a row renders again when its array does. |
| `blockMenu` | `boolean` | `true` | The block menu (below): a key at the end of each row, a right click, a long press, and Shift+F10 or the Menu key. `false` takes the key and the menu away. |
| `blockMenuItems` | `(target: OutlinerMenuTarget, defaults: OutlinerMenuItem[]) => OutlinerMenuItem[]` | n/a | The menu's items: return the list to show. `target` is `{ block, blocks }`: the block the menu was opened on, and the blocks the items act on. An empty list opens no menu. |
| `blockHref` | `(id: string) => string` | n/a | The address of a block, for the menu's "Copy link". The outline knows no addresses; without it the item is absent. |
| `apiRef` | `Ref<OutlinerHandle>` | n/a | Imperative controls, below. |

**Two levels of focus.** In a block's text the keys edit. Escape steps out to
the block itself (selected); Escape again releases the selection. A Tab into the
outline lands on one row (the last selected, else the first) without selecting
it, so Tab passes through; the outline never holds the keyboard.

**Keys in a block's text**

| Key | Does |
| --- | --- |
| Enter | Splits the block at the caret; the new block takes the text after it. At the start of a non-empty block: an empty block goes in above. In a block with open children: the new block is the first child. On an empty nested last child: it outdents instead. |
| Shift+Enter | A line break inside the block. |
| Backspace at the start | Merges into the previous visible block, caret at the join. A block with children merges only into a childless previous sibling, which adopts them. |
| Delete at the end | Merges the next visible block in, by the same rule. |
| ↑ / ↓ | On the block's first / last visual line: moves to the neighbouring block and keeps the caret's horizontal position. |
| ← at the start / → at the end | Crosses to the end of the previous / the start of the next block. |
| Tab / Shift+Tab | Indent / outdent; the caret stays. An outdented block takes its following siblings along as children, so no line changes place. |
| Alt+Shift+↑/↓, Mod+Shift+↑/↓ | Move the block among its siblings; past the first / last it enters the neighbouring parent. |
| Mod+↑ / Mod+↓ | Fold / unfold. |
| Shift+↑ / Shift+↓ | Select text while there is a line to go to; from the block's first / last line, select the block itself. |
| Mod+A | Selects the block's text; pressed again (or in an empty block), every block. |
| Mod+Z, Mod+Shift+Z / Mod+Y | Undo / redo. |
| Mod+B, Mod+I, Mod+Shift+S | Bold (`**`), italic (`*`), strikethrough (`~~`): wraps the selection, or takes the wrap off. With nothing selected the pair goes in around the caret. |
| Mod+K | A markdown link around the selection, the caret in its target. |
| Mod+Shift+H | Highlight: wraps the selection in `==` (yellow, the default; with nothing selected the pair goes in around the caret). With the caret or the selection inside a highlight it writes the next colour into the opener (green, blue, pink, orange, purple), and after the last one takes the highlight off. |
| Mod+Enter | Task: no marker, open (`[ ] `), done (`[x] `). Also on selected blocks. |
| Mod+Alt+1 / 2 / 3 | Heading of that level; the same key again, or Mod+Alt+0, takes it off. Also on selected blocks. (AltGr, which Windows reports as Ctrl+Alt, is left alone.) |
| Mod+Shift+. | Quote: `> ` before every line, or off again. |
| Mod+. / Mod+, | Zoom into the block / zoom out one level. Also Alt+→ / Alt+←, except in a block's text on a Mac, where those move the caret by a word. Also on a selected block. |
| Escape | Leaves the text; the block stays selected. |

**Touch toolbar.** An on-screen keyboard has no Tab, no Alt and no Escape, so
on a touch device the structure commands are keys on a bar (`role="toolbar"`,
named "Outline commands") that shows while a block is being edited. Each key
runs the command its chord runs, on the block that holds the caret:

| Key | Does | Chord |
| --- | --- | --- |
| Outdent | Moves the block one level out. | Shift+Tab |
| Indent | Puts the block under the sibling before it. | Tab |
| Move up / Move down | Moves the block among its siblings, and past the first / last into the neighbouring parent. | Alt+Shift+↑ / ↓ |
| Toggle task | No marker, open (`[ ] `), done (`[x] `). | Mod+Enter |
| Undo / Redo | One step of the outline's history, text and structure alike. | Mod+Z / Mod+Shift+Z |
| Done | Leaves the text; the block stays selected. The focus leaves the textarea, which puts the on-screen keyboard away. | Escape |

A key whose command would change nothing is disabled (`aria-disabled`): Outdent
at the top level (and on a child of the zoomed block, which may not leave it),
Indent on a first sibling, a move at the outline's edge, Undo and Redo with no
step to take. A press on a key does not take the focus, so the caret and the
keyboard stay. The keys are glyphs with an `aria-label` each, through the icon
slots `outdent`, `indent`, `arrowUp`, `arrowDown`, `task`, `undo`, `redo` and
`keyboardHide`; they are not tab stops, since a hardware keyboard has the
chords.

The bar is `position: fixed` along the bottom edge of the visual viewport:
`window.visualViewport` reports the part of the page the keyboard leaves
visible, and the bar's `bottom` is `innerHeight - (offsetTop + height)`,
followed on the viewport's `resize` and `scroll` events (0, the bottom of the
window, without that API). With no keyboard under it the bar carries
`data-docked` and adds `--sf-safe-bottom` below its keys. It is two units tall
with its top rule (48px at the touch density; never under `--sf-hit-min`), and
a key is two units wide where there is room and narrows to `--sf-hit-min`
before the row scrolls sideways: seven command keys and Done fit from 360px
up, and at 320px the command keys scroll under a Done key that stays in place.
The bar renders through the portal container (it follows the outline into a
`PopOut` window) and stacks in the overlay band, above a `Dialog`, `Drawer` or
expanded `Fullscreen` the outline sits in. While it shows, the outline ends
with room for the bar and the keyboard (the root has `data-toolbar`), and the
caret's line is scrolled clear of the bar when the block, its place or its text
changes. An embedded block is an outline of its own: the one with the caret
shows the bar, never both.

**Block selection.** A selected block includes its children. Shift+↑ / Shift+↓
extend the selection block by block (stepping over the children of a block that
is already in it), Shift+Home / End to the outline's ends, Mod+A selects every
block. With the pointer: drag from one block into another, or Shift+click, to
select the blocks between. Rows carry `data-selected` (and `aria-selected`); the
one that holds the keyboard also has `data-active`.

**Keys on selected blocks:** ↑ / ↓ select the neighbour, ← folds or goes to the
parent, → unfolds or goes to the first child, Home / End, Enter or F2 enter the
text at its end. Tab / Shift+Tab indent and outdent every selected block, the
move chords move them together, Backspace / Delete remove them with their
children, Mod+Z / Mod+Shift+Z undo and redo, Escape releases.

**Block menu.** One menu lists what can be done with a block. It opens from the
key at the end of a row (shown on hover, and on the block in use where no
pointer hovers), from a right click on a block at rest, from a long press with
a finger, and from Shift+F10 or the Menu key on the focused block. It acts on
the block it was opened on, or on the selected blocks when that block is among
them. Opening it changes nothing in the outline: it selects no block and ends no
edit, and when it closes the focus is where it was, so a person writing one
block can copy the reference of another and paste it. An item that moves the
caret or the selection (Edit, Delete, a referring block) has the focus follow.
The browser's own menu stays in the text being edited (spelling, paste), on a
link, and inside a table, a board or an image; an embedded block has the menu of
its own outline. The row whose menu is open carries `data-menu`.

| Item (`id`) | Does |
| --- | --- |
| Copy block reference (`copy-reference`) | `((id))`, one per line for several blocks. It stands first: from the key, Enter chooses it. |
| Copy id (`copy-id`) | The id alone. |
| Copy link (`copy-link`) | `blockHref(id)`; absent without the prop. |
| Copy embed (`copy-embed`) | `{{embed ((id))}}`. |
| Copy as Markdown (`copy-markdown`) | The blocks with their children as a markdown list, as the clipboard writes them. |
| Edit (`edit`) | The caret at the end of the block. One block only. |
| Duplicate (`duplicate`) | A copy with its children after the block, every block of it under a new id. One undo step. |
| Turn into (`turn-into`) | A submenu: Text, Heading 1 to 3, Task, Numbered item, Quote (`turn-into:text`, `turn-into:heading1`, ...). The old kind's marks come off and the new kind's go on. The kind that every block already is cannot be chosen, and the item is absent when a block is of no kind it turns (a property, a code block, a callout, a table, an embed). |
| Move up, Move down, Indent, Outdent (`move-up`, `move-down`, `indent`, `outdent`) | As the keys do. An item that would change nothing is disabled. |
| Zoom in (`zoom`) | One block, where `zoomable`. |
| Fold, Unfold (`fold`, `unfold`) | A block with children. |
| Referenced by (`reference:<id>`) | The blocks whose text holds `((id))`, an embed among them: a group of up to eight items, each of which goes to its block, then a count of the rest (`references-more`). |
| Delete (`delete`) | The blocks with their children. The label says what goes: "Delete with 4 blocks under it", "Delete 3 blocks", and "(referenced by 2 blocks)" where blocks outside refer to a block that goes, since their references are left pointing at nothing. |

Read-only mode keeps the copies, the view items and the references. The view's
root (the zoomed block, or the block an embedded outline shows) has no
Duplicate, no move, no Zoom, no fold and no Delete; it keeps Edit and Turn into. An item shows the chord that
does the same on a selected block.

An `OutlinerMenuItem` is `{ id, label, onSelect?, items?, disabled?,
separatorBefore?, group?, tone?, shortcut? }`: `items` makes the item a submenu
of one level (it then needs no `onSelect`), `separatorBefore` draws a rule above
the item,
`group` a heading under that rule (the items up to the next rule are its group),
`tone: "danger"` sets an item that destroys something in the danger colour, and
`shortcut` is the chord shown at its end. `blockMenuItems` receives the defaults
and returns the list: add to it, reorder it, or drop from it by `id`. The first
default item of each group carries the group's rule, so a list without that item
(`edit`, `move-up`, `zoom`, `delete`) sets `separatorBefore` on the item that now
leads the group.

```tsx
<Outliner
  value={tree}
  onChange={setTree}
  blockHref={(id) => `${location.origin}/notes#${id}`}
  blockMenuItems={({ block }, defaults) => [
    ...defaults.filter((item) => item.id !== "copy-embed"),
    { id: "explain", label: "Why does this hold", separatorBefore: true, onSelect: () => explain(block.id) },
  ]}
/>
```

The menu's code loads with its first opening.

**Marks.** The application marks a block from outside: the finding of a check,
a search hit, a comment, a sync state, an answer of its engine. The outline
makes no marks of its own. An `OutlinerMark` is `{ label, tone?, source? }`:
what it says in one short sentence, one of the four status tones (`primary`,
`success`, `warning`, `danger`; without one the mark is in ink), and who says
it. A marked row ends in a sign that is always shown: the glyph and the colour
of the block's strongest mark (danger, then warning, primary, success), and the
number of marks when there are several. The sign's name is every mark, one per
line, the source before the label. A press on it opens the block menu, which
reads the marks at its head (a group named "Marks") above the items;
`blockMenuItems` receives them as `target.marks`, so an application can offer
an item that acts on a mark. With `blockMenu={false}` the sign is an image with
the same name. The row carries `data-mark`, the tone or `note` without one,
for the application's own styles and for a `Minimap` beside the outline:

```tsx
const markers = useMinimapMarkers(outlineRef, [
  { selector: "[data-mark]", tone: (el) => TONES[el.getAttribute("data-mark") ?? ""] },
]);
```

The reading of the outline as rows (below) is one way to make marks: read the
rows, run a check or a query over them, and give each finding to the block it
is about.

**History.** One undo stack for text and structure (200 steps). A step restores
the tree and the caret or selection as they were; keystrokes in one block join
into one step until a one-second pause, a caret move or another edit. The steps
are the component's own: a `value` that did not come out of its `onChange`
clears them, and each undo or redo is reported through `onChange` like any other
change.

**Clipboard.** Copy and cut put the selected blocks on the clipboard as a
markdown list (`text/plain`, two spaces per level, a block's further lines
indented under its marker). Pasted text becomes nested blocks when it holds a
list item or several paragraphs separated by blank lines: after the block being
edited (an empty one becomes the first pasted block), or after the selection.
One line, or the lines of a single paragraph, is pasted as text.

**Pairs.** Typing `[`, `(`, `{` or a backtick inserts its closer (a `(` inside
a word stays single); typing a closer that is already next steps over it;
Backspace between an empty pair removes both. With text selected, those keys
and `*`, `_`, `~`, `^`, `=` wrap the selection, which stays selected, so `**`
makes it bold.

**Tasks and tags.** A block that starts with `[ ] ` or `[x] ` is a task: the
marker renders as a `Checkbox` (a click ticks it without entering the block),
and a copied outline carries it as a markdown task item. `[/] ` is a task in
progress (the checkbox shows its mixed state; a click, or Mod+Enter, completes
it) and `[-] ` a cancelled one (a cross in the checkbox's place and the text
struck out; a click reopens it). A block whose direct children include tasks
shows a count at its end, `2/5`: done over open, in progress and done;
cancelled tasks count for neither. `#name` and `#[[Two Words]]` render as tags
(accent text, no rule; the `tag` link kind, see Markdown → Text links) and
report through `onWikiLinkClick` with the name.

**Highlights.** `==text==` is a highlight in the default colour, yellow;
`=={green}text==` names one of `yellow`, `green`, `blue`, `pink`, `orange` and
`purple` (any other `{word}` stays text inside a yellow highlight). Pasted
`^^text^^` (Roam, Logseq) reads as yellow. A delimiter is exactly two `=` (or
`^`) with a word on its inner side, so `a == b == c` stays text; a highlight
holds bold, links, tags and inline spans but does not nest, opens and closes at
one level of formatting, and leaves code alone; `\==` is a literal `==`. It
renders as `<mark data-highlight="green">` on its token,
`--sf-color-highlight-green`, with everything inside it, links and tags too, in
`--sf-color-fg` (the dark accent reads only 2.5:1 on a dark mark). The six
tokens have light and dark values that keep text above 11:1, and ThemeBuilder
lists them. One-line labels (the breadcrumb, a drag label, board titles, query
results) drop the markup, as they drop bold.

**Due dates.** `@2026-11-25` anywhere in a block renders as a `Chip`. On an
open or in-progress task a date before today takes the danger tone
(`data-late`). A click on the chip opens a `DatePicker` (loaded on demand); the
picked date replaces the one in the text, as one undo step.

**Block types.** What a block is, is read from how its markdown begins, the way
a task is. `Bullet` has no type field: a type can be typed into existence, and
a copied outline carries it as text. A block may lead with a list number and a
task marker (in that order); without either, its text decides:

| Block | Written as | Shows as |
| --- | --- | --- |
| Heading | `# `, `## `, `### ` | Level 1 large and bold, 2 large and medium, 3 semibold, all on the one-unit text line, so the rows keep their pitch. The source is edited in the same face. |
| Quote | `> ` on each line | A leading rule. |
| Callout | `> [!note]`, `[!tip]`, `[!warning]`, `[!danger]` (also `info`, `success`, `important`, `caution`, `error`) | A 3px rule and the label in the status colour, the text beside it. |
| Divider | `---` (or `***`, `___`) alone | A hairline. |
| Code | A fenced block | The monospace panel of `Markdown`. In the text, Enter is a line break that keeps the indentation and Tab inserts two spaces; Enter on a fresh opening fence closes it; brackets do not pair. After the closing fence Enter splits again. |
| Numbered | `1. ` | The number in the bullet's place: it is the block's handle (a click zooms, a drag moves) and wears the fold mark, and a run's numbers take one width. Every run of ordered siblings is numbered by place, in the text too, on each change. Enter continues the list; Enter on an empty number ends it. A pasted ordered list keeps its numbers. |
| Property | `key:: value` | The name in a column sibling properties share, the value as markdown. `blockProperties(bullet)` (exported) returns a block's properties, read from its direct children. |
| Image | `![alt](url)` alone, `![alt\|320](url)` with a width | The image; dragging the grip on its trailing edge writes the width into the text. |
| Table | `{{table}}` | Its children as rows: a row's text is its first cell, the row's children the other cells, the first row the header. A click on a cell puts the caret in that cell's block. |
| Board | `{{kanban}}` | Its children as columns, their children as cards. Dragging a card moves its block (one undo step); a click on a card or a column title goes to its block. dnd-kit loads on demand, and the board joins an `SfDndProvider`. |
| Embed | `{{embed ((id))}}` | The block `id` of this tree with its children, editable in place: it is the same block, shown again. A block outside the tree falls back to `resolveBlockRef` (read-only). A block that would contain its own embed shows a notice. |

A table and a board render in their own block and leave the children where
they are: unfold the block to edit them as an outline, fold it to see only the
table or the board. Every special block is entered like any other (the arrows,
or a click beside it) and then shows its source.

**Completion.** With `completions` set, `[[` (a page), `((` (a block), `#` (a
tag) or `/` (a command) at the caret opens a list under the trigger, filled by
your function for the text typed after it, now or as a promise (a stale answer
is dropped). ↑ / ↓ choose, Enter or Tab complete, Escape closes the list for
that trigger; the caret never leaves the text (`aria-activedescendant`). The
chosen entry's `insert` (or `label`) replaces the query: a reference is closed
with its brackets, a tag with a space is written `#[[like this]]`, and a
command replaces its slash, so `insert` is the text the command stands for. For
`((`, `insert` is the block id and `label` its text.

**Zoom.** A click on a bullet (or Mod+.) zooms into its block: the block is
shown as the outline's title, its children as the first level, and a breadcrumb
above lists its ancestors, each a way back (`rootLabel` first, for the whole
outline). The zoomed block always shows its children, whatever its fold state.
Edits stay inside it: a first-level block does not outdent or move out of view,
the title cannot be deleted, and Enter in the title starts its first child.
`onChange` always reports the whole tree. An undo step returns to the zoom it
was made in.

**Dragging.** A bullet is the handle: press it and drag to move the block with
its children, or every selected block when the pressed one is selected. A line
shows where they will land. It sits in the gap between two rows, and how far
right the pointer is picks the depth among the ones that gap allows (a child of
the row above, its sibling, or a sibling of an ancestor that ends there); a
folded row takes no child. The dragged rows carry `data-dragging`. Escape
cancels; a drop is one undo step. dnd-kit is loaded on demand the first time an
editable, `reorderable` outline mounts. Inside an `SfDndProvider` the outline
joins the shared context: a block dropped on another widget reaches that
widget's `onExternalDrop` with `active.data.current.blockId`. The outline has
no `onExternalDrop` of its own yet. For the keyboard, the move chords do the
same job.

**Virtualization.** With `virtualized`, only the rows near the viewport are in
the DOM (TanStack Virtual, each row measured, since a block's height follows
its text). The tree element is the scroll container, so the root needs a height
(`style`, a class, or a parent with one; the root is capped at 100% of it). The
block with the caret or the focus stays mounted when it scrolls away, and a
block reached from afar (End, an undo, `apiRef.edit`) is scrolled into view.

**`apiRef`** (`OutlinerHandle`):

| Method | Does |
| --- | --- |
| `focus()` | Moves the keyboard into the outline: to the block being edited, else the row a Tab would land on. |
| `select(id \| null)` | Selects one block and focuses it; `null` clears the selection. Unfolds the block's ancestors, and zooms out when it is outside the zoomed block. |
| `edit(id, offset?)` | Puts the caret in the block's text at `offset` of its markdown source (the end when omitted), revealing it as `select` does. A no-op in read-only mode. |
| `getSelection()` | `{ blocks, editing }`: the selected blocks' roots top to bottom (empty while a block is being edited), and `{ id, start, end }` for the block with the caret, else `null`. |
| `openMenu(id)` | Opens the block menu of a block at its row, the first item focused. Reveals the block as `select` does. A no-op when `blockMenu` is off or the menu has no items. |
| `undo()` / `redo()` | One step of the outline's history. |

**Registered block types.** `blockTypes` takes types the outline does not ship.
Each is `{ name, aliases?, match?, render, command?, inline? }`:

- `match` says which blocks are the type: `"macro"` (default; the block is
  `{{name}}` or `{{name args}}`), `"fence"` (a fenced block whose language is
  `name` or one of `aliases`), or a function of the block's text that returns
  the source to render, or null.
- `render({ block, source, readOnly, setContent, edit })` returns what the block
  shows while the caret is not in it. `source` is what matched (the macro's
  arguments, the fence's body). `setContent` replaces the block's text (changes
  join into one undo step until a pause, like typing); `edit(id)` puts the caret
  in a block. Give it a component of its own when it holds state.
- `command` (`{ label, description?, insert }`) adds a `/` command that turns an
  empty block into the type.
- `inline` (`{ open, close?, render(source) }`) is a span the type also renders
  inside the text of any block, between the two delimiters (`close` defaults to
  `open`): `$x$` for math. The span stays on one line, its source starts and
  ends with something other than a space, and no digit follows the closing
  delimiter, so `$5 and $10` stays text. A delimiter after a backslash, inside
  code, or doubled (`$$`) is plain text, and a span holds no backtick (a price
  before a code span stays a price). The spans are also rendered where a block
  is shown as one plain line: the breadcrumb, the label that follows a dragged
  block, a board's column titles and a query's results. A one-character delimiter also pairs
  while typing, like a bracket: `$` gets its closer, the closer is stepped
  over, a selection is wrapped, Backspace in an empty pair removes both. A
  second `$` on a line closes the first instead of opening a pair, and a digit
  typed right after the opener is taken for a price: the closer goes.

Registered types are asked first and in order, so one can take over a fenced
block. A type that throws while rendering shows a notice in its block. The
caret enters the block like any other (the arrows, or a click beside it) and
then the source shows. `useOutlinerTree()` (exported) gives a type's component
the whole tree and renders it again on every change, for a type that shows
something about other blocks. `<OutlinerLabel content={block.content} />`
(exported) shows a block as the breadcrumb does: its first line without the
markup, the registered inline spans rendered; `plain` takes a line that is a
label already (a path of labels), `empty` is what an empty one shows.
`fenceBody(content)` and `fenceSource(language, body)` read and write a fenced
block.

Six types that need an engine come from a separate entry,
`import { ... } from "@tarassov-ch/swiss-function/outliner-blocks"`, so an
outline that registers none of them carries neither `DataTable` nor
`CodeEditor`. The app passes the engine, except for math, which uses KaTeX (a
dependency of the library, loaded with its stylesheet when the first formula
renders):

| Factory | Blocks | The app passes |
| --- | --- | --- |
| `createQueryBlockType({ run, name?, onOpen?, debounce? })` | `{{query words}}` | `run(query, tree)`: the matching blocks, now or as a promise, as `{ id, content, path? }`. It runs again when the tree changes. `searchBlocks(tree, query)` (same entry) is a plain text search. A click on a result puts the caret in that block. `debounce` (200) is how many milliseconds the tree must stay unchanged before the query runs again, so typing elsewhere in the outline does not run it per keystroke; a changed query runs at once, and `0` runs on every change. |
| `createMathBlockType({ render?, inline? })` | `$$ ... $$` alone in a block, and `$x$` inside the text of any block | Nothing: KaTeX sets the math, and the module imports KaTeX's stylesheet itself, as `Map` does MapLibre's. `render(tex, display)` replaces KaTeX with a renderer of the app's (`display` is true for a block, false inside a line); `inline: false` leaves `$x$` as text. |
| `createDiagramBlockType({ render, name?, aliases? })` | A fenced block in the diagram's language (default `mermaid`) | `render(source)`: SVG markup, now or as a promise. |
| `createDataBlockType({ maxRows? })` | A fenced `csv`, `tsv` or `json` block | Nothing: the text is parsed (`parseData`) and shown in a `DataTable`, numeric columns at the end; it scrolls past `maxRows` (10). |
| `createCodeBlockType({ extensions? })` | Any fenced block no earlier type claims (put it last) | `extensions(language)`: the CodeMirror extensions for a language. The block is a `CodeEditor` in place; its edits rewrite the fence. |
| `createLinkPreviewBlockType({ fetch })` | A block that is one `http(s)` URL | `fetch(url)`: `{ title?, description?, site?, image? }` or null. The library makes no network call. |

The markup a math or diagram renderer returns is put into the page as it is,
so the renderer is trusted with it (the built-in KaTeX call leaves `trust` off;
keep Mermaid's `securityLevel` strict). A renderer that throws or rejects shows
its message in the block; inside a line the source stays, marked, with the
message as its title. A formula or drawing block takes the next whole number of
units above its height. Math is set at 1.1 times the text size. A formula
inside a line that is taller than the line (a fraction) reaches a little into
the leading of the lines around it and leaves its line one unit tall; a much
taller one (a sum set with its limits) gives its line whole units more. The
markup is remembered per renderer function and source, so pass a new function
to draw everything again, after a theme change for example.

A diagram renderer for Mermaid (the app's dependency), with the page's colours:

```ts
import mermaid from "mermaid";

let drawn = 0;
const color = (token: string) => {
  const probe = document.body.appendChild(document.createElement("span"));
  probe.style.color = `var(${token})`;
  const value = getComputedStyle(probe).color; // Mermaid computes with colours: no var()
  probe.remove();
  return value;
};

async function renderMermaid(source: string) {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true, // the block shows the error
    theme: "base",
    themeVariables: {
      primaryColor: color("--sf-color-bg"),
      primaryTextColor: color("--sf-color-fg"),
      primaryBorderColor: color("--sf-color-border-strong"),
      lineColor: color("--sf-color-fg"),
    },
  });
  return (await mermaid.render(`diagram-${++drawn}`, source)).svg;
}

const diagrams = createDiagramBlockType({ render: renderMermaid });
```

**Block commands.** `/` opens the list of block commands, after the app's own
`/` entries from `completions`: Heading 1 to 3, Task, Numbered list, Quote,
Note, Warning change the block's type and keep its text; Highlight yellow to
Highlight purple put a highlight's pair where the `/` stood, the caret inside
(they answer to `/highlight`, a colour's name and `/mark`); Code block, Divider,
Table, Board, Embed and a registered type's `command` replace the block and are
offered only when it has no other text. Table and Board start with a few child
blocks. A command is one undo step. `commands={false}` leaves `/` to the app.
An entry of the app's with `onSelect({ blockId })` is an action: the `/query`
is taken out of the block and the function is called.

**Pointer:** a click enters the block at the clicked character (the rendered
position is mapped back to the markdown source); a drag that selects rendered
text inside one block does not enter it. The fold arrow shows on the hovered and
the active row; a folded block's bullet wears a ring.

**CSS variables** (set on the root or an ancestor): `--sf-outliner-indent` (one
indent step, `1` unit; the guide lines follow it), `--sf-outliner-row-pad`
(a block's padding above and below, `1/8` unit) and `--sf-outliner-key-width`
(the name column of a property block, `6` units).

**The outline as rows.** An application that stores an outline in a database,
indexes it or hands it to a query engine needs the same reading of a block every
time. A separate entry of pure functions gives it,
`import { readOutline, changedRows } from "@tarassov-ch/swiss-function/outliner-schema"`:
no React, no database, no engine. The reading follows five conventions:

| Construct | Means |
| --- | --- |
| `#tag` on a block | The block is a record of that tag. |
| A `key:: value` child | A field of its parent. |
| `[[page]]`, `((block))` or `#tag` as a whole value | A reference to a record. |
| Nesting | Structure alone. |
| A fenced block | Formal text in a language of the application's; nothing in it is a reference. |

`readOutline(tree)` gives seven tables of plain rows, in document order:

| Table | Columns | Holds | Key |
| --- | --- | --- | --- |
| `blocks` | `id`, `text`, `kind` | Every block: its markdown as written, and its kind as the outline reads it (`text`, `heading`, `quote`, `callout`, `divider`, `code`, `property`, `image`, `table`, `kanban`, `embed`). | `id` |
| `roots` | `block`, `place` | A block at the top level and its place there, from 1. | `block` |
| `children` | `parent`, `child`, `place` | A block under another and its place among the siblings, from 1. | `child` |
| `properties` | `id`, `block`, `key`, `value`, `number`, `day`, `flag`, `target`, `targetKind` | A `key:: value` block: `block` is the parent it describes, `id` the property block itself. | `id` |
| `links` | `block`, `target`, `kind` | A reference in a block's text, once per block: `kind` is `block` (`((id))`), `embed` (`{{embed ((id))}}`), `page` (`[[Name]]`) or `tag` (`#name`, `#[[Two Words]]`); `target` is the id or the name. | all three |
| `tasks` | `block`, `state` | A task: `todo`, `doing`, `done` or `cancelled`. | `block` |
| `dates` | `block`, `day` | A `@2026-11-25` in a block's text, once per block, ISO 8601; only a day of the calendar. | both |

No column is ever null, except the typed columns of a property. What a block may
lack has a table of its own: a root block has no row in `children`, and a block
that is no task none in `tasks`. A database that drops a row with a null in a
column it reads (a Datalog engine over SQL does) then loses no block.

A property's value is read once into the type it fits, and the other typed
columns stay null, so a consumer that wants the numbers takes the rows whose
`number` is set. `readValue(value)` is that reading on its own:

| Column | Reads | Examples |
| --- | --- | --- |
| `number` | Digits with a period for the decimals, grouped by apostrophes or not: what `formatNumber` writes. A comma is no separator. | `12`, `-3.5`, `1'200'000` |
| `day` | A day of the calendar, with or without the `@`. | `@2019-03-01`, `2024-02-29` |
| `flag` | A truth value, in any case. | `yes`, `true`, `no`, `false` |
| `target`, `targetKind` | One reference as the whole value: a block's id, or the name of a page or a tag. | `((b4))`, `[[Switzerland]]`, `#customer` |

The whole value must be of the type: `12 kg` is no number, and two references
are no target (they are in `links`, under the property block's `id`). A property
at the top level has no parent and gives no row.

`changedRows(before, after)` gives `{ deleted, inserted, empty }`: the rows to
delete and to insert to get from the reading of one tree to the reading of the
next. A row that changed is in both, its old form in `deleted`. A consumer
deletes first, each row by the key columns of its table (`OUTLINE_KEYS`), then
inserts, in one transaction. Only the blocks whose text, parent or place changed
are read again: on 10 000 blocks a keystroke costs under a millisecond, where
`readOutline` takes about nine. The rows of one block depend on its id, its
text, its parent and its place, and on nothing else.

```ts
import { changedRows, OUTLINE_KEYS, readOutline } from "@tarassov-ch/swiss-function/outliner-schema";

let stored = tree;
writeAll(readOutline(tree)); // once

function onChange(next: OutlinerValue) {
  const changes = changedRows(stored, next);
  if (!changes.empty) writeChanges(changes, OUTLINE_KEYS); // deletes, then inserts
  stored = next;
}
```

**A schema, and its checks.** A tag makes a block a record, and a schema says
which fields the records of a tag have. It is plain data:

```ts
const schema: OutlineSchema = {
  tags: {
    customer: {
      fields: [
        { key: "revenue", type: "number", required: true },
        { key: "country", type: "reference", tag: "country" },
        { key: "tier", type: "choice", options: ["a", "b", "c"] },
      ],
    },
  },
};
```

A field's `type` is `text`, `number`, `date`, `boolean`, `choice` (with
`options`) or `reference` (with the `tag` of the record it names); `required`
marks a record without the field, and `many` admits several values, one
property child each.

`readSchema(tree)` reads a schema written in the outline itself: a block tagged
`#schema` whose text names a tag, with a property child for each field. The
value is the type, then what the type takes, then the words `required` and
`many` (`readField(key, value)` reads one):

```
- customer #schema
  - revenue:: number required
  - country:: reference country
  - tier:: choice a, b, c
  - contacts:: reference person many
```

The author then curates the schema in the same tool as the records, it travels
with the document, and it is in the rows like every block, so a query engine
can state checks of its own over it.

`checkOutline(tree, schema?, options?)` gives the marks of a schema by block
id, ready for the Outliner's `marks`. Without `schema` it uses the one written
in the outline. A schema advises: a block that breaks it still exists and gets
a mark, and a property that the schema does not name gets none.

| Finding | On | Tone |
| --- | --- | --- |
| A required field is missing or empty. | the record | `warning` |
| A value is not of its field's type, or a choice is outside its options. | the property | `danger` |
| A second value of a field without `many`. | the property | `warning` |
| A reference to a block of the outline whose tag is another than the field names. A page's tag the outline cannot know. | the property | `danger` |
| A `((id))` whose block is not in the tree, as a merge or a delete leaves behind. `{ references: false }` turns it off, where `resolveBlockRef` finds blocks of other outlines. | the block that holds it | `warning` |
| Under a schema block, a field whose first word is no type. | the property | `danger` |

A mark's `source` is the tag (or `reference`, or `schema`). `keepMarks(previous,
next)` gives `next` with the array of every block whose marks did not change
taken from `previous`, and `previous` itself when nothing changed, so a check on
every change leaves the rows it does not touch at rest:

```tsx
const marks = useRef<Record<string, OutlinerMark[]>>({});
marks.current = keepMarks(marks.current, checkOutline(tree));
return <Outliner value={tree} onChange={setTree} marks={marks.current} />;
```

A reference inside a code span or a fenced block is code and is no link, here
and in the block menu's "Referenced by". The outline knows no pages: a page's
row holds its name, and the application resolves it, as with `onWikiLinkClick`.

## Pane

`import { Pane } from "@tarassov-ch/swiss-function/pane"`

Full-height container with a fixed header and scrollable body (CSS-grid `auto / 1fr` with cascading `min-block-size: 0`). Parts extend `HTMLAttributes<HTMLDivElement>`.

**Elements / Parts:** `Pane.Root` (grid container), `Pane.Header` (auto-sized, no
scroll), `Pane.Body` (scrollable, `min-block-size: 0`).

## PasswordInput

`import { PasswordInput } from "@tarassov-ch/swiss-function/password-input"`

An `Input` for a password with a monospace show/hide toggle at its end. Masks by
default; the toggle swaps the field between `password` and `text`. It takes every
`Input` prop (the reveal state is internal) and forwards the ref to the input, so
it drops into a `Field` like any other control. `Login` uses it for its password
field.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `showLabel` | `ReactNode` | `"show"` | Toggle label while masked. |
| `hideLabel` | `ReactNode` | `"hide"` | Toggle label while revealed. |
| `defaultRevealed` | `boolean` | `false` | Start in the shown state. |
| `className` | `string` | n/a | Class for the wrapper; the input keeps its own styling. |
| ...`Input` props | | | `inputSize`, `elevation`, `value`/`onChange`, `name`, etc. (`type` is managed). `autoComplete` defaults to `"current-password"`. |

```tsx
<Field orientation="vertical">
  <Field.Label>Password</Field.Label>
  <PasswordInput autoComplete="new-password" />
</Field>
```

## Picker

`import { Picker } from "@tarassov-ch/swiss-function/picker"`

Search a list and choose exactly one: the single-selection sibling of [Selector](#selector), built on a single-select Base UI Combobox. The field shows the chosen item's label; opening the dropdown clears it to a fresh search box (the whole list is offered, not filtered to the current selection) and restores the label if dismissed without choosing. Extends `HTMLAttributes<HTMLDivElement>` (minus `onChange`). `PickerItem = string | { value, label, group? }`.

**The dropdown's affordance:** the field ends in a chevron that opens the list and turns over while it is open. Base UI keeps it out of the tab order and leaves the semantics on the input, so it reads as a marker one can also click. The glyph goes through the `chevronDown` slot, so an [`IconProvider`](#icon) swaps it with the rest of a consumer's set.

**Groups:** an item's optional `group` files it under a section header in the dropdown (its items indent one unit under the header). Items sharing a `group` cluster together (groups in order of first appearance); ungrouped items list first, headerless. Filtering hides a group along with its last matching item; keyboard navigation skips the headers. The headers are visual (the windowed listbox stays flat for assistive tech).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `PickerItem[]` | n/a | Choices. |
| `value` | `string` | n/a | Controlled selection; `""` = none (pass with `onChange`). |
| `defaultValue` | `string` | `""` | Uncontrolled initial selection. |
| `onChange` | `(value: string) => void` | n/a | Fired with the value (or `""` when cleared). |
| `placeholder` | `string` | `"Search…"` | Search placeholder. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Mirrors `Input`. |
| `disabled` | `boolean` | n/a | Disable the control. |
| `clearable` | `boolean` | `true` | Show a clear button once selected. |
| `emptyMessage` | `ReactNode` | `"No results"` | Dropdown empty state. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | n/a | Resting depth of the search field (`--sf-elevation-N`, same scale as Box). Omitted leaves the field flush as a groove (its default); set it to raise the control. |

**Pointer and keyboard are separate.** Hovering a row does not move the
highlight: `data-highlighted` stays where the keyboard left it (and is what Enter
commits), while CSS `:hover` shades the row under the cursor, so a mouse crossing
an open dropdown on its way elsewhere cannot discard the row you had arrowed to.
A pointer hover never scrolls the windowed list either; only keyboard and
programmatic highlight changes do, which is what keeps a stray mouse movement
from jumping the list.

**Width:** fills its container and clamps to a narrow *definite* cell (like
[Selector](#selector)). In a shrink-to-fit parent it holds a `12rem` floor
instead of collapsing to the search input's min-content; tune it with
`--sf-picker-min-inline-size`, or set an explicit `width` to pin the control.

## PieChart

`import { PieChart } from "@tarassov-ch/swiss-function/pie-chart"`

Parts of one whole as slices of a circle (issue #96): a portfolio's asset mix, a budget's split, where a quarter's revenue came from. `innerRadius` turns the pie into a donut, whose hole can carry a readout of the total or of whatever the pointer is on. Mixes in the frame / fullscreen / posture parts of `ChartScaffoldingProps` (there is no continuous axis, so no `zoomable` and no annotations, as with `SankeyChart` and `Treemap`), the shared `ChartFormatProps`, and the whole of `ChartSelectionProps`. Extends `HTMLAttributes<HTMLDivElement>`.

`PieSlice = { name: string; value: number; color?: string }`; a part that is not a positive finite number is dropped. The chart reports `PieDatum` (`{ name, value, share, index, aggregated, count }`) on hover, activate and selection.

**Reach for it for a few parts of a total the reader already understands as one whole.** Past six or seven parts the angles stop being comparable: group the tail with `maxSlices`, or reach for `Treemap` (a hierarchy, or many parts that must carry names and numbers) or `Marimekko` / a stacked `BarChart` (parts across several categories). There is no 3D, no explode and no rainbow; see [AESTHETICS.md](../AESTHETICS.md) for the stance.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` | `PieSlice[]` | n/a | The parts. Zero, negative and non-finite values are dropped. |
| `innerRadius` | `number` | `0` | Hole size as a fraction of the outer radius: `0` is the pie, anything positive the donut (`0.6` is the usual ring). Clamped to `0.9`. |
| `sort` | `"value" \| "none"` | `"value"` | `value` puts the biggest slice at the start angle and steps down, which is the order a pie is read in; `none` keeps the supplied order for data that carries its own. |
| `startAngle` | `number` | `0` | Where the first slice begins, in degrees clockwise from 12 o'clock. |
| `maxSlices` | `number` | n/a | Cap the slice count: the smallest are grouped into one remainder slice that reports how many it stands for (`datum.count`). The lever against an unreadable twenty-slice pie. |
| `otherLabel` | `string` | `"Other"` | Name of that grouped remainder. |
| `fill` | `"ramp" \| "dither"` | `"ramp"` | How a slice with no `color` is painted: the neutral ink ramp (biggest slice darkest) or the house halftone. Both step through the same ladder as `Marimekko` and a stacked `BarChart`. |
| `labels` | `"auto" \| "none"` | `"auto"` | Names printed outside the ring on each slice's mid-angle with a hairline leader, measured, ellipsized to their room (full text in a `title`) and thinned so two never collide (the bigger slice keeps its label). Never rotated. |
| `showValues` | `boolean \| "percent" \| "value" \| "both"` | `true` | What is printed after each name. `true` prints the share, which is what a pie is read for; `"both"` prints `value (share)`. |
| `legend` | `boolean` | `false` | A swatch list under the chart. Off by default since the slices carry their own names; turn it on with `labels="none"` for the compact read. |
| `center` | `ReactNode \| (focused: PieDatum \| null) => ReactNode` | n/a | Content for the hole, ignored when there is none. The function form is given the hovered or pinned slice, so the hole can read out what the pointer is on. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 14)` | px or CSS value. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Posture, mapped onto polar geometry: the pie's axis is its circumference in percent, so `full` draws a hairline tick ring around the arc (every 5%, longer at the quarters), `hover` fades that ring in on hover, and `minimal` drops both the ring and the hairlines between slices for the pure area read. |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `valueFormat` / `tickFormat` / `categoryFormat` | see [Chart formatting](#chart-formatting) | Swiss `formatNumber` | `valueFormat` retitles every printed figure and accessible name; `categoryFormat` the slice names. There is no axis to tick. |
| `onPointActivate` | `(datum: PieDatum) => void` | n/a | Click / Enter on a slice. Drill-down is an event: swap `data` yourself. |
| `renderTooltip` | `(datum: PieDatum) => ReactNode` | default formatter | Name, value, share, and the part count on a grouped remainder. |
| `selectable` | `boolean` | `false` | Click-to-freeze: a click pins a slice and opens a popover anchored to its centroid (see Scatterplot). |
| `selection` / `defaultSelection` | `PieDatum \| null` | `null` | Controlled / initial pinned slice. |
| `onSelectionChange` | `(selection: PieDatum \| null) => void` | n/a | Fires on pin, toggle and dismissal. |
| `renderSelection` | `(selection: PieDatum) => ReactNode` | `renderTooltip` | Popover body for the pinned slice. |

Every slice is a focusable `role="button"` with an accessible name (`"Equity: 482.4, 52%"`), so the chart reads and operates from the keyboard: Tab through the slices, Enter or Space activates. A slice that spans the whole turn is drawn as a closed circle (a 360° arc has the same start and end point and would draw nothing), and the last slice closes on the first, so rounding can never leave a wedge of background showing. Hovering fades the other slices; nothing moves, grows or explodes, and the fade holds still under `prefers-reduced-motion`.

Printed shares are whole percents, so four slices can print `52 / 28 / 14 / 5` and sum to 99. A part too small to round to one percent prints `<1%` rather than `0%`, so a sliver never reads as absent.

```tsx
<PieChart
  data={[
    { name: "Equity", value: 482.4 },
    { name: "Fixed income", value: 261.9 },
    { name: "Alternatives", value: 128.3 },
    { name: "Cash", value: 47.1 },
  ]}
  selectable
  onPointActivate={(d) => console.log(d.name, d.share)}
/>

<PieChart
  data={revenue}
  innerRadius={0.62}
  maxSlices={6}
  otherLabel="Rest of Europe"
  valueFormat={(v) => `CHF ${formatNumber(v)}k`}
  center={(focused) => (focused ? focused.name : "Total")}
/>
```

## PointCloud

`import { PointCloud } from "@tarassov-ch/swiss-function/point-cloud"`

3D scatter / point cloud: `series` of x/y/z points (clusters, 3-component
embeddings). Canvas2D, **orthographic (axonometric)** projection, **drag-to-rotate
only** (never auto-spins; the idle view is a fixed angle, so reduced-motion is a
no-op). Multi-series consumers pass explicit `color`s (one accent by default).
Extends `HTMLAttributes<HTMLDivElement>` (minus `onChange`).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `series` | `PointSeries[]` | n/a | `{ name; data: { x; y; z; label? }[]; color? }`. |
| `xDomain` / `yDomain` / `zDomain` | `[number, number]` | data min/max | Axis ranges. |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `pointRadius` | `number` | `3` | Dot radius (px); nearer dots a touch larger. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 16)` | Plot height. |
| `showLegend` | `boolean` | when >1 series | Series legend. |
| `renderTooltip` | `(d: PointCloudDatum) => ReactNode` | x/y/z | Custom hover tooltip. |

## PopOut

`import { PopOut } from "@tarassov-ch/swiss-function/pop-out"`

Pop content out into a separate browser window. Closed, it renders its children in place; open, it opens a same-origin popup (`window.open`, always `about:blank`), clones every `<style>` and `<link rel="stylesheet">` from the opener head into the popup (and mirrors later additions, removals, and in-place rewrites for the popup's lifetime, so Vite HMR and lazily loaded chunks stay styled), mirrors the opener's root (`<html>`) theme/palette attributes and class live (`data-theme`, `data-colors`, ... and `color-scheme`, so an app's custom palette carries over, not just light/dark), and portals the children into the popup body. The popup root is a token-themed surface (`--sf-color-bg`/`--sf-color-fg`) filling the popup viewport. `WindowArray` (`popOutable`) builds on it; extends `HTMLAttributes<HTMLDivElement>` (spread onto the popup root).

Opening must be triggered from a user gesture (toggle `open` in a click handler): the window opens in a layout effect within the same task, which keeps the browser's popup blocker quiet. A blocked `window.open` reports `onOpenChange(false, "blocked")` and the content stays in place.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `open` / `defaultOpen` / `onOpenChange` | `boolean` | `false` | Controlled/uncontrolled popup state. On close, the callback's second argument says why: `"closed"` (user closed the browser window), `"escape"` (Escape inside it), `"blocked"` (popup blocker refused). |
| `title` | `string` | `"Window"` | The popup's `document.title`. |
| `name` | `string` | generated | `window.name`. Reusing a live popup's name refocuses it instead of stacking a duplicate; keep names unique across concurrent pop-outs. |
| `rect` | `{ left?; top?; width?; height? }` | n/a | Preferred screen placement in the opener's client coordinates (best-effort; browsers clamp). |
| `features` | `string` | n/a | Raw `window.open` features string; overrides `rect` entirely. |
| `pip` | `boolean` | `false` | Prefer a chromeless Picture-in-Picture window (no address bar) where supported (Chromium, secure context); falls back to `window.open` otherwise. A `window.open` popup always shows an `about:blank` address bar that browsers do not allow hiding — this is the only way to drop it. Trade-offs: only one PiP window can exist at a time (a second pop-out closes the first), it is always-on-top, and the browser places it (so `rect`/`features` and `name` reuse do not apply). |
| `closeOnEscape` | `boolean` | `true` | Escape inside the popup closes it (reason `"escape"`). |
| `windowRef` | `Ref<Window \| null>` | n/a | The live child `Window` (`null` while closed), e.g. to `focus()` it. |
| `maximizable` | `boolean` | `true` | A Picture-in-Picture window has no OS chrome, so it cannot be maximized like a normal window. With this on, the popped content gets a corner button toggling the window between its size and the screen's work area (`resizeTo`; needs a click inside the popup, so the button lives there). A host drawing its own title bar in the popup (WindowArray) passes `false` and renders the toggle from `usePopOutWindow()`. No effect on a `window.open` popup. |

`usePopOutWindow()` returns the enclosing popped window's state for chrome rendered inside a `PopOut` (`{ window, pip, maximized, toggleMaximize }`), or `null` outside one.

Notes: the subtree **remounts** on every pop-out and return (the portal target changes documents), so lift any state you need to keep. Constructable `adoptedStyleSheets` cannot cross documents; they are serialized to text once at open, with no live sync. Library floating overlays (Menu, ContextMenu, Popover, MenuBar dropdowns, Picker/Selector, DatePicker calendar, nested Dialogs, Drawer) opened from inside popped-out content portal into the popup window, not the opener: `PopOut` publishes its body through a `PortalContainerProvider` that each overlay reads. The opener closes the popup when the `PopOut` unmounts, `open` flips off, or the opener page unloads.

## Popover

`import { Popover } from "@tarassov-ch/swiss-function/popover"`

Base UI Popover wrapper with themed styling.

**Elements / Parts:** `Root`, `Trigger`, `Portal`, `Positioner`, `Popup` (Box
elevation 3), `Title`, `Description`, `Arrow`, `Close`.

## Progress

`import { Progress } from "@tarassov-ch/swiss-function/progress"`

A progress bar: a determinate 0..100% value, or an indeterminate busy state
(`value={null}`). Wraps Base UI Progress (`role="progressbar"` + the aria value
attributes) and adds three fill treatments, tones, elevation, and four thickness
rungs. Renders a `<div>`; extends `HTMLAttributes<HTMLDivElement>` (minus `color`).
For a static measurement/gauge (disk usage, a score) rather than task completion,
Base UI's Meter is the right primitive; this component does not wrap it.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `number \| null` | n/a | Current value; `null` = indeterminate (busy). |
| `min` / `max` | `number` | `0` / `100` | Range. |
| `fill` | `"color" \| "dither" \| "animated"` | `"color"` | Solid colour, a static dither, or an animated WebGL dither (the same engine as NonIdealState/Skeleton; the ~6KB engine loads lazily and only for `"animated"`). |
| `size` | `"xs" \| "sm" \| "md" \| "lg"` | `"md"` | Bar **thickness** (~3/6/8/12px on the unit grid). This is a geometric dimension, so it carries an `xs` rung the three-rung type scale does not. |
| `tone` | `"neutral" \| "primary" \| "success" \| "warning" \| "danger"` | `"primary"` | Semantic fill colour (mirrors Chip). |
| `color` | `string` | n/a | Explicit fill colour (any CSS colour / `--sf-*` token); wins over `tone`. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | n/a | Track depth (`--sf-elevation-N`, same scale as Box); omitted = flat. |
| `showValue` | `boolean` | `false` | Inline percentage readout after the bar; hidden when indeterminate. |
| `formatValue` | `(value: number, max: number) => ReactNode` | `` `${pct}%` `` | Custom readout. |
| `effect` | `EffectName` | `"shimmer"` | `fill="animated"` only. Prefer the evenly-covered effects on a thin bar. |
| `speed` / `density` / `cellSize` / `effectOptions` | passthrough to `useDitheredFill` | `1` / `0.6` / `3` / n/a | `fill="animated"` only. |

Indeterminate bars sweep (colour/dither) or run their effect across the whole
track (animated); `prefers-reduced-motion` freezes all three to a static frame.

**Corners:** the track (and, through it, the fill and its elevation shadow) round
with `--sf-progress-radius`, defaulting to `--sf-radius-default`. Set
`--sf-progress-radius: 0` to square the bar to match the blocky dither family,
without overriding the shared `--sf-radius-default` for the whole subtree.

```tsx
<Progress value={62} fill="animated" tone="success" size="md" showValue />
<Progress value={null} />            {/* indeterminate */}
<Progress value={62} style={{ "--sf-progress-radius": 0 }} />  {/* squared */}
```

## Prose

`import { Prose } from "@tarassov-ch/swiss-function/prose"`

Virtualized Markdown document with an auto-generated heading outline and scroll-to-heading nav. Extends `HTMLAttributes<HTMLDivElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `source` | `string` | n/a | Markdown to parse (ignored if `blocks` given). |
| `blocks` | `ProseBlock[]` | n/a | Pre-parsed blocks; bypass the parser. |
| `measured` | `boolean` | `true` | Cap block width to `--sf-measure`. |
| `split` | `boolean` | `false` | 2-column grid (outline + body). In a container under 28 units wide the outline stacks above the body as a short scrolling block (`data-stacked` on the root). |

**Elements / Parts:** `Prose.Root` (context provider), `Prose.Outline`
(`ariaLabel`, default "Document outline"), `Prose.Body` (`estimateBlockSize`
default 96, `overscan` default 6).

## Radio

`import { Radio, RadioGroup } from "@tarassov-ch/swiss-function/radio"`

Base UI radio + group wrappers. `RadioGroup` forwards all Base UI RadioGroup props; `Radio` forwards Base UI Radio.Root props.

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `elevation` | `Radio` | `0 \| 1 \| 2 \| 3 \| 4` | `2` | Resting depth; sets `data-elevation`. |

## RadioTable

`import { RadioTable } from "@tarassov-ch/swiss-function/radio-table"`

A bordered, hairline-divided table of radio options, each a radio + label +
description: the "pick one, each with a title and detail" pattern (plan pickers,
settings). Built on `RadioGroup`/`Radio` (single selection, roving arrow-key
nav, radiogroup/radio roles). On a wide container it reads as a real table: the
rows share one grid (a CSS `subgrid`), so every label ends and every description
starts on the same line regardless of label width. The description text is
left-aligned and hyphenated (`hyphens: auto`, so it needs a `lang` on an
ancestor, as the app root sets). When the container is narrow the description
drops below its label (a container query on the row, the `VerticalForm.Field`
pattern, tighter), so the whole thing stays one coherent component. The whole row is the click target; the label is the radio's
accessible name.

**Elements / Parts:** `RadioTable` (Root; wraps Base UI RadioGroup, forwards
`value`/`defaultValue`/`onValueChange`/`disabled`), `RadioTable.Option`.

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `value` / `defaultValue` | `Root` | `string` | n/a | Selected value (controlled / uncontrolled), forwarded to RadioGroup. |
| `onValueChange` | `Root` | `(value) => void` | n/a | Fires with the chosen value. |
| `value` | `Option` | `string` | n/a | The value selected when this option is chosen (required). |
| `label` | `Option` | `ReactNode` | n/a | The option's title; also the radio's accessible name. |
| `description` | `Option` | `ReactNode` | n/a | Detail copy (full-strength fg). Right of the label when wide, below it when narrow. |
| `disabled` | `Option` | `boolean` | `false` | Disable just this option. |

```tsx
<RadioTable value={plan} onValueChange={setPlan}>
  <RadioTable.Option value="starter" label="Starter" description="For small teams." />
  <RadioTable.Option value="pro" label="Pro" description="Adds SSO and audit logs." />
  <RadioTable.Option value="enterprise" label="Enterprise" description="Contact sales." disabled />
</RadioTable>
```

## Reflow

`import { Reflow } from "@tarassov-ch/swiss-function/reflow"`

Responsive multi-column layout. Wide: equal-width columns side by side. When its
**container** (not the viewport) is narrower than `collapseAt`, it collapses to
either a vertical accordion or a tab switcher so you move between columns. Detection
is container-width via `ResizeObserver` (the shared `useCollapse` hook), so it works
inside sidebars/split layouts, not just full width. In a subtree hidden with
`display: none` (a tab panel kept mounted) it keeps its layout, and measures
again when shown.

`Reflow.Root` props (a discriminated union on `collapseMode`; extends `HTMLAttributes<HTMLDivElement>`):

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `collapseMode` | `"accordion" \| "tabs"` | `"accordion"` | Narrow rendering. |
| `collapseAt` | `number \| string` | `32` | Collapse threshold. `number` → `--sf-unit` multiples; `string` → any CSS length. |
| `gap` | `number \| string` | `1` | Wide column gap; `number` → `--sf-unit` multiples. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | `3` | Wide-state column heading tag. |
| `value` / `defaultValue` | `string[]` (accordion) / `string` (tabs) | first column | Open section(s) / active column. Control `value` to persist state across the breakpoint. |
| `onValueChange` | `(value: string[]) => void` (accordion) / `(value: string) => void` (tabs) | n/a | Selection callback. |
| `openMultiple` | `boolean` | `false` | Accordion only: allow several sections open. |

**Elements / Parts:** `Reflow.Column` takes `{ title: ReactNode; value?: string }` + `HTMLAttributes`.
`title` is the heading / accordion trigger / tab label. Children must be `Reflow.Column`
(fragments are flattened); pass an explicit `value` when columns are conditionally rendered.

```tsx
<Reflow.Root collapseMode="tabs" collapseAt={40}>
  <Reflow.Column title="Overview" value="overview">…</Reflow.Column>
  <Reflow.Column title="Details" value="details">…</Reflow.Column>
</Reflow.Root>
```

## SankeyChart

`import { SankeyChart } from "@tarassov-ch/swiss-function/sankey-chart"`

Weighted flows between nodes in layers (issue #95): a budget from revenue lines to cost centres to line items, fund flows from share classes through funds into strategies, a funnel, an energy balance. Nodes are columns sized by their flow, links are ribbons as thick as their value, and the layout is d3-sankey's, hand-rolled with no dependency: layer by longest path from the sources, order by barycenter relaxation, then resolve collisions. Neutral ink by default; hovering a node lights its incident ribbons and fades the rest. Mixes in the frame / fullscreen / posture parts of `ChartScaffoldingProps` (there is no continuous axis, so no `zoomable` or annotations) and the shared click-to-freeze `ChartSelectionProps`. Extends `HTMLAttributes<HTMLDivElement>`.

`SankeyNode = { id: string; name?: string; layer?: number; color?: string }`, `SankeyLink = { source: string; target: string; value: number; color?: string }`. The chart reports `SankeyDatum`, a `SankeyNodeDatum` (`{ kind: "node", id, name, layer, valueIn, valueOut, value }`) or a `SankeyLinkDatum` (`{ kind: "link", source, target, sourceName, targetName, value, shareOfSource, shareOfTarget, cyclic }`), on hover, activate and selection. `Flows` and `BridgeChart` read change along time; this reads flow between categories.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `nodes` | `SankeyNode[]` | n/a | A pinned `layer` fixes a node's column; `color` feeds the node and `linkFill="source"` / `"target"`. |
| `links` | `SankeyLink[]` | n/a | `value` must be positive. Links to unknown ids are dropped, a link that closes a cycle is drawn dashed but takes no part in the layering; each case logs a dev warning. |
| `align` | `"left" \| "right" \| "center" \| "justify"` | `"justify"` | Column alignment: `justify` moves every sink to the last column, `left` / `right` pack toward one side, `center` pulls late sources up against their targets. |
| `nodeWidth` | `number` | `12` | Node (column) thickness in px. |
| `nodePadding` | `number` | `8` | Vertical gap between the nodes of one column in px. |
| `sort` | `"auto" \| "none" \| (a, b) => number` | `"auto"` | Node order within a column: the relaxation reorders (`auto`), the input order holds (`none`), or a comparator over the laid-out nodes (`value`, `name`, `layer`) fixes it. |
| `iterations` | `number` | `6` | Relaxation passes of the barycenter ordering. More untangle denser graphs. |
| `linkFill` | `"neutral" \| "source" \| "target" \| "dither"` | `"neutral"` | Ribbon paint: translucent ink, the source or target node's colour, or the house halftone dot field. A link's own `color` wins. |
| `labels` | `"auto" \| "none"` | `"auto"` | Node names outside the diagram on the first and last columns and to the right of a node elsewhere; measured, ellipsized to their room, and thinned per column so two never overlap (the bigger node keeps its label). |
| `showValues` | `boolean` | `false` | Print each node's flow (mono, tabular) after its name. `scaffolding="full"` prints it too. |
| `valueFormat` | `(value: number) => string` | `formatNumber` | Formats printed and tooltip values (Swiss thousands by default). |
| `height` | `number \| string` | `calc(var(--sf-unit) * 14)` | px or CSS value. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Posture: `full` outlines the nodes and prints their values. |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding. |
| `onPointActivate` | `(datum: SankeyDatum) => void` | n/a | Click / Enter on a node or a ribbon. Drill-down is an event: swap the data yourself. |
| `renderTooltip` | `(datum: SankeyDatum) => ReactNode` | default formatter | A node shows its totals in and out; a ribbon its value and its share of the source. |
| `selectable` | `boolean` | `false` | Click-to-freeze: a click pins a node or a ribbon and opens a popover anchored to it (see Scatterplot). |
| `selection` / `defaultSelection` | `SankeyDatum \| null` | `null` | Controlled / initial pinned mark. |
| `onSelectionChange` | `(selection: SankeyDatum \| null) => void` | n/a | Fires on pin, toggle and dismissal. |
| `renderSelection` | `(selection: SankeyDatum) => ReactNode` | `renderTooltip` | Popover body for the pinned mark. |

Every node and ribbon is a focusable `role="button"` with an accessible name (`"Source to Target: value"` for a ribbon), so the diagram reads and operates from the keyboard: Tab through the marks, Enter or Space activates. Nothing animates position; only the lit / faded opacities fade, and they hold still under `prefers-reduced-motion`.

```tsx
<SankeyChart
  nodes={[
    { id: "revenue", name: "Revenue" },
    { id: "ops", name: "Operations" },
    { id: "rnd", name: "R&D" },
    { id: "salaries", name: "Salaries" },
    { id: "cloud", name: "Cloud" },
  ]}
  links={[
    { source: "revenue", target: "ops", value: 60 },
    { source: "revenue", target: "rnd", value: 40 },
    { source: "ops", target: "salaries", value: 60 },
    { source: "rnd", target: "salaries", value: 30 },
    { source: "rnd", target: "cloud", value: 10 },
  ]}
  showValues
  selectable
  onPointActivate={(d) => console.log(d.kind, d)}
/>
<SankeyChart nodes={funds} links={flows} linkFill="target" align="left" sort={(a, b) => b.value - a.value} />
```

## Scatterplot

`import { Scatterplot } from "@tarassov-ch/swiss-function/scatterplot"`

Responsive scatter plot with optional lines, multi-series, scaffolding modes, and a hover tooltip. Extends `HTMLAttributes<HTMLDivElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `series` | `ScatterSeries[]` | n/a | `{ name, data: { x: number\|Date, y, label? }[], color?, showLine?, showPoints?, lineStyle?, lineWidth? }`. `lineStyle` is `"solid"` (default) / `"dashed"` / `"dotted"` (dashes are screen px, constant through zoom); `lineWidth` in px (default `1.5`). |
| `xDomain` | `[number, number] \| [Date, Date]` | auto-fit | Detects date vs numeric. With `zoomable`, this is the controlled visible window (pair with `onXDomainChange`). |
| `yDomain` | `[number, number]` | auto-fit | Y range. While zoomed, auto-fit follows the visible window (padded, not zero-anchored). |
| `xLabel` / `yLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | px or CSS value. |
| `showLegend` | `boolean` | `true` when >1 series | Legend below the x-axis. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | Axis posture. In full mode, axes are adaptive: tick step/precision recompute from the domain and pixel density; date axes walk a calendar ladder (5 min → hour → day → month → year) with promoted (bolder) boundary ticks; tiny-span-at-large-magnitude windows factor a shared offset into a corner readout. The idle axis prints the data's minimum and maximum: when the two labels would touch (a flat series under a shared domain, a plot narrower than two labels) they are moved apart while their tick marks stay on the data, and an axis too short for both prints the maximum alone. |
| `zoomable` | `boolean` | `false` | Interactive viewport: wheel zooms at the cursor (plain wheel after a click; ctrl/⌘+wheel and pinch always), drag pans, double-click resets; ←/→ `+` `-` `0` on the focused chart; `aria-live` range announcements; Reset button while zoomed. Series past ~4 points/px decimate (min/max per pixel column, spikes survive). |
| `zoomOutLimit` | `number` | `1` | How far zoom-out may go **past** the data (into empty margin to the sides), as a multiple of the x span; `Infinity` = arbitrary. `1` stops at the data. Reset still returns to the data. |
| `onXDomainChange` | `(domain: [number, number] \| [Date, Date] \| null) => void` | n/a | Fires on every viewport change (`null` = reset). Semantic-zoom hook: load finer-grained data when the window narrows. |
| `annotations` | `ChartAnnotation[]` | n/a | Serializable, data-anchored overlay: `hline`/`vline`/`line`/`rect`/`text`/`measure` (Δx/Δy/Δ% ruler). Anchors are data values, so drawings survive zoom/pan/resize. The array is the document, so persist it as-is. A label that would print over an earlier annotation's label takes the other side of its anchor (below its line, left of a `vline`); the choice follows the array order alone, so a persisted set renders the same on every load. |
| `onAnnotationsChange` | `(annotations: ChartAnnotation[]) => void` | n/a | With `controls`, enables annotation **editing** (see below). Fires with the complete next array. |
| `controls` | `boolean` | `false` | On-chart toolbar overlay: zoom-to-region mode (arm, then drag the band to zoom to; Escape disarms), step zoom out, Reset (when `zoomable`) + the annotation tool palette (when `onAnnotationsChange` is set). Absorbs the corner Reset button. On a plot narrower than the palette (a phone) the toolbar takes a compact form on one row: a tool key that shows the armed tool and opens a menu of the tools by name, Reset, and Delete while an annotation is selected. The zoom keys move into that menu for a mouse and drop out for a finger, which pinches. The same on every chart with `controls`. |
| `fullscreen` | `boolean` | `false` | Maximize-to-viewport toggle in the corner; Escape exits. |
| `frame` | `boolean` | `false` | 1px structural border + padding; the chart reads as a panel. |
| `onPointActivate` | `(datum: ScatterDatum & { series: string }) => void` | n/a | Click/Enter on a point, a drill-down hook. |
| `renderTooltip` | `(datum: ScatterDatum & { series: string }) => ReactNode` | mono `(x, y)` | Custom tooltip. |
| `selectable` | `boolean` | `false` | Click-to-freeze selection: a click pins the mark and opens a popover anchored to it (unlike the hover tooltip, it stays open) that **tracks the mark through zoom/pan**; the mark keeps an accent ring. While a mark is pinned its hover tooltip stays hidden, so the popover's content is never covered. Dismiss by clicking the mark again, clicking away, Escape, or the popover's ✕. |
| `selection` / `defaultSelection` | `ChartSelection \| null` | `null` | The pinned mark, controlled / uncontrolled. `ChartSelection` is the same datum-with-series object the chart's activate callback emits. |
| `onSelectionChange` | `(selection: ChartSelection \| null) => void` | n/a | Fires when the pin changes (click pins/toggles it, or a dismissal clears it). |
| `renderSelection` | `(selection: ChartSelection) => ReactNode` | falls back to `renderTooltip` | Popover body for the pinned mark — richer or interactive (links, buttons) than the hover tooltip. |

**Chart selection** (`selectable`, the shared `ChartSelectionProps` mixin) is uniform across the 2D data charts — `Scatterplot`, `BarChart`, `CandlestickChart`, `BridgeChart`, and `Heatmap` — so "click a mark to pin an anchored popover" is a property of any of them, not a lucky few. The popover routes through the house `Popover` (so it clears a Dialog / Fullscreen and follows into a `PopOut`); its anchor is re-derived from the mark's data coordinates every render, which is what makes it track zoom/pan. Single-selection; supply `renderSelection` for interactive content.

**Annotation editing** (`controls` + `onAnnotationsChange`): arm a tool in the toolbar: trend line, region and measure draw by drag (a stray click under 4px creates nothing), horizontal/vertical lines place on click, the text tool opens an inline note input (Enter commits, Escape cancels). After each draw the tool snaps back to *select* and the new annotation (with a generated `id`) is selected. In select mode, click an annotation to select it (endpoint drag handles appear; drag the body to move; drags commit once on pointerup), Delete removes, Escape cancels/disarms/deselects in that order, double-click a text note to re-edit it. While a tool is armed, drag-pan and double-click-reset are suspended (wheel zoom stays live); while editing is enabled, the wide hit strokes around annotations take hover precedence over nearby data points.

## Selector

`import { Selector } from "@tarassov-ch/swiss-function/selector"`

Opinionated, controlled multi-select built on a Base UI Combobox. Extends `HTMLAttributes<HTMLDivElement>` (minus `onChange`). `SelectorItem = string | { value, label, group? }`.

**The dropdown's affordance:** the field ends in a chevron that opens the list and turns over while it is open. Base UI keeps it out of the tab order and leaves the semantics on the input, so it reads as a marker one can also click. The glyph goes through the `chevronDown` slot, so an [`IconProvider`](#icon) swaps it with the rest of a consumer's set. Every layout carries it: the panel's search field, the inline tag input and the compact count.

**Pointer and keyboard are separate**, exactly as in [Picker](#picker): hovering
a row shades it through CSS `:hover` but leaves `data-highlighted` where the
keyboard put it, and a pointer hover never scrolls the windowed list.

**Groups:** an item's optional `group` files it under a section header in the dropdown (its items indent one unit under the header), exactly as in [Picker](#picker): same-group items cluster (groups in first-appearance order), ungrouped items list first headerless, a group disappears with its last filtered-out item, and keyboard navigation skips the headers (which are visual only; the windowed listbox stays flat for assistive tech). **Clicking a header toggles the whole group** over its currently visible (filtered) items: it selects the missing ones, or deselects them all when every one is selected. This is a pointer shortcut; keyboard selection stays per item.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `SelectorItem[]` | n/a | Choices. |
| `value` | `string[]` | n/a | Controlled selection (pass with `onChange`). |
| `defaultValue` | `string[]` | `[]` | Uncontrolled initial selection. |
| `onChange` | `(value: string[]) => void` | n/a | Fired with the full selected set. |
| `placeholder` | `string` | `"Search…"` | Search placeholder. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Mirrors `Input`. |
| `layout` | `"panel" \| "inline" \| "compact"` | `"panel"` | See below. |
| `disabled` | `boolean` | n/a | Disable the control. |
| `emptyMessage` | `ReactNode` | `"No results"` | Dropdown empty state. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | n/a | Resting depth of the search field (`--sf-elevation-N`, same scale as Box); applies in every `layout`. Omitted leaves the field flush as a groove; set it to raise the control. |
| `bucketLabel` | `ReactNode` | `"Selected"` | Bucket heading, `panel` only. |
| `compactLabel` | `(count: number) => ReactNode` | `` `${n} item(s)` `` | Count wording, `compact` only. |

**Layouts:** `panel` (search + chip bucket below), `inline` (chips inside the
field, one row, overflow shows a trailing `⋯`; the chips past the cut are
`inert`, so a remove key nobody sees takes no tap and no Tab stop), `compact`
(collapses to "N items" + Clear for tight spaces; review/uncheck in the
dropdown).

**Width:** the control fills its container (`inline-size: 100%`) and, in a
narrow *definite* cell, clamps to fill it rather than overflow. In a
shrink-to-fit parent (an inline-flex toolbar, a float, an `auto` grid track),
where `100%` is inert, `panel` and `inline` hold a `12rem` floor instead of
collapsing to the search input's min-content; set
`--sf-selector-min-inline-size` (e.g. `0`) to change it. `compact` opts out of
the floor by design: its root shrinks to content so it tucks into a toolbar, but
a `width`/`inline-size` set on the control (className or inline style) wins and
the field fills it. It is never narrower than its count, Clear and chevron
(`min-inline-size: min-content`): only the search input gives way, so put it
in a row that wraps when the row can run out of room. To pin an exact width in any layout, set `width`/`inline-size`
on the control (it wins over the fill).

```tsx
<Selector layout="compact" items={cities} value={value} onChange={setValue}
          compactLabel={(n) => `${n} cities`} />
```

## Skeleton

`import { Skeleton } from "@tarassov-ch/swiss-function/skeleton"`

Animated loading placeholder (shimmer, or a NonIdealState-style dithered effect). Extends `HTMLAttributes<HTMLElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `shape` | `"rect" \| "circle" \| "pill"` | `"rect"` | rect is sharp; circle/pill rounded. |
| `width` / `height` | `number \| string` | n/a | `number` → `--sf-unit` multiples; `string` → raw CSS. |
| `size` | `number \| string` | n/a | Shorthand for `width = height`. |
| `effect` | `EffectName` | n/a | Dithered effect instead of shimmer. |
| `speed` | `number` | n/a | Effect speed (with `effect`). |
| `density` | `number` | `0.6` | Effect coverage (with `effect`). |
| `cellSize` | `number` | n/a | Dither cell px (with `effect`). |
| `effectOptions` | `EffectOptions` | n/a | Advanced tuning (with `effect`). |
| `render` | `RenderProp` | `<div />` | Base UI render prop. |

## Slider

`import { Slider } from "@tarassov-ch/swiss-function/slider"`

Pick a value, or a `[start, end]` range, along a continuous scale by dragging.
Wraps Base UI Slider (`role="slider"` + the aria value attributes, keyboard
control) and dresses it as an instrument-panel fader: a recessed slot, a
sharp-cornered accent fill, and a square, raised fader-cap thumb. Renders a
`<div>`; extends `HTMLAttributes<HTMLDivElement>` (minus `color`/`defaultValue`).
Drops into `Field` for a labelled row. For a stepped percentage/PIN-style input
reach for `DigitInput`; this is for a dragged value.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` / `defaultValue` | `number \| number[]` | n/a | A two-entry array makes it a range (two thumbs). Keep the arity stable across renders. |
| `onValueChange` | `(value: number \| number[]) => void` | n/a | Fires live (drag / keyboard / track press). |
| `onValueCommitted` | `(value: number \| number[]) => void` | n/a | Fires once on pointer-up. |
| `min` / `max` | `number` | `0` / `100` | Range. |
| `step` | `number` | `1` | Snap increment. |
| `largeStep` | `number` | `10` | PageUp/PageDown and Shift+Arrow. |
| `minStepsBetweenValues` | `number` | `0` | Minimum gap between the two thumbs of a range. |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Vertical has a default length of `12rem` (see `--sf-slider-length`). |
| `disabled` | `boolean` | `false` | Dims and blocks interaction. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Track thickness + thumb size on the unit grid (matches the Input ladder). |
| `tone` | `"neutral" \| "primary" \| "success" \| "warning" \| "danger"` | `"primary"` | Semantic accent (mirrors Progress/Chip). |
| `color` | `string` | n/a | Explicit accent (any CSS colour / `--sf-*` token); wins over `tone`. |
| `fill` | `"color" \| "dither" \| "none"` | `"color"` | Solid, the house halftone dot field, or `"none"` to hide the fill (thumb as a marker over a custom track). |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `2` | Resting depth of the thumb (`--sf-elevation-N`, same scale as Box). |
| `marks` | `boolean \| Array<number \| { value, label }>` | n/a | Ticks: `true` = one per step (capped at 40), or explicit values / labels. |
| `valueLabel` | `"hover" \| "always" \| "off"` | `"hover"` | The floating mono value bubble above the active thumb. |
| `formatValue` | `(value: number) => ReactNode` | raw number | Formats the bubble and tick labels. |
| `format` / `locale` | `Intl.NumberFormatOptions` / `Intl.LocalesArgument` | n/a | Intl formatting for the value bubble / aria text. |
| `name` / `form` | `string` | n/a | Form integration (submits the value). |
| `thumbCollisionBehavior` | `"push" \| "swap" \| "none"` | `"push"` | How range thumbs behave when they meet. |
| `surface` | `"flat" \| "dish" \| "dome"` | `"flat"` | The face of the thumb cap (`lib/surface`); a fader cap is flat-topped by default. |
| `curve` | `number` | `1` | Amplitude of the face ramp as a multiple of `--sf-curve` (2 doubles it, 0 flattens). Sets `--sf-curve-scale` on the root. |

The thumb tracks the pointer 1:1 (no easing on position); only depth, colour, and
the value bubble animate, and all motion respects `prefers-reduced-motion`. The
focus ring lights on keyboard focus, not pointer drag.

**Corners:** the track and thumb round with `--sf-slider-radius`, defaulting to
`--sf-radius-default`. Set `--sf-slider-radius: 0` to square them to match the
blocky dither family, without overriding the shared radius for the subtree.
`--sf-slider-track-thickness` / `--sf-slider-thumb-size` override the size-rung
dimensions; `--sf-slider-length` sets the vertical track length (default `12rem`).

**Custom track:** `--sf-slider-track-bg` repaints the slot (it is a `background`,
so it accepts a gradient) and `--sf-slider-track-shadow` overrides its recess.
With `fill="none"` this turns the slider into a marker over any ramp, e.g. the
`ColorPicker` channel sliders.

```tsx
<Slider defaultValue={40} tone="primary" />
<Slider
  fill="none"
  min={0}
  max={360}
  defaultValue={210}
  style={{ "--sf-slider-track-bg": "linear-gradient(to right, red, lime, blue, red)" }}
/>
<Slider defaultValue={[25, 70]} minStepsBetweenValues={5} valueLabel="always" />
<Slider defaultValue={5} min={0} max={10} step={1} marks />
<Slider orientation="vertical" defaultValue={40} />
<Slider defaultValue={62} fill="dither" style={{ "--sf-slider-radius": 0 }} />
```

## Slopegraph

`import { Slopegraph } from "@tarassov-ch/swiss-function/slopegraph"`

Change or rank between two or more states, after Tufte: every entity is a thin
line between columns, and its name and number are the axis. No gridlines, no
value axis; the column headers sit at the top, the labels are typographically
aligned to the line ends (name then number before the first column, number then
name after the last, numbers alone on inner columns), ties stack a label height
apart, and when the height cannot hold every name the names thin (highlighted,
top and bottom survive) while the lines stay. With more than two columns and
`y="rank"` it is the bump chart. Renders a `<div>`; extends
`HTMLAttributes<HTMLDivElement>` (minus `onChange`), the frame / fullscreen /
posture parts of the shared chart scaffolding, and `ChartSelectionProps`. There
is no continuous axis to window, so `zoomable` and annotations are not offered.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `columns` | `string[]` | required | The states, left to right (two or more), drawn as headers. |
| `series` | `{ name, values: (number \| null)[], color? }[]` | required | One entity per series, one value per column. A `null` breaks the line at that column; an isolated value draws a point. `color` wins over `tone` and `highlight`. |
| `y` | `"value" \| "rank"` | `"value"` | Plot the values, or each column's competition rank with 1 at the top (the bump chart). |
| `labels` | `"both" \| "start" \| "end" \| "none"` | `"both"` | Which outer columns carry the names. |
| `showValues` | `boolean` | `true` | Print the values: beside the names on the outer columns, centred over a halo on inner columns. |
| `valueFormat` | `(value: number) => string` | `formatNumber` | Formats every printed value and the default tooltip. |
| `highlight` | `string[]` | n/a | These entities in the accent (1.5px, semibold labels); the rest in neutral ink. |
| `tone` | `"direction" \| "none"` | `"none"` | `"direction"` colours each line by its first-to-last change: rising in success, falling in danger, flat in neutral ink. For ranks a smaller number is a rise. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 12)` | Component height. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | The column rules: never, on hover, always. |
| `frame` / `fullscreen` | `boolean` | `false` | The shared chart frame and the maximize toggle. |
| `xLabel` / `yLabel` | `string` | n/a | A caption under the plot / a rotated label at the left. |
| `onPointActivate` | `(datum: SlopeDatum) => void` | n/a | Click / Enter on a line. The datum carries the entity, the nearest column and its value there, plus every column's value. |
| `renderTooltip` | `(datum: SlopeDatum) => ReactNode` | name + every column's value | Hover tooltip, anchored at the nearest column point. |
| `selectable` / `selection` / `defaultSelection` / `onSelectionChange` / `renderSelection` | `ChartSelectionProps<SlopeDatum>` | off | Click-to-freeze: pins the entity (a heavier line, an accent ring on the column point) and opens a popover there. |

Hovering a line keeps its ink and steps the others back; the tooltip anchors on
the column nearest the pointer. Every line is keyboard-reachable (focus shows
its tooltip at the first column, Enter activates). Label widths are measured
and ellipsized against a gutter capped at a third of the plot, with the full
name in the tooltip.

```tsx
<Slopegraph
  columns={["1970", "1979"]}
  series={[
    { name: "Sweden", values: [46.9, 57.4] },
    { name: "Britain", values: [40.7, 39.0] },
    { name: "Japan", values: [20.7, 26.6] },
  ]}
  tone="direction"
  valueFormat={(v) => v.toFixed(1)}
  height={320}
/>
<Slopegraph columns={["R1", "R2", "R3", "R4"]} series={standings} y="rank" highlight={["Zurich"]} />
```

## Spinner

`import { Spinner } from "@tarassov-ch/swiss-function/spinner"`

An animated monospace glyph spinner (CLI-style) for inline "busy" feedback
(`role="status"`). Cycles a short frame sequence; honors `prefers-reduced-motion` by
holding one static frame. Inherits `currentColor` and (by default) the surrounding
font size. Extends `HTMLAttributes<HTMLSpanElement>` (minus `children`).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `SpinnerVariant` | `"braille"` | Which glyph animation (see list). |
| `speed` | `number` | `1` | Speed multiplier (2 = twice as fast). |
| `label` | `string` | `"Loading…"` | Accessible name (`aria-label`). |
| `size` | `"sm" \| "lg"` (or `"md"`) | inherit | Glyph size; omit to inherit the surrounding font size. |
| `color` | `string` | inherit | Glyph color: any CSS color/token (e.g. `var(--sf-color-primary)`). Omit to inherit `currentColor`. |

**Variants (28):** `braille`, `line`, `blocks` (density shades), `bars`, `grow`,
`bounce`, `arrow`, `quadrant`, `triangle`, `circle`, `corners`, `pipe`, `star`,
`toggle`, `dots`, `pulse`, `scanner`, `arrowDouble`, `caret`, `trigram`, `dqpb`,
`arc`, `clockface`, `balloon`, `weave`, `boxCorners`, `quadrantHeavy`, `static`.

Also exported: `useSpinnerFrame(variant?, speed?): string`, the cycling glyph as a
hook, to embed a spinner inline in any component without the wrapper.

## SplitPane

`import { SplitPane } from "@tarassov-ch/swiss-function/split-pane"`

A resizable split layout: a `SplitPane.Main` region and a collapsible `SplitPane.Panel` that **pushes** the main content aside (in document flow, not an overlay). Drag the divider to resize; closed → the panel collapses to zero and Main reclaims the space. A closed panel is `inert`: its content stays mounted, so its state survives, but it is out of the tab order and the accessibility tree. It turns inert as it starts to close and stops as it starts to open. Fills its parent, so give the parent a height.

**Parts:** `SplitPane` (root), `SplitPane.Main`, `SplitPane.Panel`. Also exports a `useSplitPane()` hook (`{ side, open, size, setOpen }`) for a close button inside the panel.

| Prop (root) | Type | Default | Notes |
| --- | --- | --- | --- |
| `side` | `"left" \| "right" \| "top" \| "bottom"` | `"right"` | Edge the panel sits on. |
| `open` / `defaultOpen` / `onOpenChange` | n/a | n/a | Panel open state (controlled or uncontrolled). |
| `resizable` | `boolean` | `true` | Drag the divider to resize; `false` removes it. |
| `size` | `number \| string` | n/a | Controlled panel size: px, or a percentage of the container (`"30%"`). The panel follows the pointer while a drag lasts, then shows what the owner sets from `onSizeChange`. |
| `defaultSize` | `number \| string` | `320` | Initial size when uncontrolled: px, or a percentage of the container (`"30%"`), which the panel keeps as the container resizes. Remembered across open/close. |
| `minSize` / `maxSize` | `number` | `200` / n/a | px clamps. `maxSize` is also capped to the container minus `minMainSize`, and so is a px panel in a container that has shrunk below it (it comes back when there is room again). |
| `minMainSize` | `number` | `96` | The least the main pane keeps, in px. |
| `overlayAt` | `number \| string \| false` | `20` | Below this container extent along the split (`number` → `--sf-unit` multiples: 400px compact, 480px comfortable) the panel lies over the main pane instead of pushing it. `false` pushes at every width. |
| `onSizeChange` | `(px: number, fraction: number) => void` | n/a | Fired when a resize settles or a keyboard step lands, with the size in px and as a fraction of the container (persist the fraction to restore a percentage size). |

The divider is `role="separator"` with `aria-orientation` + `aria-valuenow/min/max`, focusable, and resizes with the arrow keys. The collapse/expand animates `inline-size`/`block-size` (instant under `prefers-reduced-motion`; no transition while dragging).

```tsx
const [open, setOpen] = useState(true);
<div style={{ height: "100vh" }}>
  <SplitPane side="right" open={open} onOpenChange={setOpen}
    defaultSize={360} minSize={280} maxSize={640} onSizeChange={persist}>
    <SplitPane.Main><YourApp onToggle={() => setOpen(o => !o)} /></SplitPane.Main>
    <SplitPane.Panel><Inspector /></SplitPane.Panel>
  </SplitPane>
</div>
```

**Overlay.** In a container narrower than `overlayAt` there is no room for two
panes, so the main pane keeps the whole container and the panel lies over it
from its edge, as a drawer does, up to a 48px strip of the main pane. A tap on
that strip, or Escape with focus inside the split, closes the panel through
`onOpenChange`. There is no divider and no resizing while overlaid;
`useSplitPane().overlay` and `data-overlay` on the root report the state (show
a close key in the panel when it is set). `ChatDrawer` is built on SplitPane
and behaves the same way.

## Stack

`import { Stack } from "@tarassov-ch/swiss-function/stack"`

A resize-aware fill/stretch layout (issue #74): lay children in a column (or
row), where every child keeps its natural size and a region wrapped in
`Stack.Fill` stretches to absorb the remaining space and stays locked to the
edge as the container (a resizable `Dialog.Popup`, a panel) resizes. It
encapsulates the fiddly flex + `min-*-size: 0` chain this pattern needs by
hand, where forgetting one `min-block-size: 0` silently collapses the fill. Pair
with `<TextEdit fill />` inside `Stack.Fill` for a "this field grows to the
bottom edge" region that reads declaratively.

**Elements / Parts:** `Stack` (Root) + `Stack.Fill` (the growing region; its lone
child fills it in turn).

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `direction` | `Stack` | `"vertical" \| "horizontal"` | `"vertical"` | Main axis: a column or a row. |
| `gap` | `Stack` | `number` | `0` | Gap between children, in `--sf-unit` multiples. |
| `fill` | `Stack` | `boolean` | `false` | Make the stack itself grow to fill its parent (as a flex item, and as a definite-size block/grid child). Set it on the body of a resizable region so the `Stack.Fill` inside has room to expand into. |

`Dialog.Popup` is a flex column, so a `<Stack fill>` dropped in as its body works
directly. With no growing child the parts keep their natural height, so plain
dialogs are unchanged.

```tsx
<Dialog.Popup draggable resizable defaultHeight={360}>
  <Dialog.Handle><Dialog.Title>Add adjustment</Dialog.Title></Dialog.Handle>
  <Stack fill gap={0.75}>
    <Field><Field.Label>Amount</Field.Label><Input /></Field>
    <Stack.Fill>{/* label + */}<TextEdit fill /></Stack.Fill>
    <div style={{ display: "flex", justifyContent: "flex-end" }}>
      <Dialog.Close render={<Button>Save</Button>} />
    </div>
  </Stack>
</Dialog.Popup>
```

For a header + a single scrollable body, reach for `Pane` (the fixed "auto / 1fr"
recipe) instead.

## Stat

`import { Stat } from "@tarassov-ch/swiss-function/stat"`

A statistic / KPI card: a labelled figure with an optional change indicator,
sparkline, leading icon, and caption. For dashboards, in the house aesthetic
(tabular mono value, sharp corners, colour only where it means a status). Renders
a `<div>`; extends `HTMLAttributes<HTMLDivElement>` (minus `title`). Colour is
reserved for the delta (good / bad) and an optional status `tone`; the value and
label are never greyed (only the caption is). Lay several out with `Stat.Group`.

A **numeric `value`** is formatted in Swiss typography (apostrophe thousands
separator, period decimal: `1'284'500`) via the exported `formatNumber` helper;
`decimals` and `valueUnit` shape it. Pass a `ReactNode` instead to format it
yourself.

The **delta** encodes a change: its sign picks the arrow (up / down / flat) and
`goodDirection` decides the good/bad colour, so an increase in a "lower is
better" metric (churn, latency) reads red. The arrow carries direction, so the
default delta text is the unsigned, Swiss-formatted magnitude (`12.5%`). A
non-finite `delta` renders no indicator.

| Prop (`Stat`) | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `ReactNode` | n/a | The metric name (rendered as a compact label). The label row (icon and label) renders only when one of them is given; the rows sit on the unit grid (label 1u, figure 1.5u at `sm`/`md`, footer 1u, sparkline 1.5u, half-unit gaps), so a Stat is a whole number of units at every size. |
| `value` | `number \| ReactNode` | n/a | The figure. A `number` is Swiss-formatted (`1'284'500`); a `ReactNode` is rendered as-is. Tabular mono either way. One line, never cut: in a card too narrow for it the figure shrinks to fit, down to two fifths of its size, while the line height (and so the card's height) stays. |
| `decimals` | `number` | n/a | Fixed decimal places for a numeric `value`. |
| `valueUnit` | `string` | n/a | Unit appended to a numeric `value` (e.g. `"CHF"`), after a no-break space. |
| `delta` | `number` | n/a | Signed change vs the previous period (non-finite → no indicator). |
| `deltaLabel` | `ReactNode` | magnitude + `deltaUnit` | Override the delta text. |
| `deltaUnit` | `string` | `"%"` | Appended to the default delta text; `""` for absolute. |
| `goodDirection` | `"up" \| "down"` | `"up"` | Which direction reads as good (`"down"` for churn / latency / cost). |
| `caption` | `ReactNode` | n/a | A secondary line under the value (muted). |
| `icon` | `ReactNode` | n/a | A leading glyph beside the label (pass an `Icon` element). |
| `trend` | `number[]` | n/a | A sparkline series (needs 2+ finite points; non-finite dropped). |
| `trendType` | `"line" \| "bar"` | `"line"` | Sparkline shape (bars measure from a zero baseline). |
| `tone` | `"neutral" \| "primary" \| "success" \| "warning" \| "danger"` | `"neutral"` | Colours the value for a status metric. |
| `size` | `"xs" \| "sm" \| "md" \| "lg" \| "xl"` | `"md"` | Value scale (`xs` for dense grids, `xl` for a hero metric). |
| `elevation` | `0..5` | n/a | Render as a standalone card (border + surface + depth). Omit inside a `Stat.Group`. |
| `align` | `"start" \| "center"` | `"start"` | Content alignment. |

`formatNumber(value, { decimals?, maximumFractionDigits? })` (from
`@tarassov-ch/swiss-function` or `.../lib/format`) is the standalone Swiss number
formatter: apostrophe thousands, period decimal, deterministic (no `Intl`/ICU
dependency). Use it anywhere you render a number.

`Stat.Group` is a responsive, hairline-divided panel; the cards reflow as it
narrows (container-driven, no media queries).

| Prop (`Stat.Group`) | Type | Default | Notes |
| --- | --- | --- | --- |
| `columns` | `number` | auto | Fixed column count. Omit for a responsive `auto-fit` grid. |
| `minColumnWidth` | `number` | `12` | Min column width in `--sf-unit` multiples (responsive grid only). |
| `dividers` | `boolean` | `true` | Hairline dividers between cards. |
| `elevation` | `0..5` | `1` | Panel depth. |

```tsx
<Stat.Group>
  <Stat label="Revenue" value="1.28M CHF" delta={12.5} caption="vs last month" trend={revenue} />
  <Stat label="Active users" value="8,204" delta={8.1} icon={<User />} />
  <Stat label="Churn" value="2.1%" delta={-0.3} goodDirection="down" trend={churn} />
</Stat.Group>
```

## StreamingTerminalText

`import { StreamingTerminalText } from "@tarassov-ch/swiss-function/streaming-terminal-text"`

Reveals text character-by-character with a shade-block tail (terminal typewriter). Extends `HTMLAttributes<HTMLDivElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `content` | `string` | n/a | Full text received so far (grows as chunks arrive). |
| `isComplete` | `boolean` | n/a | True once no more text will arrive. |
| `mode` | `"dramatic" \| "stream"` | `"dramatic"` | Reveal cadence. `"dramatic"` reveals one character per tick (a steady shimmer, good for scripted text). `"stream"` reveals everything except the shade tail each tick, so the text tracks a live token stream as it arrives instead of lagging then bursting to catch up at the end. |
| `tailLength` | `number` | `3` | Unrevealed letters held in the tail. |
| `charIntervalMs` | `number` | `64` | Ms per tick. |
| `shadeRamp` | `string[]` | `["▒", "▓"]` | Shade glyphs, far → near. |
| `spacePlaceholder` | `string` | `" "` | Glyph filling spaces in the tail. |
| `variant` | `"prose" \| "terminal"` | `"prose"` | The markdown reading, forwarded to [`Markdown`](#markdown). |

## Surface

`import { Surface } from "@tarassov-ch/swiss-function/surface"`

3D surface `z = f(x,y)` for intrinsically-3D data (response/optimization surfaces,
terrain) where flattening loses meaning, otherwise prefer the flat `Heatmap`.
Canvas2D, **orthographic (axonometric)** projection (no perspective distortion, so
lengths stay comparable, like a CAD drawing), flat-shaded with a single-hue height
ramp, a measured cube frame with axis ticks, and **drag-to-rotate only** (never
auto-spins; idle = a fixed angle, so reduced-motion is a no-op). Data is the
`GridData` shape (`{ x: number[]; y: number[]; z: number[][] }`, `z[j][i]` at
`x[i]`,`y[j]`). Extends `HTMLAttributes<HTMLDivElement>` (minus `onChange`).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` | `GridData` | n/a | The gridded heights. |
| `zDomain` | `[number, number]` | data min/max | Height range for the ramp. |
| `wireframe` | `boolean` | `true` | Hairline mesh over the shaded surface. |
| `colorScale` | `[string, string]` | primary tint → primary | `[low, high]` height-ramp colors. |
| `xLabel` / `yLabel` / `zLabel` | `string` | n/a | Axis labels. |
| `height` | `number \| string` | `calc(var(--sf-unit) * 16)` | Plot height. |
| `renderTooltip` | `(d: SurfaceDatum) => ReactNode` | x/y/z | Custom hover tooltip. |

## Switch

`import { Switch } from "@tarassov-ch/swiss-function/switch"`

Toggle switch (Base UI Switch.Root + Thumb). Forwards Base UI Switch props (`checked`, `disabled`, `onCheckedChange`, …).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | n/a | A cast below the rail (`--sf-elevation-N`). Omitted, the rail sits flush as a groove cut into the panel (`--sf-groove`). |
| `surface` | `"flat" \| "dish" \| "dome"` | `"dome"` | The face of the thumb (`lib/surface`). |
| `curve` | `number` | `1` | Amplitude of the face ramp as a multiple of `--sf-curve` (2 doubles it, 0 flattens). Sets `--sf-curve-scale` on the root. |

## TableInput

`import { TableInput } from "@tarassov-ch/swiss-function/table-input"`

A compact, editable table used as a form control, for entering an **array of
objects** (one row per object). Each column names a property on the row and
picks a cell editor via the same `edit` config `DataTable` uses
(`text`→`TextEditInline`, `number`→`DigitInputMicro`, `boolean`→`Checkbox`,
`select`/`date`→`Picker`/`DatePicker`); the cells are always-on editors, not
click-to-edit. Rows are added with a footer button and removed with a per-row
trash button, and can be dragged to reorder (opt-in `reorderable`, which
lazy-loads dnd-kit). Controlled only: pass `value` (the rows) and `onChange`
(the next rows). Drop it inside a `Field` like any other control. The header and
every row share one grid (a CSS `subgrid`), so cells line up like a table. A
`width` is a column's **preferred** size; each column shrinks only toward its
`minWidth` floor (a per-editor default, or `minColumnWidth` for text/select/date
columns), and once every column is at its floor and they still don't fit, the
table **scrolls horizontally** instead of collapsing columns into each other.
`equalColumns` gives every column an equal share instead. Every cell control
fills its column and shrinks with it, so a right-aligned value has no dead space
on its left and a control never overflows into the next column.

**Elements / Parts:** `TableInput` (a single component; columns are data, not
JSX children).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `columns` | `TableInputColumn<T>[]` | n/a | Column defs: `key` (the row property), `header`, `edit` (the `EditConfig`), optional `width` (preferred size in `--sf-unit` multiples), `minWidth` (the column never shrinks below this; defaults to a per-editor floor capped at `width`) and `align`. |
| `value` | `T[]` | n/a | The rows (controlled). |
| `onChange` | `(rows: T[]) => void` | n/a | Called with the next rows after any edit, add, delete or reorder. |
| `newRow` | `() => T` | empty cells | Build a blank row on add; defaults to `""` / `null` / `false` per column edit type. |
| `showHeader` | `boolean` | `true` | Show the header row. |
| `minRows` | `number` | `0` | Delete is disabled at or below this count. |
| `maxRows` | `number` | `Infinity` | Add is disabled at or above this count. |
| `equalColumns` | `boolean` | `false` | Give every data column an equal share, ignoring per-column `width`. |
| `minColumnWidth` | `number` | `6` | Default minimum width (in `--sf-unit` multiples) for text/select/date columns without their own `minWidth`. The table scrolls horizontally once columns can't all fit at their minimums. |
| `reorderable` | `boolean` | `false` | Drag rows to reorder (adds a grip column; lazy-loads dnd-kit). |
| `onExternalDrop` | `(drop: TableInputExternalDrop) => void` | n/a | Under a shared `SfDndProvider`, fires when a foreign element is dropped onto a row: `{ active, overIndex }`. Requires `reorderable`. See SfDndProvider. |
| `addLabel` | `ReactNode` | `"Add row"` | Add-button label. |
| `disabled` | `boolean` | `false` | Disable the whole control (the rows become `inert`). |
| `size` | `"sm" \| "md"` | `"sm"` | Cell size, mirroring the inner controls. |
| `cellPadding` | `"xs" \| "sm" \| "md" \| "lg"` | `"md"` | Cell padding density, the same `--sf-cell-pad-x` variable DataTable uses, so the two tune to one density. |
| `cellFontSize` | `"xs" \| "sm" \| "md" \| "lg"` | `"md"` | Header text size, DataTable's `--sf-cell-font` ladder. |
| `empty` | `ReactNode` | n/a | Slot shown in the body when there are no rows (async no-data or a failed load); pass a short centred message (a `NonIdealState` suits a large table). The header and add button stay. |
| `fillHeight` | `boolean` | `false` | With a height set via `style`, dither the empty band below the last row so a sparse table reads as one filled panel; the add-row footer stays pinned at the bottom. |
| `virtualize` | `boolean` | `false` | Window the rows with `@tanstack/react-virtual` so only the visible slice is in the DOM (needs a bounded height; the header sticks). Ignored under `reorderable`. |

A number column right-aligns and renders `--sf-font-mono` tabular figures by
default (no explicit `align` needed), so decimals line up.

```tsx
<TableInput
  columns={[
    { key: "ticker", header: "Ticker", edit: { type: "text" } },
    { key: "shares", header: "Shares", edit: { type: "number", decimals: 0 }, width: 6, align: "end" },
    { key: "class", header: "Class", edit: { type: "select", options: CLASSES }, width: 8 },
  ]}
  value={rows}
  onChange={setRows}
  reorderable
/>
```

## Tabs

`import { Tabs } from "@tarassov-ch/swiss-function/tabs"`

Tabbed navigation exposing Base UI's Tabs compound API. Parts forward Base UI props. Folder tabs: the list is the top edge of a sheet, each tab a raised card from the material layer (edge bands, square top corners, open bottom); the tabs behind sit a step lower and a shade darker, and the selected tab stands at full height in the panel's colour, riding over the sheet's edge line so tab and panel read as one folded sheet. The active tab also reads as the primary colour + **bold** caption + the `Indicator`, the coloured index strip along its top edge; the bold width is reserved (a hidden bold copy of the label), so selecting a tab never reflows the row (issue #41). The active state is keyed off `aria-selected`.

**Elements / Parts:** `Root`, `List`, `Tab` (wraps its label in a `.label` span for the width reserve, pass plain-text labels to get it), `Indicator` (the index strip on the active tab), `Panel` (paired by index).

`Tabs.List` can fold tabs that don't fit into a trailing `⋯` overflow menu instead of overrunning the row (the priority-plus `useOverflow` pattern, container-width based, so it works in split panes/sidebars). The selected tab is always kept visible, so choosing one from the `⋯` menu pulls it into the row.

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `overflow` | `List` | `boolean` | `false` | Fold overflowing tabs into a `⋯` menu (keeps the selected tab visible). |
| `menuLabel` | `List` | `string` | `"More tabs"` | Accessible name for the `⋯` trigger. |
| `surface` | `List` | `"flat" \| "dish" \| "dome" \| "concave"` | `"flat"` | The face of every tab (`lib/surface`); a folder tab is a flat card by default. |
| `curve` | `List` | `number` | `1` | Amplitude of the tabs' face ramp as a multiple of `--sf-curve`. |
| `color` | `Tab` | `string` | n/a | The tab's own colour (any CSS colour / `--sf-*` token). The face takes its hue, mixed in OKLCH so the material survives (`--sf-tab-tint`, 22% by default; the selected tab a lighter `--sf-tab-tint-selected`, 10%), and the `Indicator` strip takes it at full strength while the tab is selected. The caption stays in the body colour. A tab without one stays neutral. |

```tsx
<Tabs.List overflow>
  {sections.map((s) => <Tabs.Tab key={s} value={s}>{s}</Tabs.Tab>)}
  <Tabs.Indicator />
</Tabs.List>

<Tabs.List>
  <Tabs.Tab value="bonds" color="var(--sf-color-success)">Bonds</Tabs.Tab>
  <Tabs.Tab value="fx" color="var(--sf-color-warning)">FX</Tabs.Tab>
  <Tabs.Indicator />
</Tabs.List>
```

## TextEdit

`import { TextEdit } from "@tarassov-ch/swiss-function/text-edit"`

Styled `<textarea>`. Extends `TextareaHTMLAttributes<HTMLTextAreaElement>`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `rows` | `number` | `3` | Initial textarea rows. |
| `fill` | `boolean` | `false` | Stretch to fill a flexible parent (a `Stack.Fill`, a definite-height container) and lock to its edge instead of sizing to `rows`; drops the manual resize handle since the parent owns the size (issue #74). |

## TextEditInline

`import { TextEditInline } from "@tarassov-ch/swiss-function/text-edit-inline"`

A `<textarea>` that rests as a single line and expands to a multi-line editor on hover or focus. The expanded editor is absolutely positioned, so it *overlays* the content below (lifted to `--sf-elevation-3`) instead of pushing it down; leaving (blur + pointer-out) collapses it back to one line, ellipsized (`…`) when the value overflows. While expanded it auto-grows with its content and is **vertically resizable** by the drag handle; once dragged, the manual height stands (auto-grow yields). Extends `TextareaHTMLAttributes<HTMLTextAreaElement>`. `TextEditInlineSize = "sm" | "md" | "lg"`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `TextEditInlineSize` | `"md"` | Resting single-line height, matching `Input`: `sm` 1u / `md` 1.5u / `lg` 2u. |
| `maxRows` | `number` | `8` | Lines the expanded overlay grows to before it scrolls. |

While expanded the root carries `data-expanded="true"` (hook for container styling). The collapsed preview is an `aria-hidden` decorative line; the real `<textarea>` stays focusable behind it.

## ThemeBuilder

`import { ThemeBuilder } from "@tarassov-ch/swiss-function/theme-builder"`

Live editor for the `--sf-*` tokens (issue #50): tweak the curated palette / unit / radius / typography / motion and watch a component sample **retheme instantly** (overrides are applied as inline custom properties on the preview scope), then copy the result as a **CSS theme** or **JSON**. `tokens.css` stays the canonical source. This only makes *overriding* it ergonomic (anti-scope: it does not change the default palette). Container-responsive (JS-free): controls beside the preview when wide, stacked when narrow.

Colours are edited **per theme** (a Light/Dark toggle) and export under `:root` / `[data-theme="dark"]`; dimension/typography/motion tokens are theme-agnostic and export to `:root`. Only *changed* tokens appear in the output.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `defaultTheme` | `"light" \| "dark"` | `"light"` | Which theme the colour controls edit first. |
| `tokens` | `ThemeToken[]` | curated set | Override the authorable token list. |
| `onChange` | `(overrides: ThemeOverrides) => void` | n/a | Fires with the full changed-only override map (`{ base, light, dark }`). |
| `children` | `ReactNode` | sample gallery | Preview content rendered under the live theme. |

Also exports the pure serialisers `themeToCss(overrides)` / `themeToJson(overrides)` and the `ThemeToken` / `ThemeOverrides` types.

**Token pipeline**: the same canonical `tokens.css` is emitted to other targets at build (`scripts/tokens/build.mjs`, run as the tail of `npm run build`; standalone `npm run tokens:build`):

- `@tarassov-ch/swiss-function/tokens.json`: `{ light, dark }` declared values.
- `@tarassov-ch/swiss-function/tokens.js`: `values` + `vars` (camelCased `var()` accessors, e.g. `vars.colorFg === "var(--sf-color-fg)"`) for JS/canvas-land.
- `@tarassov-ch/swiss-function/tokens.style-dictionary.json`: a Style-Dictionary-format tree, so the tokens can be fed into Style Dictionary downstream for further targets. (A lightweight in-repo pipeline is used rather than the `style-dictionary` package, which would want a JSON source as canonical.)

## Timeline

`import { Timeline } from "@tarassov-ch/swiss-function/timeline"`

Horizontal time axis with ticks, event markers, optional scrubbing/range selection, and a condensed strip mode. Extends `HTMLAttributes<HTMLDivElement>`. `TimelineSnap = "none" | "events" | "ticks"`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `start` / `end` | `Date` | n/a | Axis range (required). |
| `value` | `Date` | n/a | Playhead (controlled); renders a draggable scrubber. |
| `onChange` | `(date: Date) => void` | n/a | Scrub/click; omit for read-only. |
| `rangeValue` | `[Date, Date]` | n/a | Range selection (two handles + band); takes over from the playhead. |
| `onRangeChange` | `(range: [Date, Date]) => void` | n/a | Range drag/click. |
| `snap` | `TimelineSnap` | `"none"` | Snap scrubbing to events or ticks. |
| `height` | `number \| string` | auto | Defaults to fit the lane count. |
| `showNow` | `boolean` | `true` | Faint line at the current time. |
| `maxLanes` | `number` | `3` | Max label-stacking lanes. Labels that can't be placed collision-free within them are hidden at rest and revealed on hover/focus (markers stay visible). |
| `pxPerDay` | `number` | n/a | Minimum px per day: the track gets a min inline size of `days × pxPerDay`, so a too-wide range scrolls horizontally instead of compressing. Unset = fit-to-container. |
| `tickSpacing` | `number` | tuned (~80 to 200px) | Target min px between ticks; unit chosen so neighbours sit at least this far apart. Larger = sparser. Labels are measured: where neighbours would touch (a day of hourly ticks on a phone), every k-th label is printed and every tick mark stays. k steps 1, 2, 3, 6, 12 for hours, 1, 2, 7, 14 for days, 1, 3, 6 for months, and counts from midnight, a Monday or January, so the labels hold still while the range scrolls. |
| `compact` | `boolean` | `false` | Condensed strip, labels hidden at rest. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Strip height; implies the strip. `sm` value label shrinks to 75%. |
| `bordered` | `boolean` | `false` | Input-style frame. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `0` | Resting depth; pairs with `bordered`. |
| `valueLabel` | `boolean` | `false` | Floating value tag above playhead/handles. |
| `formatValue` | `(date: Date) => ReactNode` | ISO `YYYY-MM-DD` | Value-tag formatter. |
| `color` | `string` | `var(--sf-color-primary)` | Accent (playhead, now line, range band, value tag, and the active event mark while scrubbing). Event marks themselves are content: 2px fg strokes crossing the axis. |
| `rangeOpacity` | `number` | `0.12` | Opacity (0 to 1) of the range-selection highlight band's fill (border tracks it, slightly more opaque). |

**Elements / Parts:** `Timeline.Event`: `{ date: Date; onClick?: () => void; children }`.
With `onClick` it becomes an interactive button.

```tsx
<Timeline start={start} end={end} value={value} onChange={setValue}
          valueLabel color="var(--sf-color-success)" tickSpacing={100}>
  <Timeline.Event date={beta}>Beta</Timeline.Event>
</Timeline>
```

## ToggleGroup

`import { ToggleGroup } from "@tarassov-ch/swiss-function/toggle-group"`

Toggle button group exposing Base UI's ToggleGroup with a size cascade. Forwards Base UI props (`value`, `onValueChange`, `toggleMultiple`, …).

**Elements / Parts:** `ToggleGroup.Root` (group), `ToggleGroup.Item` (`value: string`, required).

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `size` | `Root` | `"sm" \| "md" \| "lg"` | `"md"` | Cascades to all items. |
| `surface` | `Root` | `"flat" \| "dish" \| "dome"` | `"flat"` | The face of every key (`lib/surface`); cascades to all items. Items are raised keys like Button; the pressed item sits down at panel level. |
| `curve` | `Root` | `number` | `1` | Amplitude of the face ramps as a multiple of `--sf-curve`; cascades to all items. |

## Treemap

`import { Treemap, treemapPath } from "@tarassov-ch/swiss-function/treemap"`

Hierarchical part-to-whole by area: every node is a cell whose area is its
value, groups nest their children with a header strip, and a second measure
(`change`) can colour the cells on a diverging success / danger ramp, the
market map. This is the library's answer to the pie chart: squarified cells
compare by area and label themselves. Cells are absolutely positioned HTML, so
names ellipsize natively and never rotate; siblings tile with hairline gaps and
no drawn borders, so a seam is never doubled. There is no continuous axis, so
the shared scaffolding contributes `frame`, `fullscreen` and `scaffolding` only
(no `zoomable`); drill-down is an event you answer by setting `root`. Mixes in
`ChartSelectionProps` (`selectable` click-to-freeze selection with a pinned
popover on the cell). Extends `HTMLAttributes<HTMLDivElement>` (minus
`onChange`).

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` | `TreemapNode` | n/a | `{ id?, name, value?, children?, color?, change? }`. A parent without a `value` sums its children; a parent without a `change` takes the value-weighted mean of its children's. Ids default to the path (`"Portfolio/Tech"`). |
| `root` | `string` | the data root | Id of the node to draw as the root (a subtree). Unknown ids fall back to the data root. |
| `colorBy` | `"none" \| "group" \| "change"` | `"none"` | Neutral cells; one hue at a ladder of densities per top-level group (with the house dither on every second lap, never a rainbow); or a diverging success / danger ramp from `change`. A node's own `color` wins. |
| `changeDomain` | `[number, number]` | symmetric at the largest drawn change | Where the change ramp saturates. |
| `layout` | `"squarify" \| "slice" \| "dice" \| "sliceDice"` | `"squarify"` | Squarify sorts siblings by value; the other layouts keep the input order. |
| `padding` | `number` | `1` | Hairline gap between siblings, px. |
| `groupPadding` | `number` | `1` | Inset inside a group around its children, px. |
| `depth` | `number` | all | Levels to draw below the root; deeper subtrees aggregate into one cell (`datum.aggregated`). |
| `showValues` | `boolean` | `false` | Print a cell's value under its name (and after a group's header name) where it fits, measured. |
| `valueFormat` | `(value, datum) => string` | `formatNumber(v, { maximumFractionDigits: 2 })` | Format printed values, the tooltip included. |
| `changeFormat` | `(change, datum) => string` | signed number with `%` | Format the change in the tooltip. |
| `labels` | `"auto" \| "none"` | `"auto"` | `auto` prints names in cells at least 36 x 16 px, ellipsized; `none` prints nothing (tooltips still name the cell). |
| `height` | `number \| string` | `calc(var(--sf-unit) * 14)` | Plot height. |
| `scaffolding` | `"minimal" \| "hover" \| "full"` | `"hover"` | A treemap has no axes: `minimal` is the pure area read (no hairline gaps, no group headers); `hover` and `full` are the same here (gaps and headers). |
| `frame` / `fullscreen` | `boolean` | `false` | The shared frame and maximize-to-viewport toggle. |
| `onPointActivate` | `(datum: TreemapDatum) => void` | n/a | A click, Enter or Space on a cell (leaf or group header). For drill-down, set `root` to `datum.id` when `datum.kind === "group"`. |
| `renderTooltip` | `(datum: TreemapDatum) => ReactNode` | name, value, share of parent and of total, change | Custom hover tooltip; also the default popover body. |
| `selectable` / `selection` / `defaultSelection` / `onSelectionChange` / `renderSelection` | see Scatterplot | off | Click-to-freeze selection on a cell (outlined in the accent, a popover pinned to it). |

`TreemapDatum` (what the tooltip, the selection and `onPointActivate` see):
`{ id, name, value, change?, depth, path, shareOfParent, shareOfTotal, parentName?, kind: "leaf" | "group", aggregated, node }`.

`treemapPath(data, id)` returns the nodes from the data root down to `id`
(empty for an unknown id), which is the breadcrumb of a drilled-down map.

Interactive cells (`onPointActivate` or `selectable`) are buttons, focusable
and keyboard-operable; otherwise the plot is one `img` with a summarizing
label. Hover and selection draw an inset ring and never recolour a cell.
Nothing animates on a re-layout.

```tsx
<Treemap data={portfolio} showValues />
<Treemap data={market} colorBy="change" height="calc(var(--sf-unit) * 22)" />
<Treemap
  data={market}
  root={root}
  onPointActivate={(d) => {
    if (d.kind === "group") setRoot(d.id);
  }}
/>
<Treemap data={costs} layout="slice" showValues depth={1} />
```

## VerticalForm

`import { VerticalForm } from "@tarassov-ch/swiss-function/vertical-form"`

A tall, one-field-per-row form that scrolls and is navigated by a `Minimap`
rail. It fills the gap between `FieldLayout` (justified, wrapping rows for
horizontal density) and `Form` (state + validation): here every field gets its
own row, a `Box` surface holding a vertical `Field` (label, control,
description, optional error), the whole stack scrolls inside a component-owned
container, and the field names (and section titles) become clickable markers on
the rail. An errored field also shows a danger tick on the rail.

**Presentational**: layout and navigation only. Form state, validation, and
submit stay with the consumer, wrap it in `Form` when you want those. It reuses
`Field`, `Box`, and `Minimap` directly; the only added machinery measures each
row's offset within the scroll content and feeds `Minimap` its `markers` array
(re-supplied on resize). **The parent must constrain the height** (like `Pane`
and `Minimap`); otherwise the content never overflows and the rail never
appears. The rail hides itself when the content fits.

**Elements / Parts:** `VerticalForm` (Root; renders the Minimap + scroll
container), `VerticalForm.Section` (a titled group; its title is a level-1 rail
label and its fields become level-2), `VerticalForm.Field` (one row).

| Prop | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `elevation` | `Root` | `BoxElevation` (0..5) | `1` | Default surface elevation for every row. |
| `side` | `Root` | `"left" \| "right"` | `"right"` | Which edge the Minimap rail occupies. |
| `minimapWidth` | `Root` | `number` | n/a | Rail width in `--sf-unit` multiples (forwarded to `Minimap`'s `width`). |
| `padding` | `Root` | `number` | `1` | Content padding in `--sf-unit` multiples. |
| `nav` | `Root` | `boolean` | `false` | Show a bottom navigation bar: a searchable `Picker` of every title (sections and indented fields). Selecting one centers it in the viewport; scrolling updates the Picker to the title at the viewport centre (the first at rest, so it is never empty). |
| `navSize` | `Root` | `"sm" \| "md" \| "lg"` | `"sm"` | Size of the nav bar `Picker`. |
| `minBlock` | `Root` | `number` | `0.75` | Minimum rail block height per field in `--sf-unit` multiples; blocks never compress below this (a denser form scrolls its rail). The default is the height of a rail label with its spacing, so every field keeps its name on the rail. Forwarded to `Minimap`'s `minMarkerSize`. |
| `maxBlock` | `Root` | `number` | n/a | Maximum rail block height per field in `--sf-unit` multiples: an outsized field's block (a tall `TableInput`) is compressed to the cap and the fields after it move up, while every other block keeps its proportional size. Passed to the Minimap as `maxMarkerSize`. |
| `stretch` | `Root` | `boolean` | `true` | Stretch the rail's picture to fill its height. **On** here, against `Minimap`'s own default, for two reasons: a form's rail is an index of field names, and a smaller picture collides their pills, so the rail thins them out (a 24-field form shows 24 names stretched and 12 packed); and a form is a fixed document, where "there is little here yet" says nothing. Pass `false` for the packed look: the blocks keep the size `minBlock` gives them and accumulate from the top. |

A field's rail marker is anchored at the row top and spans the field's **real
row height**, so the rail reads the form's density honestly: a tall control (a
`TableInput` with several rows, an expanded `TextEdit`) is a proportionally
tall dither block, and grows as the control grows. Set `maxBlock` to bound an
outsized field; the cap clips only that block (Minimap's per-block cap), so
the other markers never compress or shift.
| `bare` | `Root` | `boolean` | `false` | Render rows without the surrounding `Box` (no surface, no box padding) for a minimal look. The `elevation` props are then ignored. |
| `reserveError` | `Root` | `boolean` | `false` | Reserve a one-line error slot under every field so an appearing validation error fills it in place rather than inserting a line and reflowing the rows below. Off keeps a display-only form compact. |
| `title` | `Section` | `ReactNode` | n/a | Section heading; a string also becomes a level-1 rail label. |
| `label` | `Field` | `ReactNode` | n/a | Field name above the control; a string also becomes a rail label. |
| `description` | `Field` | `ReactNode` | n/a | Supplementary copy below the control (full-strength fg, never grey). On a wide row it moves to the right of the control (a container query on the row); it drops back below when narrow. |
| `error` | `Field` | `ReactNode` | n/a | Error below the control; also tones the row's rail block and its rail label `danger`. |
| `width` | `Field` | `number` | n/a | Cap the control's width in `--sf-unit` multiples so a bounded field (a date, a code, a quantity) reads narrower than open text. Unset fills the row. |
| `required` | `Field` | `boolean` | `false` | Shows a `*` on the label (visual only). |
| `hotkey` | `Field` | `string` | n/a | "Jump to this field" shortcut badge (see `Field`'s `hotkey`). |
| `elevation` | `Field` | `BoxElevation` | Root's | Per-row surface override. |
| `children` | `Field` | `ReactNode` | n/a | The control (`Input`, `DatePicker`, `Selector`, `TextEdit`, …). |

Each row reads on the rail as a filled dither **block span** of its own height
(the density read), with its name as a caption riding on top. The forwarded ref
(on the Root) targets the Minimap **scroll element**. A field or section with a
non-string name contributes a bare block span (no label). Also exported:
`buildMarkers` (the pure entries → `MinimapMarker[]` assembly) for testing.

Tokens: sets `--vf-pad` per instance; inherits `--sf-minimap-width` from `Minimap`.

```tsx
<div style={{ height: "24rem" }}>
  <VerticalForm>
    <VerticalForm.Section title="Account">
      <VerticalForm.Field label="Email" description="We never share it." required>
        <Input type="email" />
      </VerticalForm.Field>
      <VerticalForm.Field label="Password" error="Too short.">
        <Input type="password" />
      </VerticalForm.Field>
    </VerticalForm.Section>
    <VerticalForm.Field label="Notes">
      <TextEdit />
    </VerticalForm.Field>
  </VerticalForm>
</div>
```

## Widget

`import { Widget, KpiWidget, ChartWidget, TableWidget, ProgressWidget } from "@tarassov-ch/swiss-function/widget"`

The shell of a chat widget: a framed card whose title bar carries the widget's **input parameters**. One or two params edit inline in the bar (a month picker after "Net flows"); three or more fold behind a settings key that opens a dialog with a table of them, applied at once. The body is yours (a `Stat`, a chart, a table), or one of the standard widgets fills it. Built for replies in `Chat` (via `renderPart`) and for the shelves of a `ChatDrawer` margin, where the same widget lives on after a drag. Extends `HTMLAttributes<HTMLDivElement>` (minus `title`): spread `draggable` / `onDragStart` on it to make it a drag source.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `ReactNode` | required | The header title: the widget's identity. |
| `params` | `WidgetParam[]` | n/a | The input parameters with their current values (controlled). Up to `inlineParams` edit inline; more go behind the settings key. |
| `onParamsChange` | `(values: WidgetParamValues, changed: string[]) => void` | n/a | The full values map (id → value) and the ids that changed: one id from an inline edit, every edited id at once from the dialog's Apply. |
| `inlineParams` | `number` | `2` | How many params still edit inline in the header. |
| `paramsTitle` | `string` | `"Parameters"` | The settings key's label and the dialog's title. |
| `actions` | `ReactNode` | n/a | Header actions at the trailing end (a remove or pop-out key). |
| `loading` | `boolean` | `false` | A thin indeterminate `Progress` under the header while the data loads; the body stays. |
| `error` | `ReactNode` | n/a | Replaces the body with an error line (`role="alert"`, danger colour). |
| `size` | `"sm" \| "md"` | `"md"` | `md` for a reply; `sm` for a narrow shelf (tighter header and body). |
| `elevation` | `BoxElevation` | `0` | Surface depth (a hairline frame at 0). |
| `flush` | `boolean` | `false` | No body padding, for a table or chart that fills the frame. |

The widget keeps the vertical rhythm: the title bar is a unit and a half (the frame's border taken out of it), the body padding sums with it to whole units (a body of n units makes a widget of n + 3, n + 2 when `sm`, n + 4 when a narrow widget stacks its params under the title), and the standard bodies are whole units (a KPI's Stat rows, a chart of 5.5 units under half a unit of label room, a table rounded up to the grid with a dithered remainder, a progress line per unit). Give a custom body a whole-unit height and the widget never moves what follows off the grid.

**`WidgetParam`** is a discriminated union on `type`; every member has `id` (the key in the values map) and `label` (the table row's header, the inline control's accessible name), and carries its current `value`:

| `type` | `value` | Editor | Extra fields |
| --- | --- | --- | --- |
| `"select"` | `string` | `Picker` (sm) | `options: PickerItem[]` |
| `"date"` | `Date \| null` | `DatePicker` (sm) | `precision` (`day` / `week` / `month` / `year`), `minDate`, `maxDate` |
| `"number"` | `number \| null` | `DigitInputMicro` (sm) | `min`, `max`, `decimals`, `unit`, `slots` |
| `"text"` | `string` | `Input` (sm) | `placeholder` |
| `"boolean"` | `boolean` | `Switch` | |

Helpers, also exported: `formatParamValue(param, value?)` prints a value the way the header summary and the table do (an option's label, an ISO date at the param's precision such as `2026-09` or `2026-W37`, a Swiss number with its unit, `on` / `off`); `formatParamsSummary(params)` joins the set values; `paramValues(params)` maps ids to values; `formatDateByPrecision(date, precision)` and `isoWeek(date)`.

**Standard widgets** take every shell prop (`WidgetShellProps`, the above minus `children`) plus their body:

| Component | Body | Own props |
| --- | --- | --- |
| `KpiWidget` | A `Stat` | `value` (number in Swiss typography, or a node), `decimals`, `unit`, `delta`, `goodDirection`, `trend` (sparkline), `caption`, `tone`, `statSize` (default `sm`, `xs` in a `size="sm"` widget), `subtitle` (the Stat's own label line; none by default) |
| `ChartWidget` | A `BarChart` | `categories`, `series`, `height` (default 140, 112 when `sm`), `scaffolding` (`minimal` by default), `yLabel` |
| `TableWidget<T>` | A `DataTable`, flush | `columns: ColumnDef<T>[]`, `rows: T[]`, `height` |
| `ProgressWidget` | A `Progress` (sm) | `value` (0 to 100, or `null`), `label` (a line above the bar), `tone`, `showValue` (on by default for a number) |

The settings key renders through the `sliders` icon slot (`IconProvider` can redirect it).

## WindowArray

`import { WindowArray } from "@tarassov-ch/swiss-function/window-array"`

A window-manager main area in the style of Niri's scrollable tiling: an infinitely horizontally-scrollable strip of columns, each column a vertical stack of equal-height windows with Dialog-style chrome (title bar, optional ✕ and fullscreen buttons). Declarative: the consumer owns the column/window list and re-renders it; the component reports every rearrangement through `onWindowMove` and never mutates order itself. Fills its parent, so give the parent a height.

When the container is narrower than `verticalBelow` (with the default `orientation="auto"`), the strip transposes: it scrolls top-to-bottom, each column becomes a full-width band whose height is the column's width value, and the column's windows sit side by side inside the band. Arrow keys, Shift+moves, drops, gutter resizing, snap, and paddles all follow the layout axis; the model, ids, and `WindowMove` indices are identical in both orientations.

A window in a band is never narrower than `windowMinWidth` (240px by default). A band holds as many windows per line as fit at that width (at least one) and wraps the rest onto further lines of the same band, in order: a band of n windows at p per line has `ceil(n / p)` lines, the windows of a short last line share its width evenly, every line is as tall as the band, and two lines are one `gap` apart. The band keeps its one resize gutter, which sets the height of each of its lines. Only the placement changes: DOM order and `WindowMove` indices are the same as on an unwrapped band. The keys follow the lines: Left/Right walk the band in order, across its line breaks; Up/Down go to the window above or below, one line at a time, and leave the band only from its first or last line (into the last or first line of the neighbouring band). Shift+Up/Down move the window the same way. The paddles and `apiRef.switchColumn` step one line too, so on a phone they reach every window in turn. A focus move scrolls the window's own line into view, and `snap` settles on either edge of every line. With one window per line the root carries `data-stacked`, a dragged window's insertion side follows the pointer's vertical position (a horizontal drop line), as on the horizontal strip, and Shift+Up/Down change the window's place with its neighbour's, across two bands as well (out of a band it lands under the first window of the band below, or above the last window of the band above). Split view and pop-out work on a wrapped band as elsewhere: the halves cover the container, and a popped window gives its line up until it returns. With the defaults a container under `verticalBelow` (480px) has room for one 240px window, so each window takes a full-width line; two or more per line need a larger `verticalBelow`, a forced `orientation="vertical"`, or a smaller `windowMinWidth`. Where every band's windows fit, the layout is the unwrapped one, and the horizontal strip never wraps.

Wheel scrolling is native: a plain wheel scrolls the window body under the pointer, and **Shift+wheel** scrolls the strip sideways (the browser's standard horizontal-scroll gesture). In the vertical orientation a plain wheel scrolls the strip top-to-bottom. Keyboard navigation, the paddle `controls`, and drag still scroll the strip.

**Deprecated (obsolete):** With `splittable`, every window's chrome gains a split button (a two-panes icon; needs at least two windows): clicking it opens a small dialog that preselects the clicked window as half 1 and asks which window fills half 2, and on confirm the two fill the container as halves along the layout axis (left/right on the horizontal strip, top/bottom when vertical), meeting flush at a hairline divider. Inside a half the maximize button is hidden and the pressed split button exits; Escape exits too, and so does removing either member window. Split and fullscreen are mutually exclusive: when both are set, fullscreen wins, and entering one exits the other. Split view is obsolete and will be removed in a future release.

With `popOutable`, every window's chrome gains a pop-out button (external-window icon): clicking it opens the whole window (title bar, any custom `actions`, and body) alone in a separate browser window (a `PopOut` popup placed roughly over the window's on-screen spot), and the window **leaves the strip entirely** so the remaining windows in its column fill the freed space (no placeholder is kept). Inside the popup the split and fullscreen buttons drop out (they have no meaning in a lone window); the pop-out button stays as the pressed "bring back" toggle, and any custom actions and the ✕ close travel along. Closing the popup, pressing Escape inside it, or the pressed pop-out button returns the window to its place in the strip; the ✕ closes it as usual. Several windows can be popped at once (one per monitor). Pop-out is mutually exclusive with fullscreen/split per window and wins over both; a popped window is excluded from the split picker and from keyboard/roving focus in the strip. The content subtree remounts on each transition (see PopOut).

**Parts:** `WindowArray` (root), `WindowArray.Column`, `WindowArray.Window`, `WindowArray.WindowButton`. Column and Window are data carriers projected by the root (like `Reflow.Column`): they must be direct children (fragments and `.map` are fine; wrapper components are invisible to collection). `WindowButton` is a plain `<button>` sharing the ✕/fullscreen chrome exactly. Use it inside a Window's `actions` so custom title-bar buttons blend in.

| Prop (root) | Type | Default | Notes |
| --- | --- | --- | --- |
| `activeId` / `defaultActiveId` / `onActiveChange` | `string \| null` | `null` | Active window (primary border, the roving Tab stop). |
| `fullscreenId` / `defaultFullscreenId` / `onFullscreenChange` | `string \| null` | `null` | At most one window covers the WindowArray container (not the browser viewport). Escape exits. |
| `splittable` | `boolean` | `false` | **Deprecated.** Obsolete; will be removed in a future release. Adds the split button (two-panes icon) to every window's chrome (with at least two windows). |
| `splitIds` / `defaultSplitIds` / `onSplitChange` | `[string, string] \| null` | `null` | **Deprecated.** Obsolete; will be removed in a future release. Split pair in order `[half 1, half 2]`: the two windows fill the container as halves along the layout axis. Escape exits. Mutually exclusive with fullscreen; when both are set, fullscreen wins. |
| `popOutable` | `boolean` | `false` | Adds the pop-out button (external-window icon) to every window's chrome: the content opens alone in a separate browser window and the strip keeps a placeholder. Toggle from the button (a user gesture), or popup blockers refuse the window. |
| `surface` | `"flat" \| "dish" \| "dome" \| "concave"` | `"flat"` | The face of every window's title bar (`lib/surface`): the bar is a raised key with the shared edge bands, and it sits down in a groove while its handle is held. |
| `curve` | `number` | `1` | Amplitude of the title bars' face ramp as a multiple of `--sf-curve` (0 flattens). |
| `poppedIds` / `defaultPoppedIds` / `onPopOutChange` | `string[]` | `[]` | Popped-out window ids (several at once is fine). A popped window leaves the strip; its window (chrome + body) shows in a separate browser window. Stale ids read as absent; a vanished window drops out and its popup closes. Wins over fullscreen/split for the same window. |
| `popOutPip` | `boolean` | `false` | Prefer a chromeless Picture-in-Picture window (no address bar) for pop-outs where supported (Chromium). Only one such window exists at a time, so best for popping one window at a time. See PopOut `pip`. |
| `onWindowMove` | `(move: WindowMove) => void` | n/a | Enables rearranging (title-bar drag and Shift+Arrow). Absent → rearranging off. The title-bar drag loads dnd-kit on demand: a title bar takes `data-movable` once it can be dragged; Shift+Arrow needs no dnd-kit (see SfDndProvider → Loading). |
| `onExternalDrop` | `(drop: WindowArrayExternalDrop) => void` | n/a | Fires when a foreign element (from the host, under a shared `SfDndProvider`) is dropped onto a window, empty column, or gap. `{ active, over }` where `over` is `{ columnId, row } \| { columnId, row: null } \| { gapIndex }`. See SfDndProvider. |
| `gap` | `number \| string` | `0.5` | Gap between columns/windows (`number` → `u` multiples); also the resize-gutter width. |
| `columnMinWidth` | `number` | `240` | Default resize floor in px, per column overridable. |
| `elevation` | `0 \| 1 \| 2 \| 3 \| 4 \| 5` | `1` | Resting shadow depth for the windows (`--sf-elevation-N`); fullscreen windows stay flat. |
| `snap` | `boolean` | `false` | Proximity scroll-snap: columns settle flush with the nearest viewport edge, gutter in view (free scrolling stays possible; suspended mid-drag/resize so gestures aren't fought). In the vertical orientation each line of a wrapped band has both positions. |
| `controls` | `boolean` | `false` | Floating prev/next paddles at the inline edges (the top and bottom edges in the vertical orientation) that switch the active window to the neighbouring column, or to the next line of a wrapped band (disabled at the strip's ends; hidden while fullscreen). They pass over popped-out windows. Each paddle fades in while a mouse pointer is within 80px of its edge, or on keyboard focus. A finger never brings them up, so on a touch screen they stay hidden and a swipe scrolls the strip (a keyboard attached to a tablet still focuses them; a paddle shown that way has a 44px hit area). Also hides the horizontal scrollbar; the strip still scrolls by wheel, keyboard, and drag. |
| `apiRef` | `Ref<WindowArrayHandle>` | n/a | Imperative handle for a consumer's central hotkey system (issue #32): `switchColumn("prev" \| "next")` (the neighbouring column or band; one line at a time through a wrapped band) and `focusActive()`. WindowArray binds **no** column-switch shortcut itself; wire your own keys (e.g. Alt+Arrow) and call the handle. Replaces the removed `hotkeys` prop. |
| `layout` | `"none" \| "single" \| "halves" \| "thirds" \| "primary" \| "focus" \| "fit"` | `"none"` | Viewport-proportioned column sizing mode: `"none"` uses explicit/default px widths; `"single"` sizes each column to 100% of the viewport; `"halves"` sizes each column to 50% (2 visible, 3+ past the fold); `"thirds"` to 1/3 (3 visible); `"primary"` gives column 1 62% and sidecars 38%; `"focus"` expands the active column to 68% and neighbours to 32%; `"fit"` divides 100% equally down to `columnMinWidth`. Manual gutter drags override per column; double-clicking a gutter resets to the layout's computed width; changing `layout` clears overrides. |
| `orientation` | `"auto" \| "horizontal" \| "vertical"` | `"auto"` | Layout axis. `"auto"` watches the container's width and goes vertical below `verticalBelow`; the explicit values force a mode. |
| `verticalBelow` | `number` | `480` | Container width (px) below which `"auto"` transposes to the vertical strip. |
| `windowMinWidth` | `number` | `240` | Narrowest a window gets (px) beside its neighbours in a band of the vertical orientation. A band holds `max(1, floor(available / (windowMinWidth + gap)))` windows per line, `available` being the strip's inner width, and wraps the rest onto further lines of the same band. No effect on the horizontal strip. |
| `windowMinHeight` | `number` | `80` | Minimum height (px) of a stacked window when resizing vertically inside a column. |

| Prop (Column) | Type | Default | Notes |
| --- | --- | --- | --- |
| `id` | `string` | n/a | Stable identity for move targets and width callbacks. |
| `width` / `defaultWidth` / `onWidthChange` | `number` | n/a / `480` | The column's size in px along the scroll axis: its width, or its band height in the vertical orientation (one state for both). Controlled or uncontrolled; the callback fires when a resize settles (drag end, key press, double-click reset, which restores `defaultWidth`). |
| `minWidth` | `number` | root's `columnMinWidth` | |
| `rowSizes` / `defaultRowSizes` / `onRowSizesChange` | `number[]` | equal shares | Relative vertical sizes (weights/fractions) of stacked windows inside the column (or side-by-side windows on a line when vertical). Controlled or uncontrolled; `onRowSizesChange` fires with normalized fractions summing to 1 when a resize settles (drag end, key press, or double-click reset). |
| `resizable` | `boolean` | `true` | `false` removes the column's trailing resize gutter and its internal window dividers. |

| Prop (Window) | Type | Default | Notes |
| --- | --- | --- | --- |
| `id` | `string` | n/a | Stable identity; also keys active/fullscreen state. |
| `title` | `ReactNode` | n/a | Title-bar text and the window's accessible label. |
| `onClose` | `() => void` | n/a | Renders the ✕. Closing = removing the element from your state. |
| `maximizable` | `boolean` | `true` | Shows the fullscreen toggle. |
| `movable` | `boolean` | `true` | Per-window opt-out of drag/keyboard rearranging. |
| `actions` | `ReactNode` | n/a | Extra icon buttons before maximize/close (never start a drag). Use `WindowArray.WindowButton` for chrome-matching styling; give each an `aria-label` and a 16px line-set icon. |

`WindowMove` is `{ windowId, from: { columnId, index }, to }` where `to` is `{ type: "cell", columnId, index }` (into an existing column) or `{ type: "column", index }` (break out into a new column at that strip position: pointer drops on a gutter, or Shift+Left/Right at the strip's ends). **Index convention:** every `to` index is relative to the state after the window left its source column *and* after an emptied source column was removed. Applying a move is two splices, no off-by-one:

```tsx
const [columns, setColumns] = useState(initial);
<div style={{ height: "100vh" }}>
  <WindowArray aria-label="Workspace" defaultActiveId="editor"
    onWindowMove={(m) => setColumns((cols) => applyMove(cols, m))}>
    {columns.map((col) => (
      <WindowArray.Column key={col.id} id={col.id} defaultWidth={420}>
        {col.windows.map((w) => (
          <WindowArray.Window key={w.id} id={w.id} title={w.title}
            onClose={() => setColumns((cols) => remove(cols, w.id))}>
            {w.content}
          </WindowArray.Window>
        ))}
      </WindowArray.Column>
    ))}
  </WindowArray>
</div>
// applyMove: splice the window out of from.columnId; drop that column if now
// empty; then splice into to.columnId at to.index (or insert a new column).
```

Keyboard (on a focused title bar; each window's title is a real button and the strip has a single roving Tab stop): Arrows move focus between windows (left/right clamp the row to the neighbour column and step over a column with no window on the strip), Home/End jump to the strip's first/last column, Shift+Arrow moves the window itself, Escape exits fullscreen or the split view. In the vertical orientation arrows follow the transposed layout (up/down switch bands, or lines in a band that wraps; left/right walk within a band; same for Shift+moves). A Shift+move counts its step among the windows on the strip, so it never stops at a popped-out window; the reported indices still include it. Column *switching* from anywhere (including focused window content) is no longer a built-in shortcut. Bind your own key via the central hotkey layer and call `apiRef.switchColumn(...)` (issue #32). Focus moves auto-scroll the strip (container-scoped; minimal reveal: the column lands flush with the nearest edge, its gutter kept in view; a column or line too large for both gutters gives them up, and one larger than the visible area shows its leading edge, so the title bar stays in view); scrolling is smooth via CSS `scroll-behavior`, instant under `prefers-reduced-motion`. Gutters are `role="separator"` with `aria-valuenow/min`: arrows resize by 8px (Shift 24px), double-click resets. Windows are `role="group"` labelled by their title. When the active window closes, focus hands off to its successor (next in column, then previous, then the nearest column).

Notes: windows render as flat, keyed siblings of one strip grid and are placed into columns purely by grid coordinates, so a move (any direction, including across columns) never remounts a window: React state and DOM state (inputs, scroll) survive; an `<iframe>` may still reload when a move reorders the DOM. The window body scrolls internally. A column rendered with no windows keeps its track as one full-height drop target (a drop-target tint and outline while a dragged window is over it; Shift+Arrow moves a window into it, and arrow navigation steps over it); removing an emptied column is the consumer's call. A column whose windows are all popped out is another matter: it gives its track up until one returns. The strip's background is the same muted dither as DataTable's `columnFill` (recolor via `--sf-wa-fill-color`), a stationary "desk" the windows slide over, visible in the gaps and wherever columns don't reach. Near-exact fits are forgiven: up to 8px of natural overflow is absorbed by narrowing the last column's rendered width (the width *state* is untouched), so a layout meant to fill 100% never grows a horizontal scrollbar.

## SfDndProvider (shared drag-and-drop)

`import { SfDndProvider } from "@tarassov-ch/swiss-function/lib/dnd"`

Every drag-and-drop widget (`DataTable` column reorder, `Explorer`, `WindowArray`, `TableInput`, `ContextEditor`, `AgentComposer`) renders its **own** dnd-kit `DndContext` by default. Wrapping a subtree in `SfDndProvider` makes all of them join **one** dnd-kit context instead: a single runtime for the whole subtree (dnd-kit does not support nested `DndContext`s), and the host can drag its own elements onto a widget's rows/nodes. Adoption is **auto-detected**, existing call sites are unchanged; a widget only joins the shared context when a provider is an ancestor, otherwise it behaves exactly as before.

The provider owns no drag behaviour of its own. Each widget registers a **region** (keyed by a per-instance id it stamps onto its draggable/droppable `data` under `sfRegionId`), and the provider routes each drag by where it starts and lands:

- Dropped **inside its own region** (or over nothing) → the source widget reorders internally, as before.
- Dropped over a **different** registered region → that **target** region's `onExternalDrop` fires, and the source's internal reorder is skipped. This is what lets a row be dragged *out* of one widget onto another (e.g. an `Explorer` row onto an `AgentComposer` or a `ContextEditor`).
- A foreign element with no region (the host's own draggable) dropped over a widget → that widget's `onExternalDrop`.
- Claimed by no region → falls through to the provider's own handler props, so a host can run its own sortables under the same context.

To drag a host element into a widget, make it a dnd-kit `useDraggable` **inside** the provider (no region id needed) and read the drop from the target widget's `onExternalDrop`. To drag one widget's row into another, no extra wiring is needed beyond the target's `onExternalDrop`: the source widget's drag already carries its region stamp, and the router directs a cross-region drop to the target.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `children` | `ReactNode` | n/a | The subtree; library widgets in it join this context. |
| `sensors` | `SensorDescriptor[]` | `useSfSensors({ keyboard: true })` | Override the sensor set for the whole context. Per-widget sensor differences collapse to this union. |
| `onDragStart` / `onDragMove` / `onDragOver` / `onDragEnd` / `onDragCancel` | dnd-kit event handlers | n/a | Fire for drags claimed by no region (the host's own sortables). |
| `renderOverlay` | `(activeId: string) => ReactNode` | n/a | `DragOverlay` content for a dragged foreign item; region drags use the region's own overlay. |

**Sensors.** Every widget, and the provider by default, takes its sensors from
`useSfSensors({ keyboard })` (also exported here), so a drag starts the same
way everywhere: a mouse or a pen after 4px of travel; a finger after resting
250ms within 8px (moving sooner scrolls the page, as anywhere else), or as a
mouse does on a dedicated handle, which is any element with
`touch-action: none` between the press and the draggable (a grip, a title
bar); with `keyboard`,
Space and the arrows on a focused grip. A draggable that calls
`listeners.onPointerDown` by hand must call `listeners.onTouchStart` as well.
The touch sensor keeps one non-passive `touchmove` listener on the window
while a drag context is mounted. The constants are exported as
`DRAG_DISTANCE`, `TOUCH_DRAG_DELAY` and `TOUCH_DRAG_TOLERANCE`.

Also exported: `useSfDnd()` (returns the registry or `null`), `useSfDndRegion(registry, region)` (the register-for-lifetime helper widgets use), `SF_REGION_KEY` / `regionIdOf` (the `data` stamp and its reader), and `routeDragEnd` (the pure routing decision).

**Loading.** No widget's entry imports dnd-kit: each loads it, with its drag code, the first time a drag feature is on. That is `reorderableColumns` for `DataTable`; `editable` or `reorderableColumns` for `Explorer`, and any `Explorer` under a provider (its rows take the host's drops); `onWindowMove` for `WindowArray`, and any `WindowArray` under a provider; `reorderable` for `TableInput` and `Outliner`; an `AgentComposer` with `onChange` and a `ContextEditor` that is not `readOnly`. A consumer that turns none of these on never downloads dnd-kit. In DataTable, Explorer and WindowArray the drag code renders beside the widget's own elements and wraps none of them, so nothing remounts when it arrives (a focused control keeps its focus, a window's content keeps its state). Until it has, in the first moments after mount or after the feature is turned on, the widget renders the same and a drag does not start yet. What says a drag can start: a reorderable header shows the grab cursor, an Explorer row carries `data-draggable`, a WindowArray title bar `data-movable`. `SfDndProvider` itself imports dnd-kit, so under a provider only the widgets' own drag code waits.

Each participating widget exposes an `onExternalDrop` reporting where a foreign item landed (only fires under a provider):

| Widget | Payload | Drop target |
| --- | --- | --- |
| `Explorer` | `{ active, overNode }` | a tree node |
| `DataTable` | `{ active, overColumnId }` | a column header (body rows are not droppable) |
| `TableInput` | `{ active, overIndex }` | a row |
| `ContextEditor` | `{ active, overId }` | a block row |
| `AgentComposer` | `{ active, overId }` | a tree node |
| `WindowArray` | `{ active, over }` | a window / empty column / gap |

`active` is the dnd-kit `Active` for the dragged item — a host element, or a row from another widget (its `active.data.current` carries the source region's stamp plus whatever that widget put there); read your own payload off `active.data.current`.

Widget dnd ids are **namespaced per instance** (`` `${regionId}:${id}` `` style), so two widgets sharing consumer ids (two ContextEditors both holding a `"system"` block, two trees with node `"1"`) can never collide in the one shared context. Consequently, for a widget-sourced drag `active.id` is the namespaced string, not the consumer id: read the real id off `active.data.current` — `blockId` for a ContextEditor block, `nodeId` for an Explorer row or AgentComposer node, `columnId` for a DataTable/Explorer column (a TableInput row is positional; the target's `overIndex` locates it). A host element's `active.id` is whatever the host registered.

```tsx
import { SfDndProvider } from "@tarassov-ch/swiss-function/lib/dnd";
import { useDraggable } from "@dnd-kit/core";

function HostChip({ id }: { id: string }) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id, data: { id } });
  return <span ref={setNodeRef} {...listeners} {...attributes}><Chip>{id}</Chip></span>;
}

<SfDndProvider>
  <HostChip id="task-42" />
  <DataTable data={rows} columns={cols} reorderableColumns />
  <Explorer nodes={tree} columns={cols} editable
    // A host chip's active.id is the host's own id. A drag arriving from
    // another widget carries a namespaced active.id; its real id is in
    // active.data.current (blockId / nodeId / columnId per widget).
    onExternalDrop={({ active, overNode }) => attach(String(active.id), overNode?.id)} />
</SfDndProvider>
```

---

## CSS variables set per-instance

Set via a prop or inline style and read by the component's stylesheet:

| Variable | Component | Set by |
| --- | --- | --- |
| `--sf-timeline-color` | Timeline | `color` prop |
| `--sf-timeline-range-opacity` | Timeline | `rangeOpacity` prop |
| `--sf-datatable-fade-rows` | DataTable | `edgeFade.rows` |
| `--sf-datatable-fade-density` | DataTable | `edgeFade.density` |
| `--sf-datatable-col-min` | DataTable | minimum column width (default `3u`) |
| `--sf-fill-color` | DataTable | `columnFill.color`: the fill backdrop's dither colour |
| `--sf-dialog-x` / `--sf-dialog-y` | Dialog | drag position of a `draggable` Popup |
| `--sf-wa-gap` | WindowArray | `gap` prop: column/window gap and gutter width |
| `--sf-wa-elevation` | WindowArray | `elevation` prop: resting window shadow; inherits, so set it on an individual `WindowArray.Window` (`style`) to raise just that window |
