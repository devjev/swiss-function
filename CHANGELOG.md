# Changelog

Notable changes per release. Entries up to and including **v1.15.2** were
reconstructed from the git history (`scripts/changes/backfill.mjs`) — the
project predates the changeset flow. From **v1.16.0** on, entries are generated
from the changesets in [`.changes/`](.changes/README.md) by `just release`. The
parenthesised tag on each heading is the semver bump.

## v4.6.1 — 2026-12-14

### Patch

- WindowArray: the drag ghost now stays under the pointer. It used to start at the window's left edge, so a window taken by the right end of its title bar dragged a ghost far to the left of the pointer.

## v4.6.0 — 2026-12-14

### Minor

- ButtonGroup: add elevation prop (0..5) for the cast underneath joined buttons
- Chat & ChatDrawer: use full-strength ink for tool calls, add one-line tool collapse (compactTools), lazy DataTable rendering (table='data-table'), and native follow-up prompt queuing (queueable/queue)
- WindowArray: deprecate split view, add vertical window resizing, viewport-proportioned layout modes (single/halves/thirds/primary/focus/fit), and click/arrow reveal for partially hidden windows

## v4.5.0 — 2026-12-02

### Minor

- Outliner: a block menu in place of the id key. It opens from a key at the end of a row, a right click on a block at rest, a long press, and Shift+F10 or the Menu key, and it copies the block's reference, id, link, embed or markdown, edits, duplicates, moves, folds, zooms, lists the blocks that refer to it, and deletes. blockMenuItems lets an application add, reorder or drop items; blockHref gives the address that Copy link copies; blockMenu={false} takes the menu away; apiRef.openMenu(id) opens it. Copying a block's reference now takes the key and Enter, where the id key took one click.
- Outliner: a schema for the records of an outline, and its checks, in outliner-schema. OutlineSchema says which fields the records of a tag have (text, number, date, boolean, choice, reference; required; many); readSchema reads one written in the outline, under blocks tagged #schema; checkOutline gives the marks for a missing required field, a value of the wrong type, a reference to a block of another tag and a reference to a block that is gone; keepMarks keeps the marks of unchanged blocks stable. The properties table gains a flag column, a truth value read from yes, no, true and false.
- Outliner: marks on blocks from outside. marks (by block id, each { label, tone, source }) puts a sign at the end of a row in the colour of the block's strongest mark, always shown, with every mark as its name; the block menu reads the marks at its head, and blockMenuItems receives them as target.marks. The row carries data-mark for the application's styles and for a Minimap. The outline makes no marks of its own: they are the findings of the application's check, search or engine.
- Outliner: the outline as rows. A new entry, outliner-schema, of pure functions: readOutline(tree) gives the tables blocks, roots, children, properties, links, tasks and dates for an application's own database, index or query engine, with each property value read into a number, a day or a reference; changedRows(before, after) gives the rows to delete and to insert between two trees, and reads only the blocks that changed; readValue reads one value. A reference inside a code span or a fenced block no longer counts as a reference in the block menu.
- Outliner: Turn into, in the block menu. A submenu makes a block text, a heading of level 1 to 3, a task, a numbered item or a quote; an OutlinerMenuItem with items is a submenu, so an application's items can have one too. Menu and ContextMenu gain the parts SubmenuRoot and SubmenuTrigger.

## v4.4.1 — 2026-12-01

### Patch

- Chat: in the log view (`variant="log"`) a reply that ends in a code block is one blank line above the next turn, as any other reply is. The code block's own blank line and the line above the turn added up to two.
- ChatTable (the chat's `table` part): every row is one unit and what follows the table stays on the baseline grid. A cell was a line 1px short of a unit with a 1px collapsed border, so the table was a pixel taller than its rows and the text after it sat a pixel off the grid. The browser also rounds a border to whole device pixels: at a scale where a CSS pixel is not a whole number of them (105%, for one) the border was thinner than 1px, and at a 20px unit the rows were 19.955px apart. The rules across the table are now inset shadows, which take no height; the rules down it stay borders, and the table looks as before. An app that drew the rules as inset shadows itself can drop that override.
- `useCollapse`, and the components built on it (Reflow, MenuBar, Prose, ContextEditor, ChatDrawer's margins), no longer decide from a measure taken while the element has no box. In a `display: none` subtree, such as a tab panel kept mounted, the element and the probe that resolves `collapseAt` both measure 0. The probe's 0 was cached, so an element measured first while hidden never collapsed once shown: a view in a hidden tab with `collapseAt: "900px"` stayed wide at 763px. Such a measure now leaves `collapsed` as it was and is not cached, and the element is measured again when it shows. SplitPane's `overlayAt` had the same flaw and has the same fix. Three other measures follow the same rule: a hidden WindowArray keeps its orientation (it turned vertical), a hidden resizable Grid keeps its gutters (they moved or went), and FieldLayout leaves a hidden resizable control alone (it snapped it to one unit) and gives one that mounts hidden its whole-unit height when it shows.
- SplitPane: a closed panel is `inert`. It was 0px wide but stayed in the tab order and the accessibility tree, so the field of a closed ChatDrawer took the focus by Tab. Its content stays mounted and keeps its state. The panel turns inert as it starts to close and stops as it starts to open, so its content can take the focus while the panel grows; an overlaid panel (`overlayAt`) behaves the same. ChatDrawer: Close in full screen leaves full screen too (through `onExpandedChange`), and a closed drawer no longer shows full screen when `expanded` stays on. Before, the closed panel stayed over the page.

## v4.4.0 — 2026-11-30

### Minor

- Dark theme: a lighter graphite page. `--sf-color-bg` moves from `#0a0a0a` to `#1a1a1a`, with the raised surface, text field, divider and elevation cast moved by the same contrast steps. Primary (`#4e70fc`) and danger (`#e73937`) brighten slightly to keep their balance between white labels and the page.

## v4.3.0 — 2026-11-30

### Minor

- Chat: a tool call's line is cut to one line while folded, so a long argument list no longer fills the transcript (a press on the line or Ctrl+O shows it whole). Tool calls and their output are set in the new `--sf-chat-tool-fg` (muted by default) so they read apart from the reply.
- Tabs: a `color` on `Tabs.Tab` tints that tab's face and colours the indicator strip while it is selected.

## v4.2.0 — 2026-11-30

### Minor

- Chat: three or more consecutive calls to the same tool fold into one line with a count (`notes_delete ×28`) and the run's status, with the latest call under it; a press on the count or Ctrl+O lists every call. `groupTools` (`"name"` by default, `"any"`, `false`) sets what makes a run. `ChatToolGroup` is exported for a host's own parts. In the log view a blank line now separates a reply's text from its tool calls. Each new exchange starts further down: two units in the terminal view, one blank line in the log view.

### Patch

- Selector: an empty compact selector keeps a minimum width, so the field and its dropdown no longer shrink to a few pixels

## v4.1.0 — 2026-11-28

### Minor

- Overlays stack in the browser's top layer, in the order they open. Every overlay's portal (Dialog, Drawer, Popover, Menu and ContextMenu, the MenuBar dropdowns, the Picker, Selector and Combobox lists, the DatePicker calendar) and the Outliner's keyboard bar enter the top layer as they mount (`popover="manual"`), so the one opened last is on top. Fixed: a Dialog opened from an open Popover painted under the Popover (the scale put popovers above dialogs whatever the order). A page element at any z-index now sits under an open overlay; an app's own element that must show above one (a toast) enters the top layer after it, with `popover="manual"` and `showPopover()` (see docs/API.md, Conventions). Dismissal, focus and scroll lock are unchanged. In a browser without the Popover API (Firefox before 125, Safari before 17) the portals stack by a z-index above the `--sf-z-*` scale in the same order. The React context that lifted a floater above its overlay (issue #82) is gone. Closes #83.

### Patch

- DataTable, Explorer and WindowArray load dnd-kit only when a drag feature is on, as TableInput, ContextEditor, AgentComposer and Outliner already did: `reorderableColumns` for DataTable; `editable` or `reorderableColumns` for Explorer, and any Explorer under an `SfDndProvider`; `onWindowMove` for WindowArray, and any WindowArray under a provider. Their entries no longer import dnd-kit, so a consumer that turns none of these on no longer bundles it. The drag code renders beside each widget's elements and wraps none of them, so nothing remounts when it arrives: a focused header control keeps its focus, and a window's content keeps its state. Until it has loaded, in the first moments after mount, a drag does not start yet; an Explorer row takes `data-draggable` and a WindowArray title bar `data-movable` once one can. Header cells take dnd-kit's pointer, mouse and touch activators and, under a provider too, no longer its keyboard one, as AGENTS.md describes them. Closes #93.

## v4.0.0 — 2026-11-28

### Major

- Chat is restructured after a terminal agent's window (the pi coding agent) and set like a terminal: one monospace column on the unit grid, full-width entries one line apart, no bubbles and no right-aligned voice. The user's turn is a band in a tint of the accent, a reply sits on the page as terminal markdown, and under the transcript a dock stays put: the editor between two one-line rules with the `working` indicator set into the top one (`onInterrupt` on Escape), `aboveEditor` / `belowEditor` slots for the host, and `footer` status lines whose left side gives way and whose right side stays. `header` is a start banner that scrolls away. New parts: `tool` (a neutral band with the call line, the output cut to its last or first lines behind a marker, a closing note; Ctrl+O opens every block, a press on a marker one; a failure takes the danger rule) and `table` (a host's data as a real table drawn the way a terminal draws one, numbers in Swiss format ending their column, scrolling inside itself when wide). `ChatTable` and `ChatTool` are exported for a `renderPart` block of the host's own, and `ChatBlock` gains the `band` variant, now its default (`framed` and `plain` stay). Up and Down in an empty field walk the earlier messages. The send key shows only where the primary pointer is a finger (`sendKey`: `"auto"`, `true`, `false`). The jump-to-latest key is a reverse-video label. `Markdown` (and `StreamingTerminalText`) take `variant="terminal"`: one monospace size, headings told by weight and their `###`, fences kept and no box around code, `-` bullets, tables ruled like box drawing. `ChatDrawer` forwards the new props and its chat's working indicator follows `thinking`. **Breaking:** `messageStyle` is removed from `Chat` and `ChatDrawer` with the tape, box and squircle surfaces (retune the bands with `--sf-chat-user-bg` / `--sf-chat-block-bg`); the error part is a terminal error line with a `[Retry]` key in place of the glitch block; the choices and tree blocks lose their `select` / `tree` title bars; `ChatBlock` without a `variant` is a band (pass `variant="framed"` for the ruled panel); `borderColor` colours the editor's two rules, the field itself has no border. Refs #111.

### Minor

- Chat: a completion list under the editor and prompts in the editor's place, as a terminal agent has them. `completions` is asked for entries while a trigger is typed (`/` as the first character of the input for commands, `@` and `#` at the start of any word), synchronously or as a promise; the list shows five lines at a time in three columns (the cursor mark, the label, the description, dropped in a narrow chat), the arrows move it, Enter or Tab takes an entry, Escape closes it. An entry can be `partial` (a directory: the list asks again for what is inside) or act instead of writing (`onSelect`, for `/clear` or `/model`). `prompt` replaces the editor with a question: `select` (a list, scrolling past `rows`), `confirm` (starting on No), `input` (one line) or `custom` (the host's content), with key hints for a keyboard and a `[Cancel]` key for a finger; the draft in the editor is kept. `useChatPrompt()` asks from code and resolves with the answer (`await ui.confirm("Delete?")`). `ChatDrawer` forwards both. Refs #111.
- Chat: the faces are the host's to choose. `fonts={{ text, user, code }}` sets the replies and the chrome, the user's text and the editor (the text face when unset), and code, inline code and tool calls (monospace when unset); `--sf-chat-font`, `--sf-chat-font-user` and `--sf-chat-font-code` set them app-wide, and the prop wins for one chat. The default stays monospace throughout. Any face is sized to the system's x-height, a line mixing the text face with code stays one unit tall, and the tree guides stay monospace. `ChatDrawer` forwards `fonts`. Markdown's terminal reading takes `--sf-prose-font` and `--sf-prose-code-font`. Refs #111.
- Chat: a log view (`variant="log"`) for a panel, with no line spent on spacing. No blank lines between entries or the parts of a reply and no bands: the user's line starts with a `>` and is set in the accent (`--sf-chat-user-fg`), the reply in ink, the reply is indented under it, and a tool call is one line with its status at the end, its output folded to one line under an elbow (`└ last line +11 lines`) until a press or Ctrl+O opens it. The chat drops its frame in this view (`frame` brings it back). `ChatDrawer variant="log"` fills the panel with it: no gutter around the chat, no frame or cast on it, and a rule under the header. Code in a reply shows as code in the log view: highlighted, one cell in, without the fence lines, with a blank line after it. Markdown's terminal reading highlights a fenced block whose language it knows (JavaScript and TypeScript, Rust, Go, the C family, Python, Ruby, shell, SQL, JSON, YAML, CSS, and a diff by line) in CodeEditor's restrained `primary` style: keywords in the accent, names bold, strings italic, comments a step back. A small built-in tokenizer does it, with no grammar and no new dependency; a fence with no language stays plain. `--sf-prose-code-fence: none` drops the fence lines, `--sf-prose-code-indent` sets the code's indent and `--sf-prose-code-after` the space after it. The terminal reading also lets a table wider than the text scroll inside itself; it was cut at the chat's edge on a phone. Refs #111.
- Chat on a phone, with its on-screen keyboard. Return breaks the line and the send key sends where the primary pointer is a finger (`enterSends`, `"auto"` by default; Ctrl+Enter or Cmd+Enter sends either way), and the soft keyboard's Return says which. Sending keeps the focus in the field, so the keyboard stays up. With a finger the chat raises no keyboard on its own: the editor no longer takes the focus on mount, when a run ends, on the jump-to-latest label, or after a prompt answered by a tap. A tap anywhere on the editor block focuses the field. `[stop]` stands in the working rule for Escape. The status lines step aside while the keyboard is up for the chat's field. A scroll that reaches the transcript's top or end no longer carries on into the page. `ChatDrawer` pads its panel by what the keyboard covers and what the browser panned out while a keyboard is open, so its header stays in view and its editor sits on the keyboard. Fixed: in a narrow container (a phone, where the panel overlays the app) full screen stayed inside the container; it fills the window. New entry `lib/keyboard`: `useVisibleInsets`, `useKeyboardOpen` and their pure forms, for a full-screen page of the host's own. Refs #111, #110.
- GridOverlay: a development overlay that draws the unit grid over a region and names its cells, for talking about layout with an agent. A cell is one unit square (it follows the density); rows and columns count from 1 at the top left, row first (`3:2`), and a range joins two cells (`3:2-5:10`). It draws the cell edges (stronger every `major` cells), `row:col` at the major crossings, the body text's baseline in every unit line (measured from the region's own face), and the cell under the pointer. It takes no pointer events, so the app works under it; the panel's Pick names a cell or a dragged range, copies the name and calls `onPick`, and `marks` outlines places by name, so an agent can show what it means. `cell` (1, 2 or 4 units), `major`, `layers`, `fixed` for the viewport. The naming helpers (`cellAt`, `rangeOf`, `formatRange`, `parseRange`, …) are exported. In the story server, `?grid` shows it over any story (`?grid=2` for 2u cells, `&mark=3:2-5:10`), and Alt+Shift+G toggles it. Closes #112.
- `npx swiss-function guide` writes a guide to using the library into the host project, for the coding agents that build its UI: the components and when to reach for each, the conventions and the anti-patterns, built from AGENTS.md without its contributor sections. It writes `SWISS-FUNCTION.md` (`--out` for another path), with links to the full prop reference and AESTHETICS.md, which now ship in `dist/guide/`. `--link` adds a reference to it from `AGENTS.md` and an `@` import from a `CLAUDE.md` of its own, once. It overwrites only a file it wrote itself (`--force` otherwise); `--stdout` prints it. Run it again after upgrading. Closes #113.

### Patch

- Charts: the fullscreen key of BarChart, BridgeChart, BoxPlot, DotPlot, BulletChart and Marimekko sat against the nearest positioned ancestor (often the page's top-right corner) instead of its own chart, and their full screen was a strip of the chart's own height at the top of the window: the chart's root height outranked the scaffold's full-screen rule, depending on stylesheet order. The six roots are positioned, and the full-screen rule outranks any chart root. Found with GridOverlay, whose positioned region moved the stray keys. Refs #112.

## v3.6.2 — 2026-11-27

### Patch

- WindowArray: the `controls` paddles stay hidden on touch. They used to be always visible there, and in the vertical orientation the top one sat on the first window's title bar; a swipe scrolls the strip and a tap activates a window. A mouse pointer near an edge and keyboard focus bring them up as before.

## v3.6.1 — 2026-11-27

### Patch

- DataTable: a group title stays in view. The title and its chevron keep to the visible part of their group while the table scrolls sideways, stopping at the frozen columns, so a group wider than the table (the usual case on a phone) no longer shows an empty band with its title off screen.
- DataTable: frozen columns pin at the inline start, so they stay in place in a right-to-left table (they used a physical left offset and scrolled away), with the edge shadow on the correct side.
- HorizonChart: a tap pins the row under the finger. The click took its row from the last hover reading, which a tap never produces, so selection and `onPointActivate` did nothing on touch.
- WindowArray: a column rendered with no windows keeps its track as a drop target again, with a tint and an outline while a dragged window is over it. Since the pop-out work it was not rendered at all, so nothing could be dropped into it.
- WindowArray on a wrapped band (a phone, a narrow pane): Up/Down, Shift+Up/Down, the paddles and `apiRef.switchColumn` step one line at a time and reach every window, where they used to jump from band to band. `snap` settles on either edge of every line. The paddles and the arrow keys pass over popped-out windows, and a Shift+move no longer spends a key press on one. A focus move onto a column or line as large as the visible area keeps its title bar in view. The paddles take a 44px hit area on touch.

## v3.6.0 — 2026-11-26

### Minor

- Charts under a finger: a finger that rests 300ms on a plot takes the crosshair and the tooltip with it until it lifts (the touch form of hover). Before the rest the gesture stays the page's scroll or a zoomable chart's pan, and a pinch zooms as before. Every chart with a hover reading has it through the shared scaffold; `useScrub` in `lib/chart` is the hook.
- Charts on a narrow plot: with `controls`, a plot narrower than the tool palette (a phone) folds the toolbar into one row: a tool key that shows the armed tool and opens the tools as a named menu, Reset, and Delete while an annotation is selected. The zoom keys move into that menu for a mouse and drop out for a finger, which pinches. The full toolbar covered about 40% of a 390px plot and ran past its frame.
- `DataTable` and `Explorer`: `columnShrink` (`"auto"` by default, `"squeeze"`, `"hold"`). On a touch device the columns now keep their width and the table scrolls sideways, where every column used to shrink to its minimum, with each cell cut by an ellipsis, before the table scrolled anyway. A mouse keeps the squeeze. The switch is the `--sf-table-column-hold` token (0, or 1 under `pointer: coarse`), read in the track's minimum; `columnShrink="squeeze"` restores the old behaviour on touch. A dithered fade on the trailing edge shows while there is more to scroll (follows the hold state; `edgeFade={false}` removes it, `edgeFade` on shows it for a mouse too). `Explorer`'s header now follows a sideways scroll of the tree, and a tree column with no `width` holds at 200px.
- `WindowArray` in a narrow container: the vertical orientation no longer squeezes the windows of a column side by side under the width of a title bar. `windowMinWidth` (px, default 240) is the least a window is wide there; a band wraps its windows onto further lines of the same height, so a five-window column on a phone is five full-width windows in order. The order, the keyboard and the reported `WindowMove` are unchanged; a band keeps one resize gutter, which sets its lines' height; the horizontal strip is untouched.

### Patch

- Chart labels in narrow plots: the idle axis parts its minimum and maximum labels when they would print over each other (their tick marks stay on the data; an axis too short for both prints the maximum alone); `Timeline` measures its tick labels and prints every second, third, sixth or twelfth one where neighbours would touch, keeping every tick mark; an annotation label that would cover an earlier annotation's label takes the other side of its anchor.
- `DataTable`: frozen columns that take more than half of the table's width stop being pinned and scroll with the rest, on any device, and pin again when the table widens (the `rowNumbers` gutter stays). A 192px frozen column left 134px for everything else on a phone. On touch, the last column's resize handle no longer reaches past the grid, which gave every fitting table a few px of sideways scroll.
- `npm run mobile` counts a control cut by the screen edge with nothing to scroll it back (an overlay wider than its frame), skips `inert` subtrees, names SVG elements by their class, and treats an annotation label over a mark's own label as layering.
- Safe areas: the full-screen forms of the charts and of `ChatDrawer` pad themselves by the `--sf-safe-*` tokens, and a full-screen `Graph` or `Map` keeps its canvas edge to edge and moves its `Controls`, `Minimap`, fullscreen key and the map attribution in. A full-screen surface publishes the insets to its corner overlays as `--sf-fs-*`.
- `Selector layout="compact"` is never narrower than its count, Clear and chevron (a tight flex row cut them off); in `layout="inline"` the chips hidden behind the overflow mark are `inert`, so an unseen remove key takes no tap and no Tab stop. `ChatDrawer`'s `menu` slot clips and keeps room for a folded `MenuBar`'s overflow key instead of letting the bar draw under the action keys.

## v3.5.0 — 2026-11-26

### Minor

- `Calendar` adapts to its own width: the week view shows as many days as fit (`weekDays`, `"auto"` by default: the ISO week, three days or one day from the focused date, with prev / next stepping by the days shown), the toolbar wraps instead of clipping, week headings no longer print the day number over the weekday, an event shows its time and title whole or not at all, and the month grid shortens `+4 more` to `+4`. A busy week in a short month view no longer prints its overflow line over the next week.
- Narrow containers: `SplitPane` (and `ChatDrawer`) lay the panel over the main pane under `overlayAt` (20 units by default, `false` to keep pushing) instead of squeezing the main pane to a sliver; a tap beside the panel or Escape closes it. `Dialog.Popup` takes `fullscreen` (`true` or `"narrow"`, the default for a draggable or resizable popup) and a sized popup no longer exceeds the viewport, which put the close key off screen on a phone. `Grid minColumnWidth` gives as many equal columns as fit, down to one. `Stat` shrinks its figure to the card instead of cutting it with an ellipsis (`useFitText`). A `split` `Prose` stacks its outline above the body. `Picker` keeps its clear and open keys on the value's row in a narrow cell, the `Graph` toolbar stays inside a narrow surface, a `Minimap` rail never takes more than two fifths of its row, and the options of a `Chat` choices block grow with wrapped text instead of running into each other.
- `Outliner` shows a toolbar above the on-screen keyboard while a block is edited on a touch device (`toolbar`, `"auto"` by default): outdent, indent, move up, move down, task, undo, redo and a key that leaves the text, each running the command its keyboard chord runs without taking the focus. Six glyphs (`Indent`, `Outdent`, `Undo`, `Redo`, `Task`, `KeyboardHide`) and eight icon slots come with it.
- Touch: the library now adapts to a device whose primary pointer is a finger (`@media (pointer: coarse)`), with nothing to switch on. The root takes the comfortable density unless it carries a `data-density` (set `data-density="compact"` to keep the dense metrics on a phone); every text field is at least 16px, under which iOS zooms the page on focus (`--sf-text-entry-min`); small controls answer on a 44px hit area while keeping their size (`--sf-hit-min`, `--sf-hit-tight`, and the `hitArea` classes at `/lib/hit-area` for an app's own controls); hover styles apply only to a hovering pointer, so a tap no longer leaves a stuck highlight; `Dialog` and `Drawer` size to the dynamic viewport, and the surfaces that reach a screen edge pad themselves by the new `--sf-safe-*` tokens. New hooks: `useCoarsePointer`, `useMediaQuery`. `@base-ui/react` moves to `^1.9.0`, which carries its iOS scroll, focus and keyboard fixes.
- Touch gestures: every drag now uses one sensor set, `useSfSensors` (`/lib/dnd`): a mouse drags after 4px, a finger after resting 250ms or at once on a handle. Draggable `Explorer` rows and reorderable `DataTable` / `Explorer` headings no longer block touch scrolling. `Explorer` opens its context menu on a long press (iOS fires no `contextmenu` event; `useLongPress` is exported for the same use), and a `DataTable` cell opens its editor on a second tap. Splitters, resize edges and slider thumbs are easier to grab with a finger.

## v3.4.0 — 2026-11-23

### Minor

- Text links take their own tokens, the text and the decoration apart: --sf-link-color, -font-weight, -font-style, -decoration-line, -decoration-style, -decoration-color, -decoration-thickness, -underline-offset and three hover tokens, with a set per kind (wiki links, #tags, external links) that falls back to the base. By default a link is set in the text colour around it under a thin accent rule, an external link carries a ↗ marker, a #tag reads as accent text without a rule, and a focused link shows the focus ring (#109).

### Patch

- Calendar: in the week view the day columns line up with their headings under a classic scrollbar (Windows, most Linux desktops); the hour grid's scrollbar had narrowed the columns alone.
- Calendar week view: the all-day label keeps one line; an event shorter than a line of text is drawn one line tall, with its start time and title, and two such events in a row sit side by side; a narrow event shows its start time alone instead of wrapping the range; the view opens with the 07:00 label whole.
- DataTable: a tree table's column filters reach every level. A row stays when it or a descendant matches, the path to a match shows open while the filter is active (the expanded state is left as it was), and a text column's checklist lists the values of every level (#108).
- DataTable and Explorer: a click inside a column's filter popover no longer sorts that column (toggling a value re-sorted the table).

## v3.3.0 — 2026-11-23

### Minor

- Outliner: highlights. `==text==` marks text in yellow, `=={green}text==` in one of six colours (yellow, green, blue, pink, orange, purple), and pasted `^^text^^` reads as yellow. Mod+Shift+H highlights the selection and, pressed again inside a highlight, steps through the colours and then takes it off; `/highlight` picks a colour by name. New tokens `--sf-color-highlight-*` (light and dark, listed in ThemeBuilder). `Markdown` takes `remarkPlugins`, further remark plugins after remark-gfm.

### Patch

- DataTable: a checklist filter tests each row against a Set built once per filtering pass. Unchecking one of 10k distinct values tested every row against a 9,999-entry array; the toggle took 240ms in a production build and now takes 31ms. Tree tables get the same through table-core's `resolveFilterValue`. DataTable and Explorer share the filter tests in `lib/filter`.
- Outliner: a numbered block's number is its bullet. A numbered block showed a dot and then its number; the number now stands in the bullet's place, is the block's handle (a click zooms, a drag moves) and is tinted when the block is folded. The numbers of a run take the width of the last one, so the texts line up past nine. Entering a numbered block moves nothing: the source's number stands where the bullet's did.

## v3.2.0 — 2026-11-20

### Minor

- Outliner: formulas render where a block is shown as one plain line. The breadcrumb, the label that follows a dragged block, a board's column titles and dragged card, and a query's results (the text and the path) now render the registered inline spans (`$x$` as math) instead of showing their source. New export `OutlinerLabel` (`content`, `plain?`, `empty?`) for a registered block type that lists other blocks. **Changed behaviour:** an inline span holds no backtick, so a price before a code span (``for $5 and `$x$` ``) stays text. **Fixed:** an inline formula at a font size where the line's spare height is odd (the breadcrumb's) made its line half a pixel taller.

## v3.1.0 — 2026-11-20

### Minor

- Outliner: block types, read from a block's text (issue #105). **Text blocks:** `# ` / `## ` / `### ` headings (Mod+Alt+1 to 3), `> ` quotes (Mod+Shift+.), `> [!note]` / `[!tip]` / `[!warning]` / `[!danger]` callouts, `---` dividers, fenced code blocks (Enter and Tab stay inside the fence), and `1. ` numbered items that continue on Enter and renumber by place. **Tasks:** `[/] ` in progress and `[-] ` cancelled, a count of done tasks on their parent (`2/5`), and `@2026-11-25` due dates as a chip that opens a calendar (late dates on open tasks take the danger tone). **Structured blocks:** `key:: value` properties (new export `blockProperties`), an image alone in a block with a draggable width (`![alt|320](url)`), `{{table}}` and `{{kanban}}` over the block's children (cards drag between columns), and `{{embed ((id))}}`, the referenced block shown again and editable in place. New prop `onUpload` for pasted and dropped files; new CSS variable `--sf-outliner-key-width`. **Changed behaviour:** blocks whose text begins with these markers now render as the type (a `1. ` number is rewritten to its place in the list on the next edit), a pasted ordered list keeps its numbers, and `@YYYY-MM-DD` renders as a chip. Fixed: the `#[[Two Words]]` tag pattern missed its Unicode escapes.
- Outliner: the block-editing loop of Roam Research and Logseq (issue #104, milestone 1). Enter splits the block at the caret (at the start it inserts a block above, in a block with open children it makes the first child, on an empty nested last child it outdents); Shift+Enter is the line break. Backspace at the start merges into the previous block and Delete at the end merges the next one in. The arrow keys cross blocks, Up and Down keeping the caret's horizontal position. Tab, the move chords (Alt+Shift+Arrows or Mod+Shift+Arrows, now crossing into the neighbouring parent) and the fold chords (Mod+Up / Mod+Down) work while typing and keep the caret. A click enters a block at the clicked character. The editor grows with soft-wrapped text and entering a block shifts nothing. Each block has a bullet (ringed when folded), indent guides run under each parent, and the fold arrow shows on the hovered and the active row. An empty outline shows a placeholder that starts the first block (`placeholder`). The root is a `tree` of `treeitem` rows, one tab stop: a Tab into it does not select, Escape steps from the text to the block and then releases. **Changed behaviour:** `onChange` now fires on every keystroke (text is live; Escape no longer discards an edit). Outdent takes the following siblings along as children. Ctrl/Cmd+Enter no longer inserts a line break (Shift+Enter does). The row hover tint is gone and the chevrons are no longer primary. `Outliner` now forwards its ref and spreads HTML attributes onto the root, as API.md already said. `TreeChevron` takes a `tabIndex`.
- Outliner: undo, block selection and clipboard (issue #104, milestone 2). One undo stack covers text and structure (Mod+Z, Mod+Shift+Z or Mod+Y): a step restores the tree and the caret or selection, and keystrokes in one block join into one step until a pause. Blocks select in runs: Shift+Up / Shift+Down from a block's first / last line select it and then extend block by block, Mod+A selects the text and then every block, and a drag from one block into another or a Shift+click selects the blocks between. Tab, the move chords and Backspace / Delete act on every selected block. Copy and cut put the selected blocks on the clipboard as a markdown list; pasted lists and blank-line-separated paragraphs become nested blocks, while a single line still pastes as text. **Changed behaviour:** a selected block includes its children (they are tinted with it), and deleting a selected block now removes its children too (they moved up a level before); undo brings them back. The root is `aria-multiselectable`.
- Outliner: registered block types and block commands (issue #105, tier 3). New prop `blockTypes`: an app registers a type as `{ name, aliases?, match?, render, command? }`, matched as `{{name args}}`, as a fenced block in a language, or by a function, and asked before the built-in types. A type can also declare `inline` (`{ open, close?, render }`), a span it renders inside any block's text; a one-character delimiter pairs while typing, so `$` closes itself when math is registered (a digit right after the opener is taken for a price and the closer goes). A formula inside a line that is taller than the line leaves the row on the unit grid. New entry `@tarassov-ch/swiss-function/outliner-blocks` with six types, most of which take the app's engine: `createQueryBlockType` (`{{query words}}`, with `searchBlocks` as a plain text search; it waits 200ms after the last change to the tree before it runs again, `debounce` sets the wait), `createMathBlockType` (`$$ ... $$` as a block and `$x$` inside a line, set by KaTeX, which is a new dependency, loaded with its stylesheet on first use), `createDiagramBlockType` (a fenced `mermaid` block), `createDataBlockType` (a fenced `csv`, `tsv` or `json` block as a `DataTable`), `createCodeBlockType` (a fenced block edited in a `CodeEditor`) and `createLinkPreviewBlockType` (a block that is one URL). `/` now lists block commands (Heading 1 to 3, Task, Numbered list, Quote, Note, Warning, Code block, Divider, Table, Board, Embed, and a registered type's command), after the app's own entries; `commands={false}` turns them off. A completion entry can carry `onSelect` and run an action. New exports from the Outliner entry: `useOutlinerTree`, `fenceBody`, `fenceSource`, types `OutlinerBlockType` and `OutlinerBlockProps`. The highlighted entry of a long completion list now scrolls into view. **Changed behaviour:** typing `/` at the start of a word opens the command list even without `completions`.
- Outliner: zoom, drag, virtualization and an imperative handle (issue #104, milestone 4). **Zoom:** a click on a bullet, Mod+. or Alt+Right zooms into a block, which becomes the outline's title with its children as the first level and a breadcrumb back (Mod+, / Alt+Left zoom out); new props `root`, `defaultRoot`, `onRootChange`, `zoomable`, `rootLabel`. **Drag:** a bullet drags its block, or the selected blocks, to the gap and depth the pointer picks, with a line that shows the place; `reorderable` (default true), dnd-kit loaded on demand, and the outline joins an `SfDndProvider`. **`virtualized`** renders only the rows on screen (give the outline a height). **`frame={false}`** drops the border, background and padding. **`apiRef`** (`OutlinerHandle`): `focus`, `select`, `edit(id, offset)`, `getSelection`, `undo`, `redo`. Each block now reports `aria-posinset` and `aria-setsize`, and the tree is named "Outline" when no label is given. **Changed behaviour:** a click on a bullet now zooms (`zoomable={false}` turns it off) and a bullet can be dragged (`reorderable={false}`); `role="tree"` and `aria-label` / `aria-labelledby` moved from the root element to a child of it (the root is the frame and still takes the ref, `className` and the other attributes).
- Outliner: typing assistance (issue #104, milestone 3). Brackets pair: `[`, `(`, `{` and a backtick insert their closer, a closer that is already next is stepped over, Backspace between an empty pair removes both, and with text selected those keys and `*`, `_`, `~`, `^`, `=` wrap it. Formatting chords: Mod+B, Mod+I, Mod+Shift+S toggle bold, italic and strikethrough, Mod+K makes a link. Tasks: a block that starts with `[ ] ` or `[x] ` shows a checkbox, and Mod+Enter cycles no task, open, done (in the text and on selected blocks). `#tags` and `#[[Two Word]]` tags render as wiki links. New `completions` prop: `[[`, `((`, `#` or `/` at the caret opens a list under the trigger, filled by the app (sync or async) and chosen with the arrows and Enter or Tab while the caret stays in the text; new types `OutlinerCompletion`, `OutlinerCompletionRequest`, `OutlinerCompletionTrigger`. **Changed behaviour:** Ctrl/Cmd+Enter in a block now toggles a task, and a `#word` in a block's text now renders as a link.

## v3.0.1 — 2026-11-15

### Patch

- Calendar: the year view's mini months size their day columns as minmax(0, 1fr), so switching to the year view no longer measures all 504 day buttons before laying them out (layout 50ms to 40ms at 4x CPU throttling).
- Charts: date labels reuse one Intl.DateTimeFormat per option set instead of building one per label (Scatterplot, HorizonChart, CandlestickChart, Flows). A Multiples grid of 40 daily Scatterplots mounts in one 90ms task instead of 930ms and 230ms.
- Charts: getTextMeasurer returns the same function for the same font until the caches are cleared. Charts list it as a memo dependency, so every hover re-render recomputed every label layout; a hover sweep over a 5k-point Scatterplot now holds 33ms frames at p95 (50ms before) and allocates half as much.
- DataTable: sorting a text column computes each row's sort key once instead of on every comparison. Sorting 100k rows by a text column takes 32ms instead of 414ms; the order is unchanged.
- Graph: a large graph mounts about three times faster (369ms to 121ms for 10k nodes and 20k edges). Attribute writes go out in one batched update and only when a value changes; Sigma was refreshing once per written node or edge (150k refreshes per mount). Settings are written only when they differ, and the first resize callback no longer redraws.
- Graph: layout transitions and layout writes update all node positions in one batched graph update per frame instead of one event per node and coordinate (20k events per frame on 10k nodes). A Concentric switch on 10k nodes draws its transition at 67ms per frame instead of 83ms at 4x CPU throttling.
- Histogram: the automatic bin count, the density bandwidth and the density estimate share one sort of the sample, done in a Float64Array (native numeric sort) instead of three comparator sorts. A 100k-sample histogram with a density curve mounts in 50ms instead of 120ms.

## v3.0.0 — 2026-11-15

### Major

- Compact density by default. The base metrics move from 16px text on a 24px unit to 14px on a 20px unit (`--sf-font-size-base`, `--sf-leading-base`; `sm` / `lg` type at 12 / 16px), so a control is 30px, a small one 20px and a large one 40px. `data-density="comfortable"` on any ancestor restores 16px on 24px for that subtree, and `data-density="compact"` switches a region back; floaters that portal to `<body>` take the root's density. New token `--sf-table-row-height`: the default body row of `DataTable` and `Explorer` (1.25 units = 25px compact, 1.5 units = 36px comfortable; `Explorer`'s comfortable default was 32px), measured at mount, with `rowHeight` still overriding per instance. The `--sf-space-N` ladder is now sixths of the unit and follows the density. Sizes that were rem or px literals follow the unit: `Checkbox`, `Radio` and `Switch` boxes, the `xs` / `sm` cell fonts of `DataTable` / `Explorer` / `TableInput`, the width floors of `Picker`, `Selector`, `Menu` and `Combobox` (8 units, was 12rem), `ColorPicker`, `Slider` length, `Widget` parameter fields, and the `TableInput` and column-filter virtual rows. `DataTable` `overflow: "wrap"` needs a `rowHeight` of 2.5 units for two lines (50px at the default density). New `lib/useCssPx` (`useCssPx`, `measureCssLength`, `DEFAULT_UNIT_PX`) for code that needs a token in px.
- Sharper default look. Palette: pure neutral greys, a deep ultramarine accent (`#1432c8`), and secondary text and status colours that clear 4.5:1 as text on the page (in the dark theme primary and danger reach 4.3:1 and 4.4:1, and carry white text on a fill). Structure: the three border tokens are now three roles (`--sf-color-border-strong` outlines a region, `--sf-color-border` is the edge of a control, `--sf-color-border-subtle` separates repeated things); the first two are ink in the light theme and reach at least 3:1 in both. A theme that overrode `--sf-color-border` alone must now set all three. Fields are ruled boxes on the page colour (`--sf-color-input-bg` equals `--sf-color-bg`), and focus doubles the edge in primary. Light-theme elevation is a hard cast at every level: a zero-blur offset of 1, 2, 3, 4 and 6px in the frame's ink, with no blurred shadow; `Kbd` takes the same cast. `FieldLayout.Filler` loses its `dither` prop (a dither strip beside a field carried no meaning). `Box` loses its `texture` prop: the noise overlay was too faint to see, so remove the prop where it is passed. The decorative dot that led `Widget` and `ChatBlock` titles is gone. The `Chat` composer has no focus ring: it starts with a prompt sign (`>`) that marks the line as editable and takes the accent while the field has focus. Its send key is a one-unit square ghost key by default (`sendVariant` now defaults to `"ghost"`; the round machined key is gone, `"secondary"` and `"primary"` give a framed or a filled key). `Knob` stands toward the light by half of its wall plus cast, so the knob with its cast is centred on the scale. `Button`, `ToggleGroup`, `WindowArray` title bars and the `DataTable` / `Explorer` headers default to a flat face (`surface` / `headerSurface` opt back into a ramp), and table headers sit over an ink rule. Tinted fills behind coloured text are gone: `Chip` tones, `Calendar` events, `FormError` and the `Login` error draw their rim and label in the status colour on the page colour. `fonts.css` now also loads IBM Plex Sans (new optional dependency `@fontsource/ibm-plex-sans`), which `--sf-font-sans` prefers. `ButtonGroup` and `ToggleGroup` keep their own width in a stretching parent.

### Minor

- Chat, Minimap: the chat rail's blocks keep a minimum size and accumulate from the top instead of being stretched down it. A rail is an overview, so it mapped the conversation onto its full height whatever there was to show: three turns came out as slabs filling the rail, which says nothing about where you are. `Minimap` takes `stretch={false}` for this, where `minMarkerSize` sets the scale rather than a floor (the smallest span is exactly that tall and the rest are proportional to it); the picture then takes only the room it needs, and once the content outgrows the rail it scrolls as min-block mode already did. The chat rail turns it on with a half-unit floor, so a short conversation reads as a few bricks at the top and the rail fills as the conversation does.
- `Chip` gains `variant="solid"`: the chip filled with its tone (ink when neutral) and the label, the `dot` and the remove key in the colour that reads on that fill (the page colour; the tone's `-fg` token on primary and danger). For the one chip that must stand out: a count, the active filter, a failed state.
- `Kbd` gains `variant="outline"` (a flat ruled box per key that fits in a line of text) and reads a space in `combo` as a sequence (`"g u"`: G, then U, as two keys). `Field`'s `hotkey` now shows outline keys in the label row, at its end (after the label in the horizontal orientation); the raised keycaps no longer hang over the control's corner.
- `Graph`: card nodes are laid out by their boxes under every layout, so cards never overlap. With `nodeStyle="card"`, `layout="tree"` is the tidy tree without stacking (elbow connectors), and grid, radial, concentric and force are scaled until the boxes clear each other; cards are sized in layout units in all of them, as in the org chart. A hovered or selected node is drawn as the node inside a ring, with its label in a square tag beside it (it was a pill that swallowed the node). Stories: the Ladle Vite config leaves `maplibre-gl` out of the dependency pre-bundle, so the `Map` worker loads again in dev.
- `Minimap` and the `VerticalForm` rail, reviewed. A rail that scrolls (`minMarkerSize`) now moves in step with the content, like an editor minimap: the band travels the visible rail from top to bottom as the content goes from start to end, and a drag moves it 1:1 over that whole range (the rail used to follow only when the band reached an edge, and a drag had to rest against the edge to reach the rest). The rail, its markers and its band are measured before the first paint, so the content no longer paints at full width and then reflows as the rail appears. A heading label ends in an ellipsis inside the rail (it was cut by the rail's edge), and `--sf-minimap-width` is 4 units (3 units held less text once the unit shrank to 20px). `VerticalForm`'s `minBlock` defaults to `0.75`, the height of a rail label, so a dense form keeps every field's name (every second one was dropped) and the active name stays inside the viewport band. Scrolling costs less: one rail map per geometry instead of one per frame, no forced layout, and no re-render per percent scrolled. A drag ends when its pointer capture is lost (`usePointerDrag`).
- VerticalForm: `stretch` is forwarded to the rail, so a form can take the packed look (blocks keeping `minBlock`'s size and accumulating from the top) instead of the picture filling the rail's height. It stays on by default here, against `Minimap`'s own default: a form's rail is an index of field names, and a smaller picture collides their pills, so the rail thins them out (a 24-field form shows 24 names stretched and 12 packed). `Minimap`'s `stretch` documents which rails the packed look suits: those whose markers tile content that grows, like a conversation, rather than ones annotating a fixed document or indexing names.

### Patch

- Charts: the pinned selection popover has room for its controls. Its close key sits a quarter unit inside the frame's corner (it hung over the frame), and the hover tooltip of the pinned mark stays hidden while the popover is open (it sat on the popover and covered the content). `data-density` on the root element no longer changes the root font size, so `data-density="compact"` on `<html>` keeps the 20px unit.
- Chat: the minimap rail's width is themeable. It was always passed as a prop, which lands as an inline custom property and left no way to set it in CSS; unset, the rail now reads `--sf-chat-minimap-width` (5u by default), so a theme can retune every rail in an app, and `minimap={{ width }}` still overrides it for one chat. The default is a fallback at the point of use, not a declaration on the chat root, which would have shadowed the value an ancestor sets.
- `DataTable`: the header rule ends with the last column, so no line runs over the space beside the columns (the `columnFill` dither, or the slack after a resize, which also loses its header band). The last column's trailing edge, and the last row's bottom edge over a `fillHeight` band, are in the frame's tone. An editing cell has one frame: the editors drop their own focus ring and take the cell's height (they were a control's unit and a half in a row of a unit and a quarter). `DatePicker`: the rule above the "what Enter commits" line shows only with an echo under it, and the popup keeps one height.
- Minimap: a cut heading label stops at the blocks' own right edge instead of against the rail's border. The label was capped at the full rail width from a start inset of a quarter unit, so a long heading ran that same quarter unit past the edge and was clipped flush on the border, ellipsis and all, invading the gutter the dither blocks leave. Both ends are written in the stylesheet now, from one indent variable, so the cap moves in with a deeper level as the text does.

## v2.42.0 — 2026-10-05

### Minor

- Chat: opt-in `minimap` replaces the transcript's scrollbar with a `Minimap` rail. Every question asked becomes a clickable label down the side over a span of its own height in the accent, the colour its message is spoken in down in the transcript, every reply a neutral dithered block the height of it, so the rail carries the two voices the way the conversation does. Each band takes half the space to the next one, so the 2u the transcript leaves between turns does not become a third of the rail in dead air; the viewport band shows the part on screen, and clicking a label jumps that question to the top. The rail owns the scroll element, so the transcript's `role="log"`, its label and the whole follow-the-bottom behaviour move onto it and keep working. `{ side, width }` tunes the rail (5u wide by default, wider than the `--sf-minimap-width` token, because these labels are sentences rather than field names). `ChatDrawer` forwards it, which is where a long conversation is usually read. The rail is loaded on demand, so a chat that never asks for one carries none of it. Minimap grew `scrollProps` for this: attributes merged onto the scroll element, since the component owns that element but the semantics of the scrolling region belong to its host.
- DatePicker: a `path` picks the date by stepping down a trail instead of from the calendar. `path={["year", "month", "day"]}` asks for the year, then its months, then that month's days, one step at a time; the steps are `year` / `quarter` / `month` / `week` / `day` and each narrows the one before it (a week follows a year, since an ISO week straddles month ends; a day follows a month or a week), so `["year", "quarter", "month"]`, `["year", "week", "day"]` and `["month", "day"]` all read. The header carries the trail, each value a button back to its own step, and the paddles step the context the step sits in. The last step is the precision: the value commits there and nowhere earlier, so `["year", "quarter"]` hands back a quarter start and the field reads `2026-Q3`. `isDateDisabled` now takes the level alongside the period, so a whole year, quarter, month, week or day can be greyed out; on the calendar it is still asked at day precision only.

## v2.41.0 — 2026-10-02

### Minor

- Chat: the view holds the bottom when the composer grows into it, lets go the moment you scroll away (however small the move) instead of only past 32px, and offers a jump-to-latest key that takes the accent once a reply arrived below the fold. The transcript is a focusable `role="log"` and a streaming message is marked `aria-busy`.
- `ChatBlock` takes a `variant`: `"framed"` (the default, today's TUI panel) or `"plain"`, which drops the frame, the surface, the padding, the letterforms and the title bar with its `●` marker, leaving a block box and the part's own markup. For a custom `renderPart` block that should look like itself. A `title` passed alongside `variant="plain"` renders as one dim line with no marker and no rule; omit it and there is no label at all.
- DataTable: a totals row. A column's `total` (`"sum"` / `"avg"` / `"min"` / `"max"` / `"count"` / `"countUnique"`, or a function of the rows behind it) adds one summary line pinned to the bottom edge of the grid, scrolling sideways with the columns and holding its edge as the rows pass. It is the header's band mirrored to the foot of the table: the same panel tone, the same keys with their face and edge bands, the same seams, so the grid is framed top and bottom and the summary never reads as one more row. The keys are inert, a readout rather than a control. It covers every filtered row rather than the page on screen, and a tree table's roots rather than every node, so the figure never double-counts a subtotal or moves as you scroll. Named aggregates print in Swiss typography at the column's declared precision. `totals` tunes the row (`label`, `labelColumn`, `position: "top"`) or drops it with `false`; the row takes no cell coordinates, so selection, copy and the keyboard never reach it.
- DataTable: `columnFit="content"` sizes every column to the narrowest width that still shows its content, at mount and again when the data changes, through the same measurement as the double-click on a header edge (so no column lands under its floor or breaks a group title). `headerMenu` adds a right-click Fit this column / Fit all columns on the headers. The menu is lazy-loaded, so a table that does not opt in carries none of it.
- DataTable, Explorer: a column's `align` moves the cell's text again (the body span takes the free space, so moving the flex items alone did nothing), and a DataTable column that declares no `align` takes it from its data type: a `number` edit column ends, cells and heading, a `boolean` centres, everything else starts. `TableInput` already read a number column that way; the three now agree.

### Patch

- DataTable, Explorer: a filterable column's floor is its title again, not the width it happened to have. The funnel is pushed to the trailing edge with an `auto` margin, and `getComputedStyle` reports what that margin absorbed rather than `auto`, so the header measurement counted the column's whole leftover as a need: a filterable table could not be narrowed, and one that fitted its container still grew a horizontal scrollbar. The header is measured at its natural width now, where an auto margin is zero and every real margin still counts.
- Picker, Selector: hovering a row no longer scrolls the dropdown or takes the highlight from the keyboard. A pointer highlight scrolled the hovered row into view, which slid another row under the cursor and scrolled again, so a stray mouse movement jumped the list. Hover now reads through CSS `:hover` while `data-highlighted` stays where the keyboard left it.

## v2.40.1 — 2026-09-30

### Patch

- DatePicker: the field ends in a chevron that opens the calendar and turns over while it is open, the same affordance Picker and Selector carry, through the chevronDown icon slot. Its clear key draws the cross from the close slot instead of a typed character.

## v2.40.0 — 2026-09-30

### Minor

- Picker and Selector: the field ends in a chevron that opens the list and turns over while it is open, in every layout. It goes through the chevronDown icon slot, so an IconProvider swaps it with the rest of a consumer's set, and Base UI keeps it out of the tab order (the input owns the semantics). Picker's clear key now draws its cross from the close slot instead of a typed character. New internal Combobox.Trigger part.

## v2.39.1 — 2026-09-30

### Patch

- Chat: a finished step in the thinking fan-out is no longer green. The mark says it is done; only a failure takes the danger tone. Every tick is now an icon-set glyph through the check / fail / pending slots (new: fail, pending, and a Circle icon), so an IconProvider can swap them, in the fan-out, in Picker and Selector's selected item, and on Outliner's copied-reference button.

## v2.39.0 — 2026-09-29

### Minor

- Chat: messageStyle picks how each voice shows up (plain, a raised box, the label-maker tape, or a raised squircle with a lightly scooped face), one value for both roles or one per role; ChatDrawer passes it through. The squircle is a real superellipse in every browser (corner-shape where it exists, a mask-built backing element where it does not), and the tape now carries the stamped monospace letters, which no longer belong to the user's role. The composer reserves the send key's corner at a specificity TextEdit's own padding cannot undo, so a long line wraps before the key instead of running under it. New in the material layer: --sf-edge-lit-color / --sf-edge-shade-color, the --sf-elevation-N-drop cast ladder in filter syntax, and a bowl face in lib/surface (the dish hollowed on both axes).

## v2.38.0 — 2026-09-24

### Minor

- DataTable: a full-column selection resizes together (every selected column takes the dragged width, each no lower than its floor; double-click or Enter fits each), Shift+drag moves the edge between two columns with the row's total held, a group title never wraps either (a leaf stops where the group's title would need more than its leaves hold), and apiRef.autoFitColumns(ids?) fits columns to their content. Auto-fit now reads the content's run, so it shrinks a wide column as well as growing a narrow one
- DataTable and Explorer: a column is never narrower than its title. The header floor is measured off the rendered header (padding, chevron, funnel, a reserved sort arrow, the title on one line) and raises the declared minimum on every path: the grid template (a container squeeze scrolls instead of wrapping a title), the pointer drag, the keyboard step, double-click auto-fit, frozen tracks and the handle's aria-valuemin. A sortable column keeps room for its arrow at rest, so sorting never moves a column edge
- DataTable: headerLines (on the table, a column or a group) lets a title take N lines. The key grows to hold them, the title breaks evenly, and the column's floor becomes the narrowest width at which the title still fits in N lines, found with the browser's own line breaking; a collapsed group keeps its count on the placeholder
- DataTable: resize gestures at spreadsheet parity. A drag shows a width readout under the handle (unit multiples and px, min at the floor); the pointer keeps the resize cursor over the body while a drag is captured, and at the floor the handle and a clamped drag show the one-way e-resize arrow. On a focused handle: Page Up / Down jump 96px, Home goes to the floor, End and Enter / Space auto-fit, Escape restores the width the handle had at focus; the handle announces aria-valuemax and aria-valuetext
- DataTable: three cell overflow modes, cellOverflow on the table and overflow per column. clamp (one line, an ellipsis, the default), wrap (the value takes the lines the row height holds, then clamps; rows stay uniform), and hash (Excel's #### while a value does not fit, in the mono face and whole glyphs; the value stays in the DOM, the accessibility tree and the cell's title, and returns once the column is wide enough)
- Explorer: the resize gestures match DataTable's. A live drag shows the width readout under the handle (min at the floor, where the cursor turns one-way and the wrapper keeps the resize cursor); a focused handle takes Page Up / Down, Home (the floor), End / Enter / Space (auto-fit) and Escape (restore), and announces aria-valuemax and aria-valuetext; auto-fit reads the content's run, so it shrinks a wide column too. DataTable: hovering a clipped clamp or wrap cell reveals the whole value in the cell's title

## v2.37.1 — 2026-09-24

### Patch

- DataTable: a header whose column has no parent above it (an ungrouped column, a collapsed group beside an expanded one) is now one cell spanning those header rows, so its title, chevron and resize handle belong to one full-height key. The header is one grid with each header group a row of it, replacing the placeholder-plus-leaf pair and the content shift that stood in for a real span

## v2.37.0 — 2026-09-24

### Minor

- DataTable: a column 'color' tints its heading key on a leaf or a group. The hue is mixed in OKLCH so it stays true and in gamut, and the key keeps its material: the concave face, edge bands, hover lift and pressed state all move with the tint
- DataTable: cellBackground paints a body cell's whole background from its own value, so the colour follows the row through sorting and filtering (conditional formatting, as distinct from the positional highlights)

### Patch

- DataTable: a column's minWidth is now honoured by every resize path (pointer drag, keyboard, double-click auto-fit) and announced on the handle, not just by the auto-shrink track
- DataTable: a merged header key (an ungrouped column, or a collapsed group, beside an expanded group) centres its title across the full-height key instead of leaving it in the bottom row under a blank cell

## v2.36.0 — 2026-09-24

### Minor

- Add PieChart (pie and donut) for a few parts of one whole: sorted slices, printed shares, a grouped long tail, a percent tick ring, and a centre readout in the donut's hole
- BarChart: stack the series into one bar per category with 'stacked' ('percent' for the 100% mix); negatives hang below the baseline and uncoloured segments step the neutral ramp or 'dither'
- Charts take one shared way to format numbers and labels: valueFormat, tickFormat, categoryFormat (a label naming a position) and seriesFormat (a label naming a dataset from the series prop), accepted by every chart

### Patch

- The part-to-whole ink ramp keeps its sparsest step readable (0.24 of the ink, not 0.14), so the last series no longer sinks into a dark-mode page; affects Marimekko as well as the new PieChart and stacked BarChart
- Write five in-source NUL separators as escapes, so text tools stop treating DotPlot, BoxPlot, Slopegraph, AgentComposer and the Notebook graph as binary files

## v2.35.1 — 2026-09-10

### Patch

- Dev tooling: vitest's nested vite is pinned to 7 (`overrides`), so the lockfile carries no rolldown; a registry proxy without it (a corporate Nexus) installs the repository again. Dev-only, nothing in the published package changes.

## v2.35.0 — 2026-09-10

### Minor

- Security: `maplibre-gl` moves to 6.9 (GHSA-jrc7-96c5-q579, an XSS sanitizer bypass in `DOM.sanitize()`, critical); the `Map` component is ported to its named exports and consumers keep the same `maplibre-gl/dist/maplibre-gl.css` import. CI: a dependency audit workflow runs on every push to `main`, weekly and on demand (production dependencies fail at high or above, the whole tree at critical), and the publish job refuses to ship with a high or critical advisory in a production dependency. `npm run audit` / `just audit` run the same gate locally. Dev tooling: vitest 4.1.11 and the transitive advisories in postcss, nanoid, fast-uri, browserslist and brace-expansion cleared.
- Button: a solid build. `build="solid"` is the machined front-panel key built like Knob: a cap over a visible side wall set away from the light by the key's height, the cast on the wall, an engraved label, and a press that travels the full height onto the wall (`aria-pressed="true"` latches it). Opt-in `round` makes a power-button circle (its wall a bevel ring, the label centred on its own ink), `finish` picks brushed or plain. A latched sheet key (`aria-pressed="true"`) sits sunk in place, the groove and no travel; a latched ghost key also takes its hover face.
- Chat: a user message is a strip of label-maker tape instead of a box: bold monospace letters embossed on a run of the primary colour, in the page colour, the run following the lines with the material layer's edge bands, right-aligned as before. The send control is a small round solid key inside the field's end, pinned to the bottom so it stays put as the field grows. The composer is flush with the chat's frame: no padded band around the field, its top border is the rule under the messages, and the focus ring paints inside the field.
- ChatDrawer: a `menu` slot in the header, between the title and the actions, for a bar that takes the room in between. MenuBar: `transparent` drops the fill, the edge rule and the inline padding for a bar set into another surface; `Search` keeps half a unit after the last item and `fill` stretches it across the bar's remaining room; the active title (hovered or open) and the highlighted dropdown row invert to primary with background-coloured text. The maximized drawer seeds the stacking band, so a dropdown, picker or popover opened inside it paints above the panel instead of under it. `chatAlign` parks the centered column flush left or right: its one free edge resizes alone and the single remaining margin takes all the leftover width (the Megachat story adds the header actions for it and packs the wide margin as a masonry). New `PanelLeft` / `PanelCenter` / `PanelRight` icons. `marginGap` sets the gutter between margin content and the column.
- Minimap and VerticalForm: the per-block cap (maxMarkerSize / maxBlock) is now a piecewise mapping. An outsized block is compressed to the cap in place and what follows moves up; no other block is shrunk (the 2.27 whole-rail scale) and no hole is left behind (2.29 to 2.34), and the viewport band, presses, drags and header labels use the same map. ChatDrawer: expanded / defaultExpanded / onExpandedChange control the fullscreen state from outside. WindowArray: WindowArrayHandle (the apiRef type) is exported.
- Vertical rhythm on the unit grid: Chat spaces messages by two units and the parts and paragraphs of a reply by one, the user tape's lines are a unit, and every block (a widget, a chat block, a code block) is a whole number of units tall with its 1px borders taken out of its bar or padding. Widget: the title bar is a unit and a half, the body padding sums to whole units, the loading bar lies on the bar's edge, and the standard bodies are whole units (a table rounds up to the grid with a dithered remainder). Stat: the figure's line-height sits on the grid per size, the label row renders only when there is a label or icon, and a card's borders come out of its padding, so every size is a whole number of units. Markdown: fenced code is a block of its own (no strut stretch), and two prose tokens, `--sf-prose-list-item-spacing` and `--sf-prose-code-wrap` (`pre` / `pre-wrap`), let a host (Chat does) keep lists and code on the grid.
- SplitPane: controlled `size`, percentage sizes (`"30%"`) that keep their share of the container, a px panel clamped to a container that shrinks below it, `minMainSize`, and `onSizeChange(px, fraction)`. Minimap: `useMinimapMarkers(rootRef, sources)` measures markers from the DOM by selector (headings as labels, elements as blocks) and re-measures on resize and mutation; `measureMinimapMarkers` is the one-shot behind it.
- Widget: the shell of a chat widget, a framed card whose title bar carries the widget's input parameters. One or two params edit inline in the bar (select, date at a precision, number, text, boolean); three or more fold behind a settings key that opens a dialog with a table of them, applied at once (`onParamsChange(values, changed)`). `actions`, `loading`, `error`, `size="sm"` for a shelf. Standard widgets fill the body: `KpiWidget` (a Stat), `ChartWidget` (a BarChart), `TableWidget` (a DataTable), `ProgressWidget`. The Megachat story replies with them and keeps their parameters on the shelves. New `sliders` icon slot.

## v2.34.0 — 2026-09-08

### Minor

- Ten chart types on the shared chart scaffolding (issue #95): Histogram (bins, density, cumulative), BoxPlot (Tufte's quartile plot, box, violin), DotPlot (Cleveland dots, dumbbell ranges, lollipops), Slopegraph (with the bump chart as its rank mode), BulletChart (Few's bullet graph), HorizonChart, Treemap (squarified, the market map), SankeyChart (a hand-rolled layered layout), Marimekko, and Multiples (small multiples with shared scales and linked zoom). Every one takes the frame, fullscreen, controls, zoom on its continuous axis, annotations and click-to-freeze selection where they apply.
- Knob: a rotary control, the round sibling of Slider. A machined cylinder in the material layer's one light (a domed cap, a knurled side wall, a recessed sector well holding the accent arc), with the Slider value API plus sweep, a centre fill origin for bipolar controls, rotate or vertical drag, opt-in wheel, marks and a mono readout. Wraps Base UI Slider for keyboard, aria, Field labelling and form submission.

### Patch

- DataTable headers in a flat (single-row) table show their face again: the lit rim and wall shadow were dropped by a merge rule meant for leaves under a group placeholder. Explorer's header is aligned to DataTable's: the same 1.5u height, per-cell inset hairlines with a one-pixel header/body divider, and the same sort-arrow spacing.

## v2.33.0 — 2026-09-07

### Minor

- DataTable and Explorer column resizing follow the spreadsheet model: dragging a column's trailing edge changes that column alone, its neighbours keep their widths, and the row's total width follows (it scrolls sideways when wider than the viewport and leaves slack to the right when narrower). The first resize freezes every column at its measured width (the last column's `1fr` filler ends and `onColumnWidthsChange` reports every column), so a persisted set of widths restores the exact layout. Every resizable column has a trailing handle, the last one included; the leading-edge handle for a stranded last column is gone. The cascading `resizeBoundary` helper is removed.

## v2.32.0 — 2026-09-07

### Minor

- DataTable: type-to-edit (a printable key opens the editor seeded with the keystroke), Delete/Backspace clearing the selected block through `onCellChange`, and an `apiRef` handle (`setActive`, `startEdit`, `getSelection`) so a host such as a formula bar can move the cursor or open an editor from outside the grid.

## v2.31.0 — 2026-09-04

### Minor

- DataTable and Explorer column headers get a slightly scooped face: a concave ramp at 0.6 of the system amplitude (`--sf-curve-scale` on the header row) plus the scoop's wall shadow along the lit edges inside the rim (the groove's wall layer, now its own token `--sf-groove-wall` beside `--sf-groove-bounce`), with a `headerSurface` prop to pick `dome`, `dish` or `flat` instead. A merged placeholder-plus-leaf header shows one unbroken ramp. Header states (hover, sorted, group, frozen, selected, column-fill) move the key's base colour, so the face follows them. The whole material layer is trimmed by about a fifth again (edge bands 0.24/0.14, groove wall 0.1 and bounce 0.55, curve 0.045, engrave 0.45; the dark theme in step), for a quieter read. Keys in a joined row (ButtonGroup, ToggleGroup) drop their side bands and run their face ramp vertically (`--sf-edge-row`), so the seams no longer step from dark to light. The group itself carries the one elevation cast and the keys inside none, so a white key and a coloured key in one row sit at the same height; the light theme's shade band is capped at the subtle border's darkness for the same reason. A pressed or latched key inside a row sinks in place (the groove on its face, no travel) instead of changing its box or cast, so the row's outline holds while it is down.

## v2.30.0 — 2026-09-03

### Minor

- Material layer: one light for every control. `tokens.css` gains `--sf-light-x` / `-y` and the recipes derived from it (`--sf-edge`, `--sf-edge-soft`, `--sf-groove`, `--sf-cap-rest` / `--sf-cap-pressed` and their `-round` twins, `--sf-curve`, `--sf-engrave`), each with its own dark-theme value. Button, Checkbox, Radio, Switch, Slider, Kbd and LaunchButton wear the edge bands and cap depths; Input, DigitInput, DigitInputMicro, Combobox (Picker / Selector), DatePicker and the Chat composer sit flush in a groove, with a cast only when `elevation` is passed. Pressed is travel (one step lower and 1px down), never an inverted dent. New `lib/surface` (`surfaceClass.dish` / `.dome` / `.flat` over `--sf-cap`) gives keys a face; Button, Kbd, Switch, Slider and LaunchButton take it as a `surface` prop (Button, Kbd and LaunchButton default to dish, Switch to dome, Slider to flat). Kbd and LaunchButton drop their private highlight tunables and dark overrides. The browser floor rises to relative colour syntax (`oklch(from ...)`). Constants from Ambient CSS's Blender-fitted model (MIT), rescaled to the 24px unit. ToggleGroup items are raised keys with the pressed one held down (`surface` prop, dish by default); DataTable and Explorer column headers are raised keys, the sorted column pressed. A `concave` face scoops a slot's floor: DigitInput cells by default, opt-in on Input and DigitInputMicro. The light comes from the top left by default, and the elevation and recess casts follow the vector (they fall to the lower right; the dark theme's hard cast already did). A `curve` prop (a multiple of `--sf-curve`, backed by `--sf-curve-scale`) sets the amplitude of a face per component or subtree. WindowArray title bars are raised keys (`surface` / `curve` on the array), sitting down while a window is dragged. TextEdit and TextEditInline sit in the groove at rest like every other slot. Stat.Group draws its dividers as a hairline ring per card, so an incomplete last row keeps its bottom and right lines. Tabs are folder tabs: raised cards on the sheet's edge, the selected one at full height in the panel colour and merged with it, the Indicator an index strip along its top (`surface` / `curve` on `Tabs.List`). A chromeless (`pip`) pop-out window gains a maximize toggle: a corner button from PopOut (`maximizable`), or in WindowArray's popped title bar (`usePopOutWindow()`), since the browser draws no chrome for it. VerticalForm anchors each rail label on its field caption's centre line (the row stays the density block), and Minimap decimates labels by the pill height instead of a whole unit, so the rail names what the screen shows; rail markers carry `data-kind`.

## v2.29.0 — 2026-08-31

### Minor

- ChatDrawer: opt-in `centered` mode floats the chat (or the active view) as a centered column resized symmetrically from either edge, by pointer or arrow keys (`defaultChatWidth`, `minChatWidth`/`maxChatWidth`, `onChatWidthChange`); the side margins are app-ownable slots (`margins={{ left, right }}`, e.g. park zones for widgets dragged out of the chat) whose content auto-hides, mounted, below `marginMinWidth`; also fixed the SplitPane divider losing the seam hit test to the panel content layer, which made the panel-side half of the divider start a text selection instead of a resize
- Minimap: maxMarkerSize now caps each block individually (a gap follows the capped block) instead of rescaling the whole rail; VerticalForm rail blocks span each field's real row height, so a tall TableInput reads as a proportionally tall dither block and grows with its rows (previously capped at 8 label-heights, which rendered unequal tall fields identical and shrank them as the form grew)
- Selector and Picker: items take an optional group that files them under section headers in the dropdown, their items indented one unit (groups cluster in first-appearance order, ungrouped items list first; a group disappears with its last filtered-out item; keyboard navigation skips the headers); in Selector, clicking a header selects or deselects the whole group over its visible items

### Patch

- Column resizing: resizing a rowNumbers DataTable no longer scrambles widths (the corner cell shifted every measurement); the resize cascade clamps at each column's own minWidth; auto-fit no longer reverts earlier resizes in controlled mode; RTL drags and arrow keys follow the pointer; Explorer gains double-click auto-fit, handle ARIA values, a leading-edge handle next to a locked column, columnFill compatibility, and the shared keyboard steps (8px, Shift 24px)
- Drag and drop: SfDndProvider host handlers and overlay fire only for host-owned drags; widget dnd ids are namespaced per instance so equal consumer ids cannot collide under one provider; Explorer's column and tree regions no longer cross-talk, rows are not draggable while sorted, and releasing a drag outside the tree cancels instead of appending to root; a collapsed DataTable column group drags as one unit and keeps its position on expand; AgentComposer keeps its keyboard model under a provider and can drag out to other widgets; TableInput and Explorer drag activators set touch-action; drag settle animations respect prefers-reduced-motion; WindowArray shows the drop indicator next to popped-out windows
- Timeline: event markers redesigned from accent-filled diamonds to stroke marks, 2px full-foreground vertical strokes crossing the axis (the tick vocabulary at content weight), with a wider invisible hit target on clickable events; the accent is now reserved for the playhead, now line, range band, value tag and the active event, and while scrubbing with snap set to events the snapped event's mark takes the accent and grows so the snap target reads
- Typography: removed every all-caps text style (Stat label, Calendar weekday and mini-month titles, ContextEditor header and kind tags, Login title and divider, AgentComposer kind and part tags, Menu group labels, Selector and Picker group headers) and switched every gray label to full foreground (control captions like PasswordInput's show toggle and Calendar's +N more, column titles in TableInput, tags and type labels in Notebook/AgentComposer/ChatBlock/ThemeBuilder, descriptions in Popover/Dropzone/ContextEditor rows, empty-state messages, Markdown h6/del/blockquote, DatePicker and Calendar weekday names including weekends, Stat flat deltas, Outliner missing refs, the Combobox Clear button); scale metadata (row/week numbers, axis and hour labels, timestamps, counts, shortcut hints, captions), placeholders and glyphs stay muted per AESTHETICS.md; headings differentiate by size and weight only

## v2.28.1 — 2026-08-22

### Patch

- DataTable: no phantom horizontal scrollbar when the last column is locked or carries a resize handle

## v2.28.0 — 2026-08-22

### Minor

- Graph: org-chart layout (tidy hierarchy) with card nodes and leaf/depth/auto stacking
- LaunchButton: guarded two-step control (button + switch modes)

## v2.27.0 — 2026-08-19

### Minor

- Scatterplot: per-series line style. ScatterSeries gains lineStyle ("solid" | "dashed" | "dotted", default solid; dashes are screen px so they stay constant through zoom) and lineWidth (px, default 1.5).
- Stat: format numbers in Swiss typography. A numeric value prop is rendered with an apostrophe thousands separator (1'284'500) via a new exported formatNumber helper (also at /lib/format; decimals/valueUnit shape it). The delta magnitude groups the same way. Adds xs and xl sizes (xs/sm/md/lg/xl) for dense grids and hero metrics.

## v2.26.0 — 2026-08-19

### Minor

- Add Stat: a statistic/KPI card with a labelled tabular-mono value, an optional delta (arrow + good/bad colour via goodDirection, so a churn drop reads green), a line/bar sparkline, a leading icon, and a caption. tone colours a status value; elevation makes a standalone card. Stat.Group lays cards out in a responsive, hairline-divided panel that reflows as it narrows.

## v2.25.0 — 2026-08-19

### Minor

- Add Calendar: a scheduling calendar with Month, Week, and Year views. Events carry optional times (allDay for whole-day items); the week view splits overlapping timed events into side-by-side columns and pins all-day/multi-day events in a strip above a scrollable 24-hour grid, and multi-day events span as bars with continuation markers. tone/color per event, showWeekNumbers, onEventClick/onDateClick, and an optional now override to fix the today marker (deterministic snapshots); distinct from DatePicker.
- Charts: click-to-freeze selection with a pinned popover. selectable makes a click on a mark pin it and open a popover anchored to it that stays open (unlike the hover tooltip) and tracks the mark through zoom/pan; the mark keeps an accent emphasis. Uniform across the 2D charts (Scatterplot, BarChart, CandlestickChart, BridgeChart, Heatmap) via the shared ChartSelectionProps mixin. Controlled/uncontrolled via selection/defaultSelection/onSelectionChange; renderSelection supplies the popover body (defaults to the tooltip). BridgeChart also gains onPointActivate. Dismiss by clicking the mark again, clicking away, scrolling, Escape, or the popover close button.

### Patch

- AgentComposer: drop the reuse-count badge (⧉ ×n) from node rows; the row end now shows only the kind tag (AGT/FNC/MCP). Hovering an instance still cross-highlights its other sites.

## v2.24.0 — 2026-08-18

### Minor

- Graph: built-in persistent selected-node highlight (accent fill + ring), the node analogue of the selected-edge double stroke. New controlled 'selected' prop and 'selectedNodeVisual' override; a node click selects (uncontrolled), a stage click clears, both still reported via onSelectionChange. Closes #91.

### Patch

- Icons: the DataTable/Explorer filter funnel, the tree expand/collapse chevron, and the Accordion chevron now render through the Glyph slot system (new 'filter' slot), so a consumer IconProvider (Feather/Lucide/…) redirects them. Tree/accordion toggles now use the library's line chevron by default.
- SfDndProvider: a row dragged out of one widget onto another now routes to the target region's onExternalDrop (a drop over a different registered region is external, not swallowed as an internal reorder of the source). Same-region drags and drops over nothing still reorder internally. Enables widget-to-widget drag under a shared provider. Closes #92.

## v2.23.0 — 2026-08-16

### Minor

- Add SfDndProvider (@tarassov-ch/swiss-function/lib/dnd): a shared drag-and-drop context so DataTable, Explorer, WindowArray, TableInput, ContextEditor and AgentComposer join one dnd-kit runtime instead of each owning its own (no nested DndContext). Auto-detected, existing call sites unchanged. The host can drag its own elements onto a widget's rows/nodes via the new per-widget onExternalDrop.

## v2.22.0 — 2026-08-16

### Minor

- AudioPlayer: a self-contained audio player with play/pause/stop transport, a quantized waveform that doubles as the seek slider (with live analyser bars for streams), a mono time readout, and a cycling playback-rate button. Two layouts: an inline strip (default) and a panel deck with the wave display stacked over a control bar. Adds Play/Pause/Stop icons and play/pause/stop icon slots.
- DataTable: Excel-style full row/column selection. rowNumbers adds a frozen numbered gutter (click a number selects the row, drag sweeps a span, the corner selects everything), every leaf header gains a slim top-edge select zone (click selects the column; the label still sorts), and Shift+Space / Ctrl+Space select the active row/column. selectionMode="row"/"column" makes a plain cell click select its whole row or column instead of one cell. Full rows and columns report as ordinary ranges through onSelectionChange.

## v2.21.1 — 2026-08-14

### Patch

- Graph: always settle the force layout in the FA2 worker when one can spawn, instead of only above a 2000-node threshold. Below that threshold the layout previously ran synchronously on the main thread, freezing the tab for the full iteration budget and popping in the already-settled result with no visible motion (worse UX than the async, animated large-graph path). The sync block is now only the no-Worker fallback.

## v2.21.0 — 2026-08-13

### Minor

- Graph: hovering a node highlights its incident edges (both directions) and neighbours while fading the rest, so a node's connections read at a glance. New highlightConnectionsOnHover prop (default on) and onNodeHover callback.
- Graph: new layoutOptions prop to tune the active layout without leaving it, force layout accepts `iterations` plus the full ForceAtlas2 settings (gravity, scalingRatio, strongGravityMode, linLogMode, outboundAttractionDistribution, adjustSizes, edgeWeightInfluence, slowDown, barnesHutOptimize, barnesHutTheta), radial/concentric scale, tree rootId/direction/levelGap, and grid columns. Each field defaults to today's size-derived value; changing it re-runs the layout.
- Pluggable icons: redirect the library's built-in glyphs (and your own) to Feather/Lucide/Tabler via IconProvider + iconAdapter, or keep the bespoke set (the default, still zero-dependency). Adds Glyph, useIcon, SF_ICON_SLOTS/IconSlot and eight new bundled glyphs (Expand, Collapse, Split, PopIn, ZoomIn, ZoomOut, Fit, Connect). Bundled icons are now individually tree-shakeable.

## v2.20.0 — 2026-08-11

### Minor

- AgentComposer: reorder sub-agents and tools by dragging a node's header (lazy dnd-kit), constrained to a node's own siblings; sibling order is significant (the order the parent's model sees the tool specs). Keyboard reorder (Alt+arrows) unchanged.

## v2.19.0 — 2026-08-10

### Minor

- Add AgentComposer (prototype): compose LLM agents as an instance tree of agents and tools (AGT/FNC/MCP), each with model, hyperparameters, and context; collapse-as-box disclosure, containment traces, and a drag drop target.
- Add ContextEditor: assemble an LLM's context window as a budget gauge beside an editable, reorderable list of labelled context blocks (system prompt, docs, tool output, memory, history). Controlled value/onChange; drag-reorder (keyboard-operable, lazy dnd-kit), exclude/remove, pinned blocks resist; you supply token counts. The gauge stacks blocks by token share, marks an effective-context cutoff (the 'lost in the middle' degrade) and a cap danger zone, and flags each block strong/buried/wasted (attention = position x salience).

## v2.18.4 — 2026-08-10

### Patch

- DataTable: row scroll-snap no longer parks the first row half-hidden behind a header taller than the default 1.5u (a two-line header, a taller cell). The snap origin (scroll-padding-top) is measured from the real sticky-header height and published as --sf-header-block-size, instead of a fixed count of 1.5u header rows (#88).

## v2.18.3 — 2026-07-28

### Patch

- VerticalForm: restore the Minimap rail density read. Field markers are sized by the real row height again (fields read as contiguous filled blocks), reverting the c532d9e label-height regression that made forms look super-sparse. A single outsized field (a tall TableInput) is now capped at a few label-heights instead, so it still can't dominate the rail scaling (#87).

## v2.18.2 — 2026-07-28

### Patch

- ColorPicker: the chromaticity diagram ( / ColorPicker ) no longer spills past its frame. The plot domain now covers the full spectral locus (its green tip reaches y ≈ 0.83), so the horseshoe sits inside the axes box instead of overflowing the top edge.

## v2.18.1 — 2026-07-27

### Patch

- PopOut: the chromeless Picture-in-Picture pop-out ( / ) no longer opens then immediately closes under React StrictMode in dev. The open session is adopted across the StrictMode remount instead of issuing a second  that rejects (#86).
- PopOut: the popped-out window now mirrors the opener's full root theme state ( and other  attributes, the root class, and ), not just , so an app's custom colour scheme carries into the popup and updates live (#85).

## v2.18.0 — 2026-07-27

### Minor

- PopOut: opt-in chromeless Picture-in-Picture windows (no about:blank address bar) via  (Chromium; falls back to window.open); wired through WindowArray  and Dialog

### Patch

- VerticalForm: a field with a tall control (a TableInput, an expanded TextEdit) no longer distorts the Minimap rail. Its marker spans the field label height, not the whole control, so a tall table stops dominating the rail's block sizing (with maxBlock set it no longer compresses every other marker into the top).
- WindowArray: popping a window no longer jumps the strip's horizontal scroll. Pointer activation (clicking a window or its chrome) and the pop-out itself no longer trigger the reveal auto-scroll, which is now reserved for keyboard and paddle navigation.

## v2.17.0 — 2026-07-27

### Minor

- Dialog.PopOut moves the dialog's content into a separate browser window while the dialog stays open as a placeholder
- Floating layers (Picker/Selector/Combobox and MenuBar dropdowns, the DatePicker calendar, Menu/ContextMenu, Popover, and the Graph right-click menu) opened from inside a Dialog, Drawer, Popover, or expanded Fullscreen/Graph now paint above it automatically, via a cross-portal stacking context (issue #82). Consumers can drop app-side z-index lifts for library floaters. Root behaviour is unchanged.
- PopOut: pop any content out into a separate browser window (styles and theme kept in sync). WindowArray `popOutable` adds a per-window pop-out button that moves the whole window (title bar, custom actions and body) into a separate browser window and takes it out of the strip, so the remaining windows fill the freed space; closing the popup or the pressed pop-out button brings it back.

### Patch

- DigitInput and Login: fix the OTP mask (2FA) field breaking on @base-ui/react 1.6.0. Import the renamed `OTPField` export directly and require `@base-ui/react` ^1.6.0, so a fresh install no longer resolves a Base UI without the old `OTPFieldPreview` (#80).
- PopOut: floating overlays (menus, pickers, calendars) opened inside a popped-out window now render in that window, not the opener
- Selector and Picker: the searchable dropdown no longer grows a second, near-immobile scrollbar beside the option list. When the virtualized list is present the popup stands down as a scroll surface instead of both clamping to within a pixel of each other (#81).

## v2.16.0 — 2026-07-22

### Minor

- DatePicker: precision prop picks ISO weeks, months and years. The value normalizes to the period start (Monday, the 1st, Jan 1), the field shows YYYY-Www / YYYY-MM / YYYY, and typed entry accepts forms like w29, jul, 2028; min/max keep a period pickable while it overlaps the range.
- WindowArray: opt-in split view. With splittable, each window's chrome gains a split button (two-panes icon) that opens a picker dialog; the chosen pair fills the container as flush halves along the layout axis (splitIds/defaultSplitIds/onSplitChange). Escape, the pressed button, or removing a member exits.

### Patch

- WindowArray: wheel scrolling is now native. A plain wheel scrolls the window body under the pointer and Shift+wheel scrolls the strip sideways, replacing the custom directional handler that mapped a plain wheel to the strip and Shift+wheel to the body.

## v2.15.2 — 2026-07-21

### Patch

- ColorPicker: a chromaticity-diagram pick now sets the colour shown at the pointer (brightness stays on the L slider), so the dot follows the pointer and sticks to the triangle edge in the drag direction — instead of the previous reduce-chroma clamp that pulled the dot toward the white point (opposite the drag), which also made the diagram nearly unusable from a near-white colour.

## v2.15.1 — 2026-07-21

### Patch

- ColorPicker: chromaticity-diagram picks now clamp into the sRGB gamut — the dot stays inside the triangle instead of letting you select an out-of-gamut colour (the channel sliders remain the way to push into wide gamut deliberately).

## v2.15.0 — 2026-07-21

### Minor

- ColorPicker: a slightly wider default panel (the sliders, numeric fields and diagram were cramped); a new `bare` prop that drops the panel's own border/background/padding so it embeds cleanly in a surface that already provides them (e.g. a `Popover.Popup`); and a fix so the space-selector menu stacks above a containing `Popover`.
- ColorPicker: add a CIE 1931 chromaticity diagram (opt-in `diagram` prop) — the spectral-locus horseshoe filled with the chromaticity colours (Photoshop-style), the sRGB gamut drawn as a triangle, the white point, and a dot at the current colour (outside the triangle = out of sRGB). Click or drag it to pick a colour, keeping the current brightness. New `ChromaticityDiagram` component (`fill` / `onPick` props) and colour-engine helpers in `lib/color` (`xyOf`, `srgbToXy`, `xyToDisplaySrgb`, `srgbToXyz`/`xyzToSrgb`, `inSpectralLocus`, `SPECTRAL_LOCUS`).
- ColorPicker: channel sliders now mark the out-of-sRGB-gamut part of a track — the ramp goes transparent past the reachable range, revealing a hatched 'out of range' backdrop (most visible on Chroma/Lightness in OKLCH/LCH/Lab). The color engine's channelGradient gains an optional markOutOfGamut flag.

## v2.14.0 — 2026-07-21

### Minor

- ColorPicker: a channel-slider colour picker across OKLCH/OKLab/RGB/HSL/HSV/LCH/Lab plus a hex field, with live gradient tracks, alpha over a checkerboard, an optional screen eyedropper, preset swatches, and sRGB-gamut handling (out-of-gamut chip + Clamp). Adds a hand-rolled colour engine at lib/color, a ColorSwatch chip, and --sf-slider-track-bg / --sf-slider-track-shadow / fill=none to Slider.
- DigitInputMicro: add fixedDecimals — always show a fixed number of decimal places, padding with trailing zeros (0.5 -> 0.500), for stable-width, decimal-aligned numeric columns. ColorPicker's channel fields use it.
- Slider: an instrument-panel fader control (wraps Base UI Slider). A recessed slot with a sharp-cornered accent fill and a square, raised fader-cap thumb; single value or a two-thumb range, tones + a dither fill, sm/md/lg sizes, ticks/marks, a floating value bubble, and vertical orientation. Drops into Field.
- Tabs: Tabs.List overflow folds tabs that don't fit into a trailing ⋯ overflow menu (the priority-plus useOverflow pattern, container-width based) instead of overrunning the row; the selected tab is always kept visible, and menuLabel names the trigger.

## v2.13.0 — 2026-07-19

### Minor

- Add Login, a terminal-styled sign-in panel: a dithered title bar, monospace identifier and password fields (DOS block caret, mono show/hide toggle), a terminal error line, and slots for a footer and other auth methods (alternatives, below a dithered divider). Self-contained: it holds the field state and reports the credentials on submit; you drive loading and error. Complements Input type=password for a bare password field and DigitInput mode=mask for 2FA/OTP/PIN.
- Add PasswordInput, an Input for a password with a monospace show/hide toggle at its end (masks by default, takes every Input prop, drops into a Field). Login now uses it for the password field, and every button in the Login panel renders monospace for full terminal consistency.

## v2.12.1 — 2026-07-19

### Patch

- Maintenance release.

## v2.12.0 — 2026-07-19

### Minor

- Add Stack, a resize-aware fill/stretch layout primitive (Stack + Stack.Fill): a column/row where a Fill region stretches to absorb the remaining space and locks to the edge as the container resizes, encapsulating the flex + min-*-size:0 chain. Adds a fill prop to TextEdit (stretch to a flexible parent, drop the resize handle), and makes Dialog.Popup a flex column so a Stack fill body works directly. Closes #74.
- TableInput and form-layout improvements against the new layout rubrics. TableInput: numeric columns auto right-align in tabular mono figures; header labels ellipsize with a title; a date width floor; an empty slot for the no-rows case; fillHeight dithers the band below sparse rows; cellPadding and cellFontSize consume the DataTable density variables; opt-in virtualize windows large arrays under a sticky header. DigitInputMicro gains an align prop (right-aligned digits with the placeholder slots leading). VerticalForm gains reserveError (a pre-allocated error slot, so an appearing error does not reflow the rows) and a per-field width cap; VerticalForm and FieldLayout labels wrap within their column, and FieldLayout fields on a wrapped line share a top edge.

### Patch

- TableInput: robust resizing. Columns now shrink toward a per-column minWidth (new minWidth column prop + minColumnWidth prop) and the table scrolls horizontally once they can't all fit, instead of collapsing and overlapping when narrow. Cells stretch and their controls fill the column, so end/center-aligned values no longer leave dead space on the left and a control never overflows into the next column. Closes #79.

## v2.11.1 — 2026-07-16

### Patch

- TableInput: even the vertical rhythm — the last data row now sits 0.5u above the divider below it, matching the header's top padding (was a tighter 0.25u), so the data region reads symmetric top-to-bottom

## v2.11.0 — 2026-07-16

### Minor

- DigitInput: opt-in signed prop for negative values (push mode). Adds a leading +/- cell you can click or set by typing -/+, ArrowDown steps below zero, and the value and form string carry the sign. Mask mode is unaffected (signed is push-only).

## v2.10.0 — 2026-07-16

### Minor

- TableInput: a compact editable table as a form control for entering arrays of objects. Per-column cell editors via DataTable's edit config (text/number/boolean/select/date), add-row and per-row delete, opt-in drag-to-reorder (lazy dnd-kit), min/max rows and equalColumns. Controlled value/onChange; drops into a Field

### Patch

- RadioTable: the wide layout now reads as a real table. Every row shares one label column (a CSS subgrid), so all descriptions start on the same line regardless of label width; the description text is left-aligned (was right-aligned) and hyphenates long words (hyphens: auto)
- Switch, Checkbox, Radio: in dark mode these small controls no longer carry the brutalist hard-cast elevation shadow (a zero-blur block stepping to the lower-right), which read as a misaligned rectangle rather than a shadow at their size. They use a soft resting shadow instead; light mode is unchanged. Fixes #78

## v2.9.0 — 2026-07-16

### Minor

- Chat/ChatDrawer: a ChatErrorPart (type: 'error') renders a backend error as a small NonIdealState-style glitch block with the message, optional requestId and a Retry; a new onError callback fires once when an error appears (log/toast/auto-retry), and Retry reports through onAction. Closes #77

### Patch

- Minimap: maxMarkerSize now compresses the rail (shrinks the content height so the capped blocks pack together) instead of only clamping each block's rendered height and leaving the rail full-height with gaps. VerticalForm's maxBlock inherits this
- Minimap: while dragging the focus band on a scrollable rail, the band now pins at the rail edge instead of dipping below the visible bottom (the fold); the edge auto-scroll flows content under the pinned band
- RadioTable: in the wide layout every cell (radio, label, description) is vertically centered, so a tall multi-line description no longer leaves the radio/label floating at the top; and the label no longer collapses/overlaps the description (the query container moved off the option grid, and Base UI's hidden input is taken out of grid flow)
- VerticalForm: bare option renders rows without the surrounding box (no surface, no padding) for a minimal look

## v2.8.0 — 2026-07-16

### Minor

- Add RadioTable: a bordered, hairline-divided table of radio options, each a radio + label + description; the description sits right of the label when wide and below it when narrow (tight, unit-scaled). Compound RadioTable + RadioTable.Option, built on RadioGroup/Radio
- Add VerticalForm: a scrollable vertical field stack (one field per row) navigated by a Minimap rail. Each row reads on the rail as a filled dither block (the density read) with its field name as a label riding on top; an errored field tones both its block and its rail label danger. VerticalForm.Section titles group fields and read in italics on the rail, with their fields indented under them. When a row is wide the field's description moves to the right of the control (a container query on the row), dropping back below it when narrow. Opt-in `nav` adds a bottom bar with a searchable Picker of every title (sections and indented fields): selecting one scrolls to it, and scrolling updates the Picker to the title at the viewport top; `navSize` sizes that Picker (default sm); selecting a title centers the field in the viewport (accounting for its own height and the nav bar) and the Picker tracks the centered title (defaulting to the first at rest). `minBlock`/`maxBlock` bound the rail block heights in units (default min 0.5u): a dense form's rail no longer compresses its blocks away, it scrolls. Fields lay out on a columnless grid with a consistent half-unit vertical rhythm and baseline line-heights. Compound VerticalForm.Section / VerticalForm.Field, presentational (wrap in Form for validation).
- Menu.Popup and MenuBar.Content: add returnFocus (default true); set false to keep focus off the trigger when the menu closes, so a custom hotkey layer isn't disturbed and a stray Space/Enter doesn't reopen it (maps to Base UI finalFocus)
- Minimap: minMarkerSize keeps block spans from compressing below a floor; when the content is too dense the rail's inner content grows taller than the rail and the rail itself scrolls, auto-following the viewport band (so more labels survive). maxMarkerSize caps block height for sparse content. jumpAlign='center' lands a label-click jump (and the active anchor) at the viewport middle rather than the top. In the scrollable-rail mode, dragging the viewport band to the rail's top/bottom edge keeps the rail (and the content) scrolling, so the drag can reach content beyond the visible rail

### Patch

- ChatDrawer: forward the new reveal prop to its inner Chat (default mode), so drawer consumers can reach mode="stream" / charIntervalMs / reveal=false (fixes #76)
- Minimap: heading labels use a smaller (0.65rem) size via the new --sf-minimap-label-size token and are rendered as a tight caption that hugs its text (a small opaque background pill, level indent applied as position not padding) rather than a full-width chip, so dither block markers stay the main density read and headings ride on top of them. A label on a block-span marker now sits at the block's top, so it lines up with the block and with the viewport band when that content is scrolled to the top (a bare heading rule still centers its label). Adjacent block spans are trimmed a few rail px apart so a stack of them reads as separate blocks. A toned marker's label now takes its tone's colour (a danger heading reads red in its text, not only its block). Per-level label indent is a quarter-unit (down from a half), and a new marker `emphasis` renders its label in italics (used for grouping headings). The viewport focus band renders above the labels (a translucent overlay), and the active-label accent is an inset shadow rather than a border. The default rail width (--sf-minimap-width) is now 3u (72px), down from 6u, for a slimmer rail; override the token or the width prop to widen it.
- Picker: opening the dropdown after a selection now shows the whole list and starts a fresh search on the first keystroke, instead of keeping the selected label as the filter (which matched only that item and made typing append to it)

## v2.7.0 — 2026-07-15

### Minor

- Add Minimap: a scroll overview rail with structural markers, clickable heading labels, and a proportional viewport indicator
- Chat: add reveal prop to tune or opt out of the streaming-text terminal reveal (forwards mode/charIntervalMs/tailLength to StreamingTerminalText, or false for plain Markdown); StreamingTerminalText gains mode="stream" that tracks a live token stream instead of lagging then bursting
- DataTable: highlights prop for persistent coloured range overlays (Excel coloured-range-reference look: light fill + perimeter border). Positional and declarative; several distinct colours mark separate ranges (e.g. charting series), driven from onSelectionChange

### Patch

- DataTable: rework the columnFill / fillHeight dither into one continuous backdrop behind the grid (was two measured, absolutely-positioned panels). Removes the L-shaped seam, halves the animated WebGL contexts to one, and drops all fill geometry measurement

## v2.6.0 — 2026-07-14

### Minor

- DataTable: fillHeight holds a fixed height with too few rows and dithers the empty band below the last row

## v2.5.1 — 2026-07-14

### Patch

- CodeEditorInline: the sm size now rests at 1u (was ~30px) and lg at ~2u, so the size rungs land on the standard control heights (sm 1u / md 1.5u / lg 2u).

## v2.5.0 — 2026-07-14

### Minor

- Add CodeEditorInline: a CodeEditor that rests as a single line and expands to a multi-line editor on focus (the code sibling of TextEditInline). Collapsed shows line 1 syntax-highlighted (a live CodeMirror, not a label); focus floats the full editor over the content below (elevation-3), growing to maxRows then scrolling and vertically resizable by drag while active; blur collapses back. Takes every CodeEditor prop plus maxRows / collapsedElevation.
- DataTable and Explorer: new cellPadding and cellFontSize props (each xs | sm | md | lg, default md) to set cell density and text size independently — from tight, small-font grids for dense financial tables to roomy, larger-font ones. Applies to header and body cells.

### Patch

- CodeEditor: make the block caret more visible (opacity 0.4 -> 0.6) so it's easier to spot while still letting the glyph read through. Applies to CodeEditor and CodeEditorInline.
- DataTable: an editable column's resting cell display now matches what its editor shows — boolean cells read True/False (not true/false), select cells show the option's label (not the raw value), numbers get their decimals + unit, and dates render as ISO — so activating a cell no longer jumps the value's text. Columns with a custom cell renderer are unaffected.
- DataTable: fix the boolean/select cell editor (a Picker) overflowing a narrow cell into the next column. The Picker's 12rem standalone min-width floor (added in 2.3.1 for issue #69) leaked into the inline editor; the editor now zeroes that floor and fills the cell.

## v2.4.1 — 2026-07-14

### Patch

- Dark-mode elevation now reads depth three ways, all carried by the same --sf-elevation-N token so every elevated component gets them: the brutalist hard cast (kept), plus a slight full-bleed lightening film above level 1 (the surface reads a touch lighter than the page) and a 1px inset edge that brightens with the level (bordered rims read progressively lighter). Light mode unchanged.
- DataTable: drop the scrollbar-gutter reservation added in 2.3.2. It was unnecessary — DataTable already mirrors the header width onto the body, which keeps the columns aligned regardless of the scrollbar — and it reserved permanent gutter space. (The real #70 fix was the same mirror, now added to Explorer.)
- Explorer: fix the header/body column borders drifting out of alignment when a vertical scrollbar is present (issue #70). The sticky header spans the full scroll width while the body shrank to the scrollbar-reduced client width, so the columns fell progressively out of line toward the right. The body is now mirrored to the header's measured width (the same mechanism DataTable already uses), keeping every column aligned regardless of the scrollbar.

## v2.4.0 — 2026-07-14

### Minor

- Progress: the track/fill corner radius is now a component-scoped token, --sf-progress-radius (default --sf-radius-default). Set it to 0 to square the bar to match the blocky dither family without overriding the shared --sf-radius-default for the whole subtree (issue #71).

### Patch

- Consistent scrollbars: every scrollable surface in the library now uses the shared scroll-surface tokens (thin, invisible-until-hover, primary thumb on region hover) via the `scrollable` utility. Previously only DataTable, Pane, Prose and WindowArray did; now Chat, Dialog, Drawer, Explorer, Notebook, Picker, Selector, SplitPane, ThemeBuilder, Timeline, the Combobox dropdown, Markdown code blocks, and the CodeEditor (CodeMirror) scroller match too.
- Timeline / chart date axes: cache the Intl.DateTimeFormat used for tick labels instead of rebuilding one per label via toLocaleString. Tick formatting was the dominant cost when a view with a Timeline mounts (~120ms in a profiled route switch-back, issue #72); the cached formatter is ~40x cheaper per label with identical output.

## v2.3.2 — 2026-07-13

### Patch

- DataTable: reserve the vertical scrollbar gutter (scrollbar-gutter: stable) on the scroll viewport, so the content-box width stays constant whether or not a classic (space-taking) scrollbar is showing and the header/body column tracks can't drift apart when it appears (addresses #70). No-op with overlay scrollbars.

## v2.3.1 — 2026-07-13

### Patch

- Selector (layout=compact): a width set on the control (className or inline style) now fills the field again, instead of leaving the input group at its content width in empty space (regression, issue #69). The compact root shrinks to content so it still tucks into a toolbar, but an explicit width wins and the group fills it.

## v2.3.0 — 2026-07-13

### Minor

- Add two animated dither effects to the shared set (NonIdealState / Skeleton / DataTable / Progress): cascade (wave crests rolling top to bottom) and crosswave (the same rolling left to right).
- DataTable: copying cells (Cmd/Ctrl+C) now prepends the selected columns' header names as the first row, so a paste into a spreadsheet or document is self-labelling. Controlled by the new copyWithHeaders prop (default true); set it false for a values-only copy.

## v2.2.0 — 2026-07-13

### Minor

- Add Progress: an accessible progress bar (Base UI Progress) with determinate/indeterminate value, color/dither/animated fills (reusing the shared WebGL dither engine, loaded lazily), tones, elevation, xs-lg thickness, and an optional inline percentage readout.

### Patch

- Selector and Picker: stop the field collapsing to the search input's min-content in a shrink-to-fit parent (an inline-flex toolbar, a float, an auto grid track), where inline-size: 100% is inert. panel/inline Selector and Picker now hold a 12rem width floor (tunable via --sf-selector-min-inline-size / --sf-picker-min-inline-size, 0 disables); compact stays fit-content. A narrow definite cell still clamps the control so it fills rather than overflows (issue #25 unchanged).

## v2.1.2 — 2026-07-12

### Patch

- Dark-mode elevation: brutalist hard offset in the border color (no blur/spread), replacing the soft blurred key shadows.

## v2.1.1 — 2026-07-12

### Patch

- Dark-mode elevation: the elevation, recess, and legacy shadow tokens now encode depth as a luminance cascade in dark mode (a translucent surface-lightening layer per level plus strengthened key shadows) instead of near-invisible black shadows on the near-black ground. Token-only change; light mode untouched.
- Migrate the Menu, Dialog, Combobox, DatePicker, and Map popups off the legacy --sf-shadow-* scale onto the --sf-elevation-* tokens everything else uses (Dialog to elevation-5, the dropdowns to elevation-3, the Map tooltip to elevation-2), and remove the now-unused, undocumented --sf-shadow-sm/md/lg/xl tokens (light and dark). Closes #68.

## v2.1.0 — 2026-07-11

### Minor

- 2D chart polish: measured axis labels (thin/ellipsize, never rotate; measured y column via --sf-axis-label-width), rAF-coalesced resize with no blank first paint and stable label sets (step hysteresis, survivor bias), device-pixel-snapped chrome, tabular numerals, unified crosshair/tooltip anchor with a flash-free tooltip, Heatmap de-stretched to seam-free px-space cells with cell-center ticks, Timeline measured lanes with hover-revealed overflow labels and a pxPerDay scroll extent, Scatterplot halo instead of per-point shadows, formatNumber suffix labels capped at 4 significant digits.

## v2.0.0 — 2026-07-11

### Major

- Notebook analysis feature: the Notebook component (reactive cells over consumer-provided engines via the public CellType contract), createSqlCellType and proseCellType, the in-house reactive scheduler, and fromArrow (Arrow results to plain rows with Date coercion and a BigInt policy) at lib/from-arrow. New entries: ./notebook and ./lib/from-arrow. The engine stays the consumer's: the library ships no execution language, no data engine, and no eval.

### Minor

- Add the Form composition primitives (Form, FormField, FormError) — form-level submit + validation on top of Field, with a bring-your-own resolver. Closes #49.
- Add the Icon system — an Icon primitive plus a curated, tree-shakeable line-weight set (41 glyphs, 16x16, currentColor, square caps, --sf-unit sizing) matched to the Swiss/monospace posture; createIcon for custom glyphs. Closes #51.
- Add ThemeBuilder — a live editor for the --sf-* tokens (edit palette/unit/radius/typography/motion, live preview, copy CSS/JSON), plus a token pipeline that emits tokens.json / tokens.js / a Style-Dictionary tree from the canonical tokens.css. Closes #50.

### Patch

- Add a self-hosted visual-regression gate (npm run vrt) — dev tooling, no runtime change. Closes #47.
- Add changesets-driven release automation (.changes/ + just release). Closes #48.
- Back-fill CHANGELOG.md with the full release history reconstructed from git (scripts/changes/backfill.mjs); fix the changeset release-notes insertion to preserve the changelog preamble.

## v1.15.2 — 2026-07-07 (patch)

- DataTable: inline cell editors inherit the cell font-size (14px)

## v1.15.1 — 2026-07-07 (patch)

- DataTable: in-cell editors fill flush (drop the double frame)
- DataTable: boolean & select cells edit with Picker

## v1.15.0 — 2026-07-06 (minor)

- Rename DigitField -> DigitInputMicro; dithered placeholder glyph

## v1.14.0 — 2026-07-06 (minor)

- DataTable edit experience: DigitField + rich cell editors + edit-activation

## v1.13.2 — 2026-07-06 (patch)

- DigitInput: resolve Base UI OTP field across the export rename

## v1.13.1 — 2026-07-06 (patch)

- Tabs: stop the row reflowing when the bold active tab is selected

## v1.13.0 — 2026-07-06 (minor)

- CodeEditor: monochrome themes (minimal/bold/primary), block caret, elevation

## v1.12.0 — 2026-07-06 (minor)

- Add CodeEditor (CodeMirror 6, token theme, opt-in vim)

## v1.11.0 — 2026-07-06 (minor)

- Add TextEditInline; fix FieldLayout dither story

## v1.10.1 — 2026-07-06 (patch)

- ci(publish): harden Forgejo release + tarball asset step
- feat(tokens): ship JetBrains Mono as an optional webfont

## v1.10.0 — 2026-07-06 (minor)

- Charts: zoomOutLimit — allow zooming out past the data extent
- Chart stories: name the full interactive widget "ChartWindow" everywhere

## v1.9.0 — 2026-07-05 (minor)

- CI: automatic release on v* tags (Forgejo Actions)
- ci(publish): create the Forgejo release + tarball asset after publishing
- docs: record the issue workflow in AGENTS.md (planning, milestones, shipping)
- docs: align AGENTS.md and CLAUDE.md — one guide, symlinked
- WindowArray: per-axis size state + vertical band cap (closes #31)
- Explorer/DataTable: audit the overlap, extract the last shared piece, add Explorer gridLines (closes #28)
- FieldLayout: justified form rows of rigid/flexible/filler fields (closes #33)
- Field: remove Field.Help — Field.Description is enough
- test(DatePicker): pin the 168px field-overflow scenario (closes #34)
- WindowArray: directional wheel — plain wheel follows the strip axis, Shift crosses it (closes #37)
- Charts: uniform interactive scaffolding across all 2D charts (closes #35)
- Hotkeys: expose primitives for a consumer-owned central shortcut layer (closes #32)
- Flows: per-period fund-flow ribbon chart (closes #36)

## v1.8.1 — 2026-07-05 (patch)

- Marquee zoom: own the gesture fully while armed (fixes premature zooms)

## v1.8.0 — 2026-07-05 (minor)

- Interactive charts: zoom/pan viewport, adaptive axes, annotations, drill-down (#27); recessed input fills (closes #29)
- Chart window: controls toolbar, marquee zoom, annotation editing, fullscreen/frame (closes #27); DatePicker (closes #30)

## v1.7.0 — 2026-07-04 (minor)

- WindowArray: export WindowButton for chrome-matching custom actions (closes #26)
- Field.Help: space-adaptive help text; useCollapse observer fix; no gray copy

## v1.6.0 — 2026-07-04 (minor)

- Add DigitInput
- Fix lint errors that slipped past a piped check before v1.5.0
- Perf milestone 2 (closes #14, closes #15, closes #16, closes #17, closes #18, closes #19, closes #20, closes #21, closes #22, closes #23, closes #24)
- Picker/compact Selector: stop the hidden search input flooring control width (closes #25)

## v1.5.0 — 2026-07-04 (minor)

- performance milestone 1
- Perf: fix all five milestone-5 issues (closes #7, closes #8, closes #9, closes #10, closes #11)

## v1.4.0 — 2026-07-04 (minor)

- tunable focus rings
- Make focus rings tunable via --sf-focus-ring-width/-offset (closes #13)

## v1.3.0 — 2026-07-04 (minor)

- WindowArray vertical orientation + fading paddles; Accordion goes internal

## v1.2.5 — 2026-07-03 (patch)

- theme-reactive canvas fills + Picker/Selector elevation

## v1.2.3 — 2026-07-02 (patch)

- WindowArray window elevation prop
- Add three-layer local performance testing: bench, perf probes, size
- Fix re-render hot paths surfaced by the perf probes
- Add MIT license
- CI: add audit/test:ci scripts, biome devDep; rename LICENCE.md to LICENSE

## v1.2.2 — 2026-07-02 (patch)

- ChatDrawer cellSize prop for the thinking-effect grain

## v1.2.1 — 2026-07-02 (patch)

- WindowArray dithered desk background + scrollbar refinements

## v1.2.0 — 2026-07-02 (minor)

- add WindowArray (Niri-style scrollable window strip)

## v1.1.2 — 2026-07-01 (patch)

- align sm control height across Picker/Selector

## v1.1.1 — 2026-07-01 (patch)

- remove debug console.logs from stories

## v1.1.0 — 2026-07-01 (minor)

- Explorer data-grid parity; drop public Combobox

## v1.0.0 — 2026-06-30 (major)

- add Picker (single-select) + Dropzone (file upload)
- Add ContextMenu (right-click menu)
- Add Map: geographic map chart (MapLibre GL JS)
- Refine Map basemap styling and fix color-mix resolution

## v0.38.0 — 2026-06-30 (minor)

- Heatmap cell values + sensitivity-analysis stories

## v0.37.2 — 2026-06-30 (patch)

- frameless thinking block, dimmed text, stable chevron

## v0.37.1 — 2026-06-29 (patch)

- soften structural border to a subtle hairline
- test: exclude .direnv from vitest so the flake snapshot isn't double-run

## v0.37.0 — 2026-06-29 (minor)

- Dialog window chrome (maximize/close) + initial size
- ci(publish): guard tag must be on main + idempotent publish
- Chat thinking state, neutral chat chrome, unified borders, full-resize Dialog

## v0.36.0 — 2026-06-29 (minor)

- integrated 3D charts + visual effects
- Feat/chatdrawer views icon bar
- datatable frozen columns and popover zindex
- 3d charts
- extract effects

## v0.31.0 — 2026-06-26 (minor)

- Reflow + Toolbar responsive layout helpers, customizable scrollbars

## v0.30.4 — 2026-06-25 (patch)

- subtler Kbd keycaps in dark mode

## v0.30.3 — 2026-06-24 (patch)

- richer 3D Kbd keycaps (raised top face + lip)

## v0.30.2 — 2026-06-24 (patch)

- Kbd skeuomorphic 3D keycaps + AESTHETICS exception

## v0.30.1 — 2026-06-24 (patch)

- dial down Kbd keycap font size

## v0.30.0 — 2026-06-24 (minor)

- Kbd (OS-aware shortcut keycaps) + fix v0.29.0 publish

## v0.29.0 — 2026-06-24 (minor)

- SplitPane (and ChatDrawer) gain a "top" side

## v0.28.0 — 2026-06-24 (minor)

- --sf-recess-* token scale + recessed ChatDrawer panel

## v0.27.0 — 2026-06-24 (minor)

- ChatDrawer panel header (caption + fullscreen + close)

## v0.26.4 — 2026-06-24 (patch)

- customizable ChatDrawer wash

## v0.26.3 — 2026-06-24 (patch)

- Chat send-button bottom-align + ChatDrawer persistent wash

## v0.26.2 — 2026-06-24 (patch)

- ChatDrawer static full-pane thinking wash

## v0.26.1 — 2026-06-24 (patch)

- SplitPane divider straddles the seam (no white gap)

## v0.26.0 — 2026-06-24 (minor)

- SplitPane (resizable push panel); rebuild ChatDrawer on it

## v0.25.1 — 2026-06-23 (patch)

- fix DataTable columnFill body collapse when viewport < columns

## v0.25.0 — 2026-06-23 (minor)

- ChatDrawer composite (chat in a drawer with thinking background)

## v0.24.0 — 2026-06-23 (minor)

- Chat blocks redone as TUI + auto-scroll follow

## v0.23.0 — 2026-06-23 (minor)

- Chat rich message parts (text/choices/tree/custom)

## v0.22.0 — 2026-06-23 (minor)

- Drawer + Chat streaming reveal fix
- Drawer: edge panels (left/right/bottom) via Base UI Drawer

## v0.21.0 — 2026-06-23 (minor)

- CandlestickChart, DataTable column reorder + filtering
- Add CandlestickChart (OHLC financial chart)
- DataTable: drag-and-drop column reordering

## v0.20.0 — 2026-06-23 (minor)

- Game of Life + subtle toggling-dot NonIdealState effects

## v0.19.1 — 2026-06-23 (patch)

- DataTable columnFill animation speed

## v0.19.0 — 2026-06-23 (minor)

- DataTable columnFill + persisted widths, Timeline rangeOpacity + tactile value labels, snap easing
- docs: expand API.md to cover all 35 components

## v0.18.0 — 2026-06-23 (minor)

- Selector compact layout, Timeline tickSpacing, Button tight fix, API docs

## v0.17.0 — 2026-06-23 (minor)

- Button tight variant
- DataTable: avoid assign-in-expression in getColumnEdges (lint gate)

## v0.16.0 — 2026-06-23 (minor)

- Timeline color prop + DataTable arrow scroll/fade/selection fixes

## v0.15.0 — 2026-06-23 (minor)

- Selector dithered chips + DataTable snap fix + Timeline tweaks

## v0.14.0 — 2026-06-23 (minor)

- Timeline size classes + Selector fixed-height strip
- Selector: lock the inline strip to a fixed per-size height
- Timeline: sm/md/lg size classes for the control strip

## v0.13.0 — 2026-06-23 (minor)

- DataTable merged cells + Timeline value labels/elevation + menu z-index fix
- Timeline: compact strip is one unit tall; no text selection on drag
- Timeline: compact labels float above the box + bordered option
- Timeline: floating scrub-value labels + elevation on bordered strip
- CommandBar/Menu: lift dropdown z-index to the Positioner
- DataTable: visually merged (spanning) cells & headers

## v0.12.1 — 2026-06-23 (patch)

- Combobox/Selector Clear button uses sans
- Combobox: render the Clear button in sans, not mono

## v0.12.0 — 2026-06-23 (minor)

- Selector/Timeline/Skeleton/DataTable features + fixes
- DataTable: constant-width cascading column resize + locked-column hint
- Combobox: fix dropdown rendering behind sticky content (issue #2)
- Selector: size presets (sm/md/lg), mirroring Input
- Selector: inline chip overflow expands as an elevated overlay
- Typography: optically match monospace to sans via font-size-adjust
- Timeline: compact variant — labels on hover/scrub only
- Timeline: range selection variant (two handles + draggable band)
- Skeleton: optional NonIdealState-style dithered effects
- DataTable: elastic scroll-snap + dithered bottom edge-fade
- Selector: inline layout stays one row (no vertical growth)
- DataTable: minmax layout engine — shrink-to-fit before scroll + overflow fix

## v0.11.0 — 2026-06-22 (minor)

- Selector component + Combobox multi-select

## v0.10.0 — 2026-06-19 (minor)

- Grid flexible-track resize + Graph fill/frame/auto-fit (issue #1)

## v0.9.0 — 2026-06-18 (minor)

- Graph relationship editing + dark-mode fixes

## v0.8.1 — 2026-06-14 (patch)

- Graph fullscreen toggle + inspector anchor fix

## v0.8.0 — 2026-06-14 (minor)

- ErrorState story uses glitch effect
- Fullscreen container component

## v0.7.0 — 2026-06-14 (minor)

- NonIdealState component (dithered fills)

## v0.6.0 — 2026-06-14 (minor)

- drag-resize for Grid, DataTable, Dialog

## v0.5.0 — 2026-06-14 (minor)

- Graph component + build/doc fixes

## v0.4.1 — 2026-06-09 (patch)

- Fix probe-virtualization.mjs lint: blank line after imports

## v0.4.0 — 2026-06-09 (minor)

- Maintenance release (no code changes).

## v0.3.1 — 2026-06-06 (patch)

- Maintenance release (no code changes).

## v0.3.0 — 2026-06-05 (minor)

- Maintenance release (no code changes).

## v0.2.2 — 2026-06-05 (patch)

- Maintenance release (no code changes).

## v0.2.1 — 2026-06-05 (patch)

- Add top-level CODING-AGENT and AESTHETICS docs
- Replace CODING-AGENT.md with AGENTS.md

## v0.2.0 — 2026-06-04 (minor)

- Maintenance release (no code changes).

## v0.1.0 — 2026-06-04 (initial)

- Initial commit
- Update: flake
- Establish design aesthetic and add Grid + Skeleton
- Add DataTable, refine aesthetics, drop Tooltip + Select
- Add TextEdit, Markdown, Outliner; share TreeChevron in src/lib
- Add Box and CommandBar; refactor Popover to use Box; aesthetic tweaks
- Add Explorer; CommandBar Logo/Search; DataTable drag-select fix; Accordion refresh
- Add ButtonGroup (visual) + ToggleGroup (segmented control)
- Add Field + Timeline; unify control elevations; subtle Input border
- Timeline: add snap="events"|"ticks" scrub modes
- Add StreamingTerminalText + Chat; align TextEdit single-line to 1.5u
- Wire up Gitea npm publishing
