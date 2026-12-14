import type { Active, DragEndEvent, DragMoveEvent, DragStartEvent } from "@dnd-kit/core";
import type {
  ComponentPropsWithoutRef,
  CSSProperties,
  HTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  Ref,
} from "react";
import {
  Fragment,
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cx } from "../../lib/cx";
import { useSfDnd } from "../../lib/dnd/context";
import { DragNodes } from "../../lib/dnd/nodes";
import { hitArea } from "../../lib/hitArea";
import { Glyph } from "../../lib/icons";
import type { ControlSurface } from "../../lib/surface";
import { curveStyle, surfaceClass } from "../../lib/surface";
import { hasBox } from "../../lib/useCssPx";
import { useLazyModule } from "../../lib/useLazyModule";
import { usePointerDrag } from "../../lib/usePointerDrag";
import { Button } from "../Button";
import { Dialog } from "../Dialog";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Collapse,
  Expand,
  ExternalLink,
  PopIn,
  Split,
  X,
} from "../Icon";
import type { PopOutRect } from "../PopOut";
import { PopOut, usePopOutWindow } from "../PopOut";
import { RadioTable } from "../RadioTable";
import type { DropSlot, NavDirection, StripModel, WindowArrayLayout, WindowMove } from "./layout";
import {
  bandLines,
  bandTracks,
  clampWidth,
  collectElements,
  crossTracks,
  edgeWindow,
  findWindow,
  layoutTrackSize,
  moveByKey,
  neighbor,
  normalizeRowSizes,
  projectMove,
  resizeRowPair,
  slotsEqual,
  successor,
  transposeDir,
  windowsPerLine,
} from "./layout";
import styles from "./WindowArray.module.css";
import type { WindowArrayDndTarget } from "./WindowArrayDnd";

/** Load the drag layer (dnd-kit with it); see WindowArrayDnd.tsx. */
const loadWindowArrayDnd = () => import("./WindowArrayDnd");

/** The keys the strip's elements carry in the drag layer's node registry. */
const dragKey = {
  window: (id: string) => `win:${id}`,
  gap: (index: number) => `gap:${index}`,
  column: (id: string) => `col:${id}`,
};

export type { WindowArrayLayout, WindowMove } from "./layout";

const DEFAULT_COLUMN_WIDTH = 480;
/** Default minimum height (px) of a stacked window when resizing vertically. */
const DEFAULT_WINDOW_MIN_HEIGHT = 80;
/** Default `verticalBelow` breakpoint: narrower than one default column and
 *  the horizontal strip has no room to breathe. */
const DEFAULT_VERTICAL_BELOW = 480;
/** Largest near-fit overflow (px) absorbed by narrowing the last column
 *  instead of growing a horizontal scrollbar. */
const SQUEEZE_MAX = 8;
/** Distance (px) from an inline edge within which its paddle fades in. */
const PADDLE_PROXIMITY = 80;

let warnedSplitDeprecated = false;

function toUnit(value: number | string): string {
  return typeof value === "number" ? `calc(var(--sf-unit) * ${value})` : value;
}

/** Window-chrome glyph size. `--sf-unit` is 24px, so 14px is off-grid; a raw
 *  length holds the chrome's established geometry exactly. */
const CHROME_ICON_SIZE = "14px";

// --- Column / Window (data carriers; never rendered directly — Root projects
// them, same contract as Reflow.Column) -------------------------------------

export interface WindowArrayColumnProps extends HTMLAttributes<HTMLDivElement> {
  /** Stable identity — move targets and width callbacks are keyed by it. */
  id: string;
  /** Controlled column width in px. */
  width?: number;
  /** Initial width in px when uncontrolled. Default `480`. */
  defaultWidth?: number;
  /** Fired with the new width (px) when a resize settles (drag end, key press,
   *  or double-click reset). */
  onWidthChange?: (width: number) => void;
  /** Min width in px; falls back to the root's `columnMinWidth`. */
  minWidth?: number;
  /** Controlled relative sizes (weights/fractions) for the column's windows. */
  rowSizes?: number[];
  /** Initial relative sizes for the column's windows when uncontrolled. */
  defaultRowSizes?: number[];
  /** Fired with normalized fractions (summing to 1) when a vertical window
   *  resize settles (drag end, key press, or double-click reset). */
  onRowSizesChange?: (sizes: number[]) => void;
  /** Allow dragging the column's trailing gutter and its internal window
   *  dividers to resize. Default `true`. */
  resizable?: boolean;
  /** Expect `WindowArray.Window` elements. */
  children?: ReactNode;
}

function Column(_props: WindowArrayColumnProps): null {
  return null;
}

export interface WindowArrayWindowProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Stable identity — active/fullscreen state and moves are keyed by it. */
  id: string;
  /** Shown in the title bar; also the window's accessible label. */
  title: ReactNode;
  /** Renders the ✕ button. Closing means the consumer removes the element. */
  onClose?: () => void;
  /** Show the fullscreen toggle. Default `true`. */
  maximizable?: boolean;
  /** Allow this window to be rearranged (drag / Shift+Arrow). Default `true`. */
  movable?: boolean;
  /** Extra icon buttons rendered before the maximize/close buttons. */
  actions?: ReactNode;
  /** Window body; scrolls internally. */
  children?: ReactNode;
}

function Window(_props: WindowArrayWindowProps): null {
  return null;
}

// --- Root -------------------------------------------------------------------

/** Resting shadow depth for the strip's windows (`--sf-elevation-N`). */
export type WindowArrayElevation = 0 | 1 | 2 | 3 | 4 | 5;

/** Imperative controls exposed through `apiRef` — the seam for the consumer's
 *  own hotkey system to drive the strip centrally (issue #32). WindowArray no
 *  longer binds any global shortcut itself; the client wires the keys and calls
 *  these. */
export interface WindowArrayHandle {
  /** Move the active window to the previous / next column — or band, in the
   *  vertical orientation — and focus it. `prev` = left/up, `next` = right/down.
   *  A no-op at the strip's ends. */
  switchColumn: (direction: "prev" | "next") => void;
  /** Focus the active window's title-bar handle (the first window when none is
   *  active). */
  focusActive: () => void;
}

/** A host element dropped onto the strip (only fires under `SfDndProvider`). */
export interface WindowArrayExternalDrop {
  /** The dnd-kit active for the dragged host item; read your data off it. */
  active: Active;
  /** What it was dropped on: a window cell (`columnId` + `row`), an empty column
   *  (`columnId`, `row` null), or a column gap (`gapIndex`). `null` if over
   *  nothing droppable. */
  over: { columnId?: string; row?: number | null; gapIndex?: number } | null;
}

export interface WindowArrayProps extends HTMLAttributes<HTMLElement> {
  /** Controlled active (focused) window id. */
  activeId?: string | null;
  /** Initial active window when uncontrolled. */
  defaultActiveId?: string | null;
  onActiveChange?: (id: string | null) => void;
  /** Controlled fullscreen window id (fills the WindowArray container). */
  fullscreenId?: string | null;
  /** Initial fullscreen window when uncontrolled. */
  defaultFullscreenId?: string | null;
  onFullscreenChange?: (id: string | null) => void;
  /**
   * @deprecated Split view is obsolete and will be removed in a future release.
   * Adds a split button (two-panes icon) to every window's chrome (needs at least two
   * windows): a picker dialog chooses a second window and the two fill the
   * container as halves along the layout axis. Default `false`.
   */
  splittable?: boolean;
  /**
   * @deprecated Split view is obsolete and will be removed in a future release.
   * Controlled split pair, in order `[half 1, half 2]`. Mutually exclusive
   * with fullscreen: when both are set, fullscreen wins.
   */
  splitIds?: [string, string] | null;
  /**
   * @deprecated Split view is obsolete and will be removed in a future release.
   * Initial split pair when uncontrolled.
   */
  defaultSplitIds?: [string, string] | null;
  /** @deprecated Split view is obsolete and will be removed in a future release. */
  onSplitChange?: (ids: [string, string] | null) => void;
  /** Adds a pop-out button (external-window icon) to every window's chrome:
   *  the window's content opens alone in a separate browser window (a `PopOut`
   *  popup) and the strip shows a placeholder until it returns. Mutually
   *  exclusive with fullscreen/split per window; pop-out wins. Default
   *  `false`. */
  popOutable?: boolean;
  /** The face of every window's title bar, a raised key from lib/surface:
   *  `"flat"` (default), `"dish"`, `"dome"` or `"concave"`. */
  surface?: ControlSurface;
  /** Amplitude of the title bars' face ramp as a multiple of `--sf-curve`
   *  (1 = the token, 0 flattens). */
  curve?: number;
  /** Controlled list of popped-out window ids (several may be popped at
   *  once — one per monitor is the point). */
  poppedIds?: string[];
  /** Initial popped-out ids when uncontrolled. */
  defaultPoppedIds?: string[];
  onPopOutChange?: (ids: string[]) => void;
  /** Prefer a chromeless Picture-in-Picture window (no address bar) for
   *  pop-outs where the browser supports it (Chromium). Note only one such
   *  window exists at a time, so a second pop-out falls back / replaces it;
   *  best for popping one window at a time. Default `false`. */
  popOutPip?: boolean;
  /** Enables rearranging (title-bar drag and Shift+Arrow). The component only
   *  reports the move — apply it to your own state. Absent → rearranging off. */
  onWindowMove?: (move: WindowMove) => void;
  /** Fires when a foreign element (dragged from the host under a shared
   *  `SfDndProvider`) is dropped onto a window, empty column, or column gap.
   *  Only meaningful inside a provider. */
  onExternalDrop?: (drop: WindowArrayExternalDrop) => void;
  /** Gap between columns and windows; `number` → `--sf-unit` multiples.
   *  Default `0.5`. Also the width of the resize gutters. */
  gap?: number | string;
  /** Default min column width in px for resizing. Default `240`. */
  columnMinWidth?: number;
  /** Resting shadow depth for the windows (`--sf-elevation-N`). Default `1`. */
  elevation?: WindowArrayElevation;
  /** Proximity scroll-snap to column centers (suspended while dragging or
   *  resizing so gestures aren't fought). Default `false`. */
  snap?: boolean;
  /** Floating prev/next paddles at the inline edges that switch the active
   *  window to the neighbouring column. Each fades in while a mouse pointer
   *  is near its edge or while it has keyboard focus. A finger never brings
   *  them up: on a touch screen a swipe scrolls the strip. Default `false`. */
  controls?: boolean;
  /** Imperative handle for column switching / focus, so a consumer's central
   *  hotkey system can drive the strip (issue #32). WindowArray binds no global
   *  shortcut itself — wire your keys and call `switchColumn`/`focusActive`.
   *  (Replaces the removed `hotkeys` prop.) */
  apiRef?: Ref<WindowArrayHandle>;
  /** Layout mode controlling column widths relative to the visible viewport:
   *  - `"none"` (default): explicit / default px widths (`defaultWidth`).
   *  - `"single"`: each column fills 100% of the viewport (1 visible at a time).
   *  - `"halves"`: each column fills 50% of the viewport (2 visible; 3+ past the fold).
   *  - `"thirds"`: each column fills 1/3 of the viewport (3 visible; 4+ past the fold).
   *  - `"primary"`: column 1 takes 62% (golden), other columns take 38%.
   *  - `"focus"`: active column expands to 68%, other columns hold 32%.
   *  - `"fit"`: all columns share 100% equally, flooring at `columnMinWidth`.
   *  Manual gutter drags override a column's size; double-click resets it to
   *  the layout's computed width. */
  layout?: WindowArrayLayout;
  /** Layout axis. `"auto"` transposes to a vertical, top-to-bottom strip while
   *  the container is narrower than `verticalBelow`: columns become full-width
   *  bands and their windows sit side by side. Default `"auto"`. */
  orientation?: "auto" | "horizontal" | "vertical";
  /** Container width (px) below which `orientation="auto"` goes vertical.
   *  Default `480`. */
  verticalBelow?: number;
  /** Narrowest a window gets (px) beside its neighbours in a band of the
   *  vertical orientation. A band holds as many windows per line as fit at
   *  this width and wraps the rest onto further lines of the same band, each
   *  line as tall as the band. No effect on the horizontal strip.
   *  Default `240`. */
  windowMinWidth?: number;
  /** Minimum height (px) of a stacked window when resizing vertically inside a
   *  column. Default `80`. */
  windowMinHeight?: number;
  /** Expect `WindowArray.Column` elements. */
  children?: ReactNode;
}

const Root = forwardRef<HTMLElement, WindowArrayProps>(function WindowArray(
  {
    activeId: activeProp,
    defaultActiveId = null,
    onActiveChange,
    fullscreenId: fullscreenProp,
    defaultFullscreenId = null,
    onFullscreenChange,
    splittable = false,
    splitIds: splitProp,
    defaultSplitIds = null,
    onSplitChange,
    popOutable = false,
    poppedIds: poppedProp,
    defaultPoppedIds,
    onPopOutChange,
    popOutPip = false,
    onWindowMove,
    onExternalDrop,
    gap = 0.5,
    columnMinWidth = 240,
    elevation = 1,
    surface = "flat",
    curve,
    snap = false,
    controls = false,
    apiRef,
    layout = "none",
    orientation = "auto",
    verticalBelow = DEFAULT_VERTICAL_BELOW,
    windowMinWidth = 240,
    windowMinHeight = DEFAULT_WINDOW_MIN_HEIGHT,
    className,
    style,
    children,
    onKeyDown: onKeyDownProp,
    onPointerMove: onPointerMoveProp,
    onPointerLeave: onPointerLeaveProp,
    ...rest
  },
  ref,
) {
  // --- Model from declarative children (Reflow collection pattern) ---------
  // Memoized on `children`: internal state changes (drop slot per pointermove,
  // width overrides per resize step, squeeze, active/fullscreen) re-render
  // without re-walking the consumer's element tree.
  const { columns, model } = useMemo(() => {
    const columnEls = collectElements<WindowArrayColumnProps>(children, Column);
    const cols = columnEls.map((el) => ({
      props: el.props,
      windows: collectElements<WindowArrayWindowProps>(el.props.children, Window).map(
        (w) => w.props,
      ),
    }));
    const strip: StripModel = {
      columns: cols.map((c) => ({
        id: c.props.id,
        windowIds: c.windows.map((w) => w.id),
      })),
    };
    return { columns: cols, model: strip };
  }, [children]);
  const modelRef = useRef(model);
  modelRef.current = model;

  // --- Active / fullscreen (controlled triples; explicit undefined checks
  // because null is a legitimate controlled value) ---------------------------
  const [activeState, setActiveState] = useState<string | null>(defaultActiveId);
  const active = activeProp !== undefined ? activeProp : activeState;
  const setActive = useCallback(
    (next: string | null) => {
      onActiveChange?.(next);
      if (activeProp === undefined) setActiveState(next);
    },
    [onActiveChange, activeProp],
  );

  const [fullscreenState, setFullscreenState] = useState<string | null>(defaultFullscreenId);
  const fullscreen = fullscreenProp !== undefined ? fullscreenProp : fullscreenState;
  const setFullscreen = useCallback(
    (next: string | null) => {
      onFullscreenChange?.(next);
      if (fullscreenProp === undefined) setFullscreenState(next);
    },
    [onFullscreenChange, fullscreenProp],
  );

  const [splitState, setSplitState] = useState<[string, string] | null>(defaultSplitIds);
  const split = splitProp !== undefined ? splitProp : splitState;
  const setSplit = useCallback(
    (next: [string, string] | null) => {
      onSplitChange?.(next);
      if (splitProp === undefined) setSplitState(next);
    },
    [onSplitChange, splitProp],
  );
  const usesSplit =
    splittable || splitProp !== undefined || defaultSplitIds != null || onSplitChange !== undefined;
  useEffect(() => {
    if (import.meta.env.DEV && usesSplit && !warnedSplitDeprecated) {
      warnedSplitDeprecated = true;
      // biome-ignore lint/suspicious/noConsole: dev-only deprecation warning
      console.warn(
        "WindowArray: split view (`splittable`, `splitIds`, `defaultSplitIds`, `onSplitChange`) is deprecated and will be removed in a future release.",
      );
    }
  }, [usesSplit]);
  const [poppedState, setPoppedState] = useState<string[]>(() => defaultPoppedIds ?? []);
  const popped = poppedProp !== undefined ? poppedProp : poppedState;
  const setPopped = useCallback(
    (next: string[]) => {
      onPopOutChange?.(next);
      if (poppedProp === undefined) setPoppedState(next);
    },
    [onPopOutChange, poppedProp],
  );

  // The picker dialog: the window whose split button opened it (half 1) and
  // the chosen second window (half 2).
  const [splitPickerFor, setSplitPickerFor] = useState<string | null>(null);
  const [splitChoice, setSplitChoice] = useState<string | null>(null);

  // Stale popped ids read as absent.
  const resolvedPopped = useMemo(
    () => popped.filter((id) => findWindow(model, id) != null),
    [popped, model],
  );
  // A popped window has left the strip for its own browser window, so it is
  // absent from the strip model used for layout, roving focus and arrow
  // navigation. The full `model` still lists it, because the consumer's array
  // still contains it: `WindowMove` indices and the return-to-strip path stay
  // in full-array terms.
  const visibleModel = useMemo<StripModel>(
    () => ({
      columns: model.columns.map((c) => ({
        id: c.id,
        windowIds: c.windowIds.filter((id) => !resolvedPopped.includes(id)),
      })),
    }),
    [model, resolvedPopped],
  );
  const visibleModelRef = useRef(visibleModel);
  visibleModelRef.current = visibleModel;

  // A stale controlled id (window gone or popped out) reads as null.
  const resolvedActive = active != null && findWindow(visibleModel, active) != null ? active : null;
  // Pop-out wins over fullscreen/split for the same window: a popped window is
  // in another browser window, so it cannot also fill this container.
  const resolvedFullscreen =
    fullscreen != null && findWindow(model, fullscreen) && !resolvedPopped.includes(fullscreen)
      ? fullscreen
      : null;
  // Split and fullscreen are mutually exclusive; fullscreen wins when both are
  // set. A stale or duplicate pair reads as null.
  const resolvedSplit =
    resolvedFullscreen == null &&
    split != null &&
    split[0] !== split[1] &&
    findWindow(model, split[0]) &&
    findWindow(model, split[1]) &&
    !resolvedPopped.includes(split[0]) &&
    !resolvedPopped.includes(split[1])
      ? split
      : null;
  // The single Tab stop: the active window's handle, else the first visible
  // window's (a popped window has no handle to land on).
  const rovingId = resolvedActive ?? edgeWindow(visibleModel, "first");

  // --- Element registries ---------------------------------------------------
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  const columnRefs = useRef(new Map<string, HTMLDivElement>());
  const handleRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocusRef = useRef<string | null>(null);
  // Set before an active change that must NOT auto-scroll the strip: popping a
  // window moves the active id to a neighbour so the roving Tab stop stays
  // real, but the strip's scroll position should hold (the window left for its
  // own browser window; jumping the strip is jarring). The reveal effect reads
  // and clears this.
  const skipRevealRef = useRef(false);

  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // --- Orientation -----------------------------------------------------------
  // "auto" watches the ROOT's width (parent-controlled — the scrollbar lives
  // inside the viewport, so switching orientation can't feed back into the
  // measurement). Before the first observer tick the strip renders horizontal.
  const [measuredNarrow, setMeasuredNarrow] = useState(false);
  useEffect(() => {
    if (orientation !== "auto") return;
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver((entries) => {
      // A root with no box (in a hidden tab panel, say) measures 0, which
      // would turn the strip vertical while nobody sees it: keep the
      // orientation until the root is shown.
      if (!hasBox(root)) return;
      const width = entries[0]?.contentRect.width ?? root.clientWidth;
      setMeasuredNarrow(width < verticalBelow);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [orientation, verticalBelow]);
  const vertical = orientation === "vertical" || (orientation === "auto" && measuredNarrow);
  // For stable callbacks (drop projection, squeeze) that must not re-bind
  // dnd-kit listeners or the ResizeObserver on an orientation flip.
  const verticalRef = useRef(vertical);
  verticalRef.current = vertical;

  // --- Windows per line of a vertical band ------------------------------------
  // A band holds as many windows side by side as keep each one at least
  // `windowMinWidth` wide; the rest wrap onto further lines of the same band
  // (the math is in layout.ts). The strip's own box gives both numbers: its
  // inline padding adds up to one gap, the same gap every window carries as
  // inline margin, and the rest of its width is the room the windows share.
  // Measured in a layout effect so a flip to vertical never paints the
  // unwrapped band first; the observer follows later container resizes. A
  // scrollbar that appears narrows the strip, which can only lower the count
  // and lengthen the strip, so the measurement settles.
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [measuredPerLine, setMeasuredPerLine] = useState(Number.POSITIVE_INFINITY);
  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!vertical || !strip) return;
    const measure = () => {
      const computed = getComputedStyle(strip);
      const gapPx =
        (Number.parseFloat(computed.paddingLeft) || 0) +
        (Number.parseFloat(computed.paddingRight) || 0);
      const next = windowsPerLine(strip.clientWidth - gapPx, windowMinWidth, gapPx);
      setMeasuredPerLine((prev) => (prev === next ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [vertical, windowMinWidth]);
  // The horizontal strip never wraps.
  const perLine = vertical ? measuredPerLine : Number.POSITIVE_INFINITY;
  // One window per line: the band's windows are stacked, so a drop's insertion
  // side follows the pointer's y, as on the horizontal strip.
  const stacked = vertical && perLine === 1;
  const stackedRef = useRef(stacked);
  stackedRef.current = stacked;

  // --- Column resize (in-flow gutters, one shared drag instance) -----------
  // Two per-axis stores (issue #31): widths belong to the horizontal layout,
  // band heights to the vertical one. Resizing a band while collapsed must
  // not clobber the column widths the user set before collapsing.
  const [widthOverrides, setWidthOverrides] = useState<Record<string, number>>({});
  const [heightOverrides, setHeightOverrides] = useState<Record<string, number>>({});
  const [resizingId, setResizingId] = useState<string | null>(null);
  const resizeStart = useRef<{
    columnId: string;
    start: number;
    min: number;
    controlled: boolean;
    /** Drag axis captured at press, so an orientation flip mid-drag (container
     *  resize during the gesture) can't scramble the delta. */
    vertical: boolean;
    onWidthChange?: (width: number) => void;
  } | null>(null);

  // Vertical band heights are capped to the root's height (issue #31): a
  // window must never be taller than the WindowArray itself.
  const [rootHeight, setRootHeight] = useState(0);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver((entries) => {
      setRootHeight(entries[0]?.contentRect.height ?? root.clientHeight);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  const maxBandHeight = rootHeight > 0 ? rootHeight : Number.POSITIVE_INFINITY;
  const maxBandHeightRef = useRef(maxBandHeight);
  maxBandHeightRef.current = maxBandHeight;

  // Viewport size + resolved gap (px) for viewport-proportioned `layout` modes.
  // Measured in a layout effect when `layout !== "none"` so columns paint at
  // their proportioned widths on first frame without flashing 480px.
  const [viewportMetrics, setViewportMetrics] = useState({ width: 0, height: 0, gap: 0 });
  // biome-ignore lint/correctness/useExhaustiveDependencies: `gap` is a trigger only — changing it updates the resolved CSS gap padding measured below.
  useLayoutEffect(() => {
    if (layout === "none") return;
    const viewport = viewportRef.current;
    const strip = stripRef.current;
    if (!viewport || !strip) return;
    const measure = () => {
      if (!hasBox(viewport)) return;
      const computed = getComputedStyle(strip);
      const gapPx = vertical
        ? (Number.parseFloat(computed.paddingLeft) || 0) +
          (Number.parseFloat(computed.paddingRight) || 0)
        : (Number.parseFloat(computed.paddingTop) || 0) +
          (Number.parseFloat(computed.paddingBottom) || 0);
      const width = viewport.clientWidth;
      const height = viewport.clientHeight;
      setViewportMetrics((prev) =>
        prev.width === width && prev.height === height && prev.gap === gapPx
          ? prev
          : { width, height, gap: gapPx },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [layout, vertical, gap]);

  // Switching layout modes clears manual gutter overrides so stale drags from
  // the previous mode don't shadow the newly chosen layout.
  const prevLayoutRef = useRef(layout);
  useEffect(() => {
    if (prevLayoutRef.current === layout) return;
    prevLayoutRef.current = layout;
    setWidthOverrides({});
    setHeightOverrides({});
  }, [layout]);

  const visibleColumnIds = useMemo(
    () =>
      columns
        .filter(
          (col) =>
            col.windows.some((w) => !resolvedPopped.includes(w.id)) || col.windows.length === 0,
        )
        .map((col) => col.props.id),
    [columns, resolvedPopped],
  );
  const activeColumnId = useMemo(() => {
    if (resolvedActive == null) return null;
    const pos = findWindow(visibleModel, resolvedActive);
    return pos ? (visibleModel.columns[pos.col]?.id ?? null) : null;
  }, [resolvedActive, visibleModel]);

  const layoutWidthFor = useCallback(
    (props: WindowArrayColumnProps, axis: "horizontal" | "vertical") => {
      if (layout === "none") return null;
      const index = visibleColumnIds.indexOf(props.id);
      if (index < 0) return null;
      const isActive = activeColumnId != null ? props.id === activeColumnId : index === 0;
      return layoutTrackSize(layout, {
        viewport: axis === "vertical" ? viewportMetrics.height : viewportMetrics.width,
        gap: viewportMetrics.gap,
        columnCount: visibleColumnIds.length,
        index,
        isActive,
        minSize: props.minWidth ?? columnMinWidth,
      });
    },
    [layout, visibleColumnIds, activeColumnId, viewportMetrics, columnMinWidth],
  );

  const columnWidth = useCallback(
    (props: WindowArrayColumnProps) =>
      widthOverrides[props.id] ??
      layoutWidthFor(props, "horizontal") ??
      props.width ??
      props.defaultWidth ??
      DEFAULT_COLUMN_WIDTH,
    [widthOverrides, layoutWidthFor],
  );

  /** Vertical main-axis size of a band: its own resized height when set,
   *  otherwise the layout's proportioned height (or the column's width value
   *  when `layout="none"`) — always capped to the container. */
  const bandHeight = useCallback(
    (props: WindowArrayColumnProps) =>
      Math.min(
        heightOverrides[props.id] ?? layoutWidthFor(props, "vertical") ?? columnWidth(props),
        maxBandHeight,
      ),
    [heightOverrides, layoutWidthFor, columnWidth, maxBandHeight],
  );

  const { onPointerDown: onGutterPointerDown } = usePointerDrag({
    onStart: (_origin, event) => {
      const columnId = (event.currentTarget as HTMLElement).dataset.resizeFor;
      const col = columns.find((c) => c.props.id === columnId);
      if (!columnId || !col) return;
      resizeStart.current = {
        columnId,
        start: verticalRef.current ? bandHeight(col.props) : columnWidth(col.props),
        min: col.props.minWidth ?? columnMinWidth,
        controlled: col.props.width !== undefined,
        vertical: verticalRef.current,
        onWidthChange: col.props.onWidthChange,
      };
      setResizingId(columnId);
    },
    onMove: (delta) => {
      const s = resizeStart.current;
      if (!s) return;
      if (s.vertical) {
        const next = Math.min(maxBandHeightRef.current, clampWidth(s.start + delta.dy, s.min));
        setHeightOverrides((prev) => ({ ...prev, [s.columnId]: next }));
        return;
      }
      const next = clampWidth(s.start + delta.dx, s.min);
      setWidthOverrides((prev) => ({ ...prev, [s.columnId]: next }));
    },
    onEnd: (delta) => {
      const s = resizeStart.current;
      resizeStart.current = null;
      setResizingId(null);
      if (!s) return;
      if (s.vertical) {
        // A band height is NOT a column width: don't fire onWidthChange and
        // don't touch the width store — expanding back restores the widths.
        const final = Math.min(maxBandHeightRef.current, clampWidth(s.start + delta.dy, s.min));
        setHeightOverrides((prev) => ({ ...prev, [s.columnId]: final }));
        return;
      }
      const final = clampWidth(s.start + delta.dx, s.min);
      s.onWidthChange?.(final);
      // Controlled columns take back over from the live override on settle.
      if (s.controlled) {
        setWidthOverrides(({ [s.columnId]: _drop, ...rest }) => rest);
      } else {
        setWidthOverrides((prev) => ({ ...prev, [s.columnId]: final }));
      }
    },
  });

  const resizeByKey = useCallback(
    (props: WindowArrayColumnProps, event: ReactKeyboardEvent<HTMLDivElement>) => {
      // The gutter follows the layout axis: Left/Right resize a column,
      // Up/Down resize a band in the vertical orientation.
      const grow = vertical ? "ArrowDown" : "ArrowRight";
      const shrink = vertical ? "ArrowUp" : "ArrowLeft";
      if (event.key !== grow && event.key !== shrink) return;
      // Leave modified arrows alone (Alt+Arrow is the column-switch hotkey).
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const step = event.shiftKey ? 24 : 8;
      const min = props.minWidth ?? columnMinWidth;
      if (vertical) {
        // Band heights live in their own store, capped to the container.
        const current = bandHeight(props);
        const next = Math.min(
          maxBandHeight,
          clampWidth(current + (event.key === grow ? step : -step), min),
        );
        if (next === current) return;
        setHeightOverrides((prev) => ({ ...prev, [props.id]: next }));
        return;
      }
      const current = columnWidth(props);
      const next = clampWidth(current + (event.key === grow ? step : -step), min);
      if (next === current) return;
      props.onWidthChange?.(next);
      if (props.width === undefined) {
        setWidthOverrides((prev) => ({ ...prev, [props.id]: next }));
      }
    },
    [columnMinWidth, columnWidth, bandHeight, maxBandHeight, vertical],
  );

  const resetWidth = useCallback(
    (props: WindowArrayColumnProps) => {
      if (verticalRef.current) {
        setHeightOverrides(({ [props.id]: _drop, ...rest }) => rest);
        return;
      }
      setWidthOverrides(({ [props.id]: _drop, ...rest }) => rest);
      props.onWidthChange?.(
        layoutWidthFor(props, "horizontal") ?? props.defaultWidth ?? DEFAULT_COLUMN_WIDTH,
      );
    },
    [layoutWidthFor],
  );

  // --- Row resize (cross-axis splitters between stacked windows in a column) -
  // Stored per column, keyed by window id, as positive relative weights
  // centered around 1 (so a newly added window defaults to weight 1 and takes
  // a fair 1/N share while existing windows keep their relative proportions).
  const [rowWeightOverrides, setRowWeightOverrides] = useState<
    Record<string, Record<string, number>>
  >({});
  const [resizingRowKey, setResizingRowKey] = useState<string | null>(null);
  const rowResizeStart = useRef<{
    columnId: string;
    index: number;
    lineWindowIds: string[];
    fullVisibleIds: string[];
    startLineFractions: number[];
    startColumnWeights: Record<string, number>;
    lineWeightSum: number;
    axisSize: number;
    minPx: number;
    controlled: boolean;
    vertical: boolean;
    onRowSizesChange?: (sizes: number[]) => void;
  } | null>(null);

  const measureCrossAxisSize = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return 0;
    const computed = getComputedStyle(strip);
    if (verticalRef.current) {
      return (
        strip.clientWidth -
        (Number.parseFloat(computed.paddingLeft) || 0) -
        (Number.parseFloat(computed.paddingRight) || 0)
      );
    }
    return (
      strip.clientHeight -
      (Number.parseFloat(computed.paddingTop) || 0) -
      (Number.parseFloat(computed.paddingBottom) || 0)
    );
  }, []);

  const columnWindowWeights = useCallback(
    (
      col: { props: WindowArrayColumnProps; windows: WindowArrayWindowProps[] },
      visible: WindowArrayWindowProps[],
    ) => {
      const overrides = rowWeightOverrides[col.props.id];
      const propSizes = col.props.rowSizes ?? col.props.defaultRowSizes;
      const weights: Record<string, number> = {};
      if (overrides) {
        for (const w of visible) {
          const val = overrides[w.id];
          weights[w.id] = typeof val === "number" && Number.isFinite(val) && val > 0 ? val : 1;
        }
        return weights;
      }
      if (propSizes && propSizes.length > 0) {
        const indexById = new Map<string, number>();
        col.windows.forEach((w, i) => {
          indexById.set(w.id, i);
        });
        const raw = visible.map((w) => {
          const idx = indexById.get(w.id) ?? -1;
          const val = idx >= 0 ? propSizes[idx] : undefined;
          return typeof val === "number" && Number.isFinite(val) && val > 0 ? val : 1;
        });
        const norm = normalizeRowSizes(visible.length, raw);
        visible.forEach((w, i) => {
          weights[w.id] = (norm[i] ?? 1 / visible.length) * visible.length;
        });
        return weights;
      }
      for (const w of visible) {
        weights[w.id] = 1;
      }
      return weights;
    },
    [rowWeightOverrides],
  );

  const { onPointerDown: onRowGutterPointerDown } = usePointerDrag({
    onStart: (_origin, event) => {
      const el = event.currentTarget as HTMLElement;
      const columnId = el.dataset.rowCol;
      const lineIndex = Number(el.dataset.rowLine);
      const index = Number(el.dataset.rowIndex);
      const col = columns.find((c) => c.props.id === columnId);
      if (!columnId || !col || !Number.isFinite(lineIndex) || !Number.isFinite(index)) return;
      const visible = col.windows.filter((w) => !resolvedPopped.includes(w.id));
      const counts = bandLines(visible.length, perLine);
      let offset = 0;
      for (let l = 0; l < lineIndex; l++) offset += counts[l] ?? 0;
      const count = counts[lineIndex] ?? 0;
      const lineWindows = visible.slice(offset, offset + count);
      if (index < 0 || index + 1 >= lineWindows.length) return;
      const startColumnWeights = columnWindowWeights(col, visible);
      const lineWeights = lineWindows.map((w) => startColumnWeights[w.id] ?? 1);
      const lineWeightSum = lineWeights.reduce((a, b) => a + b, 0) || lineWindows.length;
      const startLineFractions = normalizeRowSizes(lineWindows.length, lineWeights);
      const axisSize = measureCrossAxisSize();
      rowResizeStart.current = {
        columnId,
        index,
        lineWindowIds: lineWindows.map((w) => w.id),
        fullVisibleIds: visible.map((w) => w.id),
        startLineFractions,
        startColumnWeights,
        lineWeightSum,
        axisSize,
        minPx: verticalRef.current ? windowMinWidth : windowMinHeight,
        controlled: col.props.rowSizes !== undefined,
        vertical: verticalRef.current,
        onRowSizesChange: col.props.onRowSizesChange,
      };
      setResizingRowKey(`${columnId}:${lineIndex}:${index}`);
    },
    onMove: (delta) => {
      const s = rowResizeStart.current;
      if (!s || s.axisSize <= 0) return;
      const deltaPx = s.vertical ? delta.dx : delta.dy;
      const nextLine = resizeRowPair(
        s.startLineFractions,
        s.index,
        deltaPx / s.axisSize,
        s.minPx / s.axisSize,
      );
      const nextWeights: Record<string, number> = { ...s.startColumnWeights };
      s.lineWindowIds.forEach((id, j) => {
        nextWeights[id] = (nextLine[j] ?? 0) * s.lineWeightSum;
      });
      setRowWeightOverrides((prev) => ({ ...prev, [s.columnId]: nextWeights }));
    },
    onEnd: (delta) => {
      const s = rowResizeStart.current;
      rowResizeStart.current = null;
      setResizingRowKey(null);
      if (!s || s.axisSize <= 0) return;
      const deltaPx = s.vertical ? delta.dx : delta.dy;
      const finalLine = resizeRowPair(
        s.startLineFractions,
        s.index,
        deltaPx / s.axisSize,
        s.minPx / s.axisSize,
      );
      const finalWeights: Record<string, number> = { ...s.startColumnWeights };
      s.lineWindowIds.forEach((id, j) => {
        finalWeights[id] = (finalLine[j] ?? 0) * s.lineWeightSum;
      });
      const fullFractions = normalizeRowSizes(
        s.fullVisibleIds.length,
        s.fullVisibleIds.map((id) => finalWeights[id] ?? 1),
      );
      s.onRowSizesChange?.(fullFractions);
      if (s.controlled) {
        setRowWeightOverrides(({ [s.columnId]: _drop, ...rest }) => rest);
      } else {
        setRowWeightOverrides((prev) => ({ ...prev, [s.columnId]: finalWeights }));
      }
    },
  });

  const resizeRowByKey = useCallback(
    (
      col: { props: WindowArrayColumnProps; windows: WindowArrayWindowProps[] },
      visible: WindowArrayWindowProps[],
      lineWindowIds: string[],
      index: number,
      event: ReactKeyboardEvent<HTMLDivElement>,
    ) => {
      const grow = vertical ? "ArrowRight" : "ArrowDown";
      const shrink = vertical ? "ArrowLeft" : "ArrowUp";
      if (event.key !== grow && event.key !== shrink) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const axisSize = measureCrossAxisSize();
      if (axisSize <= 0) return;
      const stepPx = event.shiftKey ? 24 : 8;
      const deltaPx = event.key === grow ? stepPx : -stepPx;
      const minPx = vertical ? windowMinWidth : windowMinHeight;
      const currentWeights = columnWindowWeights(col, visible);
      const lineWeights = lineWindowIds.map((id) => currentWeights[id] ?? 1);
      const lineWeightSum = lineWeights.reduce((a, b) => a + b, 0) || lineWindowIds.length;
      const startFracs = normalizeRowSizes(lineWindowIds.length, lineWeights);
      const nextFracs = resizeRowPair(startFracs, index, deltaPx / axisSize, minPx / axisSize);
      if (nextFracs[index] === startFracs[index]) return;
      const nextWeights: Record<string, number> = { ...currentWeights };
      lineWindowIds.forEach((id, j) => {
        nextWeights[id] = (nextFracs[j] ?? 0) * lineWeightSum;
      });
      const fullFractions = normalizeRowSizes(
        visible.length,
        visible.map((w) => nextWeights[w.id] ?? 1),
      );
      col.props.onRowSizesChange?.(fullFractions);
      if (col.props.rowSizes === undefined) {
        setRowWeightOverrides((prev) => ({ ...prev, [col.props.id]: nextWeights }));
      }
    },
    [vertical, measureCrossAxisSize, windowMinWidth, windowMinHeight, columnWindowWeights],
  );

  const resetRowSizes = useCallback((colProps: WindowArrayColumnProps, visibleCount: number) => {
    setRowWeightOverrides(({ [colProps.id]: _drop, ...rest }) => rest);
    colProps.onRowSizesChange?.(normalizeRowSizes(visibleCount));
  }, []);

  // --- Drag-rearrange (dnd-kit core; Explorer precedent) --------------------
  const shared = useSfDnd();
  const regionId = useId();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const grabXRef = useRef(0);
  const [dropSlot, setDropSlot] = useState<DropSlot | null>(null);
  // dnd-kit arrives with the first strip that can drag (`onWindowMove`) or
  // take a host drop (a provider): issue #93. The strip renders the same
  // either way; the layer (WindowArrayDnd) binds to the elements it reports.
  const dnd = useLazyModule(loadWindowArrayDnd, onWindowMove != null || shared != null);
  const [dragNodes] = useState(() => new DragNodes());

  const computeDrop = useCallback(
    (e: DragMoveEvent | DragEndEvent, dragging: string): DropSlot | null => {
      if (!e.over) return null;
      const data = e.over.data.current as
        | { gapIndex?: number; columnId?: string; row?: number | null }
        | undefined;
      if (!data) return null;
      let slot: DropSlot | null = null;
      if (data.gapIndex != null) {
        slot = { kind: "column", index: data.gapIndex };
      } else if (data.columnId != null) {
        if (data.row == null) {
          // Empty column: the whole body is one insertion slot.
          slot = { kind: "cell", columnId: data.columnId, index: 0 };
        } else {
          const activator = e.activatorEvent as PointerEvent | null;
          if (activator == null) return null;
          const rect = e.over.rect;
          // Insertion side follows the stacking axis: pointer y against the
          // window's midline, or x when the stack runs sideways (vertical
          // orientation, unless its bands wrap to one window per line). Read
          // through the refs so this callback stays stable.
          const before =
            verticalRef.current && !stackedRef.current
              ? activator.clientX + e.delta.x < rect.left + rect.width / 2
              : activator.clientY + e.delta.y < rect.top + rect.height / 2;
          slot = {
            kind: "cell",
            columnId: data.columnId,
            index: before ? data.row : data.row + 1,
          };
        }
      }
      if (!slot) return null;
      // Null out no-op drops so no indicator appears for them.
      return projectMove(modelRef.current, dragging, slot) ? slot : null;
    },
    [],
  );

  const onDragStart = useCallback(
    (e: DragStartEvent) => {
      const id = String(e.active.id);
      // Where the pointer took the title bar, from the window's left edge: the
      // overlay starts on the window's box, so the ghost moves this far in to
      // stay under the pointer.
      const point = pointOf(e.activatorEvent);
      // (dnd-kit has not measured the window yet at this point, so read it.)
      const rect = handleRefs.current
        .get(id)
        ?.closest<HTMLElement>("[data-window-id]")
        ?.getBoundingClientRect();
      grabXRef.current = point && rect ? Math.max(0, point.x - rect.left) : 0;
      setDraggingId(id);
      setActive(id);
    },
    [setActive],
  );
  const onDragMove = useCallback(
    (e: DragMoveEvent) => {
      const next = draggingId ? computeDrop(e, draggingId) : null;
      // Bail out (same reference → no re-render) while the pointer stays
      // within one slot — the strip only re-renders when the indicator must
      // actually move.
      setDropSlot((prev) => (slotsEqual(prev, next) ? prev : next));
    },
    [draggingId, computeDrop],
  );
  const onDragEnd = useCallback(
    (e: DragEndEvent) => {
      const id = draggingId;
      setDraggingId(null);
      setDropSlot(null);
      if (!id) return;
      const slot = computeDrop(e, id);
      const move = slot ? projectMove(modelRef.current, id, slot) : null;
      if (move) {
        pendingFocusRef.current = id;
        onWindowMove?.(move);
      }
    },
    [draggingId, computeDrop, onWindowMove],
  );
  const onDragCancel = useCallback(() => {
    setDraggingId(null);
    setDropSlot(null);
  }, []);

  // --- Reveal math (shared by active auto-scroll, click-to-reveal, arrows) ---
  const computeReveal = useCallback((id: string) => {
    const viewport = viewportRef.current;
    const pos = findWindow(modelRef.current, id);
    const columnId = pos ? (modelRef.current.columns[pos.col]?.id ?? null) : null;
    const column = columnId ? columnRefs.current.get(columnId) : null;
    if (!viewport || !column) return null;
    const viewportRect = viewport.getBoundingClientRect();
    const vert = verticalRef.current;
    // A vertical band can wrap onto several lines, each as tall as the band:
    // reveal the active window's own line (the window fills its line track, so
    // with one line this is the band's box). A fullscreen or split window is
    // out of the grid; its band stands in for it.
    const windowEl = vert
      ? handleRefs.current.get(id)?.closest<HTMLElement>("[data-window-id]")
      : null;
    const inGrid =
      windowEl != null &&
      !windowEl.hasAttribute("data-fullscreen") &&
      !windowEl.hasAttribute("data-split");
    const columnRect = (inGrid ? windowEl : column).getBoundingClientRect();
    // The backdrop's previous sibling is always its leading gutter — measure
    // it so the gap stays in view at the aligned edge.
    const gapRect = column.previousElementSibling?.getBoundingClientRect();
    const gapPx = (vert ? gapRect?.height : gapRect?.width) ?? 0;
    const lead = vert
      ? columnRect.top - viewportRect.top + viewport.scrollTop
      : columnRect.left - viewportRect.left + viewport.scrollLeft;
    const size = vert ? columnRect.height : columnRect.width;
    const client = vert ? viewport.clientHeight : viewport.clientWidth;
    const scrollSize = vert ? viewport.scrollHeight : viewport.scrollWidth;
    const position = vert ? viewport.scrollTop : viewport.scrollLeft;
    // The gutter stays in view at the aligned edge while there is room for one
    // on both sides. A column or line too large for that gives its gaps up
    // first, and one larger than the viewport shows its leading edge: the
    // title bar is never the part that is cut.
    const pad = Math.max(0, Math.min(gapPx, (client - size) / 2));
    const startAligned = lead - pad;
    const endAligned = Math.min(lead + size + pad - client, startAligned);
    const maxScroll = Math.max(0, scrollSize - client);
    return { viewport, vert, position, startAligned, endAligned, maxScroll };
  }, []);

  /** Scroll `id` into full view (nearest edge). Pass `dir` to only scroll when
   *  `id` is partially hidden on that side. Returns true when a scroll started. */
  const revealWindow = useCallback(
    (id: string, dir?: "left" | "right"): boolean => {
      const r = computeReveal(id);
      if (!r) return false;
      let target: number | null = null;
      if (dir !== "right" && r.position > r.startAligned + 1) target = r.startAligned;
      else if (dir !== "left" && r.position < r.endAligned - 1) target = r.endAligned;
      if (target == null) return false;
      const clamped = Math.max(0, Math.min(r.maxScroll, Math.round(target)));
      if (Math.abs(clamped - r.position) <= 1) return false;
      r.viewport.scrollTo(r.vert ? { top: clamped } : { left: clamped });
      return true;
    },
    [computeReveal],
  );

  // --- Keyboard navigation on window handles --------------------------------
  const focusHandle = useCallback((id: string) => {
    handleRefs.current.get(id)?.focus();
  }, []);

  const onHandleKeyDown = useCallback(
    (id: string) => (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      const dirs: Record<string, NavDirection> = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
      };
      const visualDir = dirs[event.key];
      if (visualDir) {
        // Alt/Ctrl/Meta arrows are not ours (Alt+Arrow bubbles to the root
        // hotkey handler; the others are browser/OS combos).
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        // The model stays column-major in both orientations; in the vertical
        // (transposed) layout a visual arrow maps to the axis-swapped model
        // direction, so navigation and Shift+move follow what's on screen. A
        // band that wraps is walked line by line (`perLine`): Up/Down reach
        // the window above or below before they leave the band.
        const dir = vertical ? transposeDir(visualDir) : visualDir;
        if (event.shiftKey) {
          if (!onWindowMove) return;
          // Moves report full-array indices (the consumer's array still holds
          // any popped window); the step itself is counted among the windows
          // on the strip.
          const move = moveByKey(modelRef.current, id, dir, perLine, visibleModelRef.current);
          if (move) {
            pendingFocusRef.current = id;
            onWindowMove(move);
          }
        } else {
          // If the focused window is partially clipped in this scroll direction,
          // bring it fully into view first before advancing to its neighbour.
          if ((dir === "left" || dir === "right") && revealWindow(id, dir)) return;
          // Arrow navigation skips popped windows (no handle to land on).
          const next = neighbor(visibleModelRef.current, id, dir, perLine);
          if (next) {
            setActive(next);
            focusHandle(next);
          }
        }
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        const next = edgeWindow(visibleModelRef.current, event.key === "Home" ? "first" : "last");
        if (next) {
          setActive(next);
          focusHandle(next);
        }
      } else if (event.key === "Escape" && (resolvedFullscreen != null || resolvedSplit != null)) {
        event.preventDefault();
        if (resolvedFullscreen != null) setFullscreen(null);
        else setSplit(null);
      }
    },
    [
      onWindowMove,
      setActive,
      focusHandle,
      revealWindow,
      resolvedFullscreen,
      setFullscreen,
      resolvedSplit,
      setSplit,
      vertical,
      perLine,
    ],
  );

  // Escape exits fullscreen or the split from anywhere (container-scoped — no
  // body scroll lock; deliberately NOT `useFullscreen`, which overlays the
  // viewport). While the picker dialog is open its own Escape closes it; bail
  // so that keypress doesn't also exit an active overlay underneath.
  useEffect(() => {
    if (resolvedFullscreen == null && resolvedSplit == null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || splitPickerFor != null) return;
      if (resolvedFullscreen != null) setFullscreen(null);
      else setSplit(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [resolvedFullscreen, setFullscreen, resolvedSplit, setSplit, splitPickerFor]);

  // --- Focus / state upkeep when windows come and go ------------------------
  const prevModelRef = useRef(model);
  useEffect(() => {
    const prev = prevModelRef.current;
    prevModelRef.current = model;
    // Refocus a window after a rearrange re-render: reordering keyed siblings
    // moves the DOM node, and moving a focused element blurs it.
    const pending = pendingFocusRef.current;
    if (pending != null && findWindow(model, pending)) {
      pendingFocusRef.current = null;
      focusHandle(pending);
    }
    // The active window was removed: hand focus to its successor (a visible
    // one — a popped window has no handle to receive focus).
    if (active != null && !findWindow(model, active) && findWindow(prev, active)) {
      const next = successor(prev, active);
      const valid =
        next != null && findWindow(visibleModel, next) != null
          ? next
          : edgeWindow(visibleModel, "first");
      setActive(valid);
      // Only steal focus if the removal actually dropped it on <body>.
      if (valid != null && (document.activeElement === document.body || !document.activeElement)) {
        focusHandle(valid);
      }
    }
    if (fullscreen != null && !findWindow(model, fullscreen)) setFullscreen(null);
    // A vanished split member exits the split (no collapse to fullscreen).
    if (split != null && (!findWindow(model, split[0]) || !findWindow(model, split[1]))) {
      setSplit(null);
    }
    if (splitPickerFor != null && !findWindow(model, splitPickerFor)) setSplitPickerFor(null);
    // A vanished popped window drops out of the list (its PopOut unmounts and
    // the browser popup closes with it).
    if (popped.some((id) => !findWindow(model, id))) {
      setPopped(popped.filter((id) => findWindow(model, id) != null));
    }
  });

  // Track whether the active window is currently clipped at either edge so the
  // edge paddles stay enabled to finish scrolling it into full view even at the
  // strip's first or last column.
  const [activeClipped, setActiveClipped] = useState({ start: false, end: false });
  const syncActiveClipped = useCallback(() => {
    if (resolvedActive == null) {
      setActiveClipped((prev) => (prev.start || prev.end ? { start: false, end: false } : prev));
      return;
    }
    const r = computeReveal(resolvedActive);
    const start = r != null && r.position > r.startAligned + 1;
    const end = r != null && r.position < r.endAligned - 1;
    setActiveClipped((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, [resolvedActive, computeReveal]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.addEventListener("scroll", syncActiveClipped, { passive: true });
    return () => viewport.removeEventListener("scroll", syncActiveClipped);
  }, [syncActiveClipped]);

  // Auto-scroll the strip when the active window's column is (partly) out of
  // view: minimal reveal to the NEAREST EDGE (Niri-style), keeping the
  // column's gutter visible — never centering. Container-scoped on purpose —
  // scrollIntoView would also scroll the page. Smoothness comes from CSS
  // `scroll-behavior`; with `snap` on, both edge positions are exactly the
  // CSS snap positions (start on backdrops, end on windows, gap padding).
  // Axis follows the orientation (and re-reveals on an orientation flip).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `perLine`, `layout`, and `viewportMetrics` are triggers only — wrapping, switching layout mode, or resizing the viewport moves tracks, so the reveal runs again.
  useEffect(() => {
    if (resolvedActive == null) {
      syncActiveClipped();
      return;
    }
    // A pop-out moved the active id but must not scroll the strip.
    if (skipRevealRef.current) {
      skipRevealRef.current = false;
      syncActiveClipped();
      return;
    }
    // Defer to the next animation frame so any newly added column or resized
    // layout track has committed to the browser's scrollport and snap grid
    // before smooth scrolling begins.
    const raf = requestAnimationFrame(() => {
      revealWindow(resolvedActive);
      syncActiveClipped();
    });
    return () => cancelAnimationFrame(raf);
  }, [
    resolvedActive,
    vertical,
    perLine,
    layout,
    viewportMetrics.width,
    viewportMetrics.height,
    revealWindow,
    syncActiveClipped,
  ]);

  // Wheel scrolling is left to the browser: a plain wheel scrolls the window
  // body under the pointer (the strip's `overflow-x: auto` still lets Shift+wheel
  // scroll the strip horizontally natively). Keyboard nav and the paddle
  // `controls` scroll the strip programmatically via the effects above.

  // --- Near-fit overflow absorption ------------------------------------------
  // When the columns' natural extent along the scroll axis exceeds the
  // viewport by no more than SQUEEZE_MAX px (an "exactly full" layout off by a
  // rounding hair or a gap), the rendered size of the LAST column (the last
  // line of the last band, when vertical) is reduced by the overflow so no
  // scrollbar appears. State (widths, aria-valuenow) is untouched.
  const [squeeze, setSqueeze] = useState(0);
  const squeezeRef = useRef(0);
  squeezeRef.current = squeeze;
  const measureSqueeze = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    // scrollWidth/scrollHeight already reflect the currently applied squeeze —
    // add it back to recover the natural size, so the fixpoint is stable.
    const vert = verticalRef.current;
    const natural = (vert ? viewport.scrollHeight : viewport.scrollWidth) + squeezeRef.current;
    const overflow = natural - (vert ? viewport.clientHeight : viewport.clientWidth);
    const next = overflow > 0 && overflow <= SQUEEZE_MAX ? overflow : 0;
    setSqueeze((prev) => (prev === next ? prev : next));
  }, []);
  // Track widths and column count change through renders; container size
  // changes through the observer.
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentionally runs after every commit — any re-render may have changed the strip's natural width.
  useEffect(() => {
    measureSqueeze();
  });
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(measureSqueeze);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [measureSqueeze]);

  // --- Column switching (paddle controls + Alt+Arrow hotkeys) ---------------
  // With no active window, "next" starts at the strip's first window and
  // "previous" at its last; otherwise the neighbouring column, row clamped.
  // In a vertical band that wraps, the step is one line of the band, so a
  // paddle never passes over a window. Runs on the visible model: a popped
  // window has no cell to land on.
  const switchTarget = (dir: "left" | "right"): string | null =>
    resolvedActive == null
      ? edgeWindow(visibleModel, dir === "left" ? "last" : "first")
      : neighbor(visibleModel, resolvedActive, dir, perLine);

  const switchColumn = (dir: "left" | "right", focus: boolean) => {
    if (resolvedActive != null && revealWindow(resolvedActive, dir)) {
      if (focus) focusHandle(resolvedActive);
      return;
    }
    const next = switchTarget(dir);
    if (next == null) return;
    setActive(next);
    if (focus) focusHandle(next);
  };

  // The component binds no global shortcut of its own (issue #32) — it exposes
  // column switching and focus imperatively so the consumer's central hotkey
  // system drives it. Recreated each render to close over the live model.
  useImperativeHandle(apiRef, () => ({
    switchColumn: (direction) => switchColumn(direction === "prev" ? "left" : "right", true),
    focusActive: () => {
      const target = resolvedActive ?? edgeWindow(visibleModel, "first");
      if (target) focusHandle(target);
    },
  }));

  // Paddles rest invisible and fade in while the pointer is near their edge.
  // Tracked on the root so any pointer position inside the array counts — not
  // just hovering the button's own box. Only a pointer that can hover brings
  // them up: a finger near an edge is a swipe or a tap on a window, and on a
  // touch screen the paddles stay hidden (a keyboard still focuses them).
  const [nearEdges, setNearEdges] = useState({ start: false, end: false });
  const handleRootPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    onPointerMoveProp?.(event);
    if (!controls || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    // Proximity along the scroll axis: inline edges, or block edges when the
    // strip is vertical (paddles sit at the top/bottom there).
    const start = vertical
      ? event.clientY - rect.top < PADDLE_PROXIMITY
      : event.clientX - rect.left < PADDLE_PROXIMITY;
    const end = vertical
      ? rect.bottom - event.clientY < PADDLE_PROXIMITY
      : rect.right - event.clientX < PADDLE_PROXIMITY;
    // Bail on same values so pointer movement doesn't re-render the strip.
    setNearEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  };
  const handleRootPointerLeave = (event: React.PointerEvent<HTMLElement>) => {
    onPointerLeaveProp?.(event);
    setNearEdges((prev) => (prev.start || prev.end ? { start: false, end: false } : prev));
  };

  // --- Drop-indicator resolution --------------------------------------------
  const dropEdgeFor = (
    columnId: string,
    row: number,
    lastVisibleRow: number,
  ): "before" | "after" | null => {
    if (dropSlot?.kind !== "cell" || dropSlot.columnId !== columnId) return null;
    if (dropSlot.index === row) return "before";
    // Only the last VISIBLE window shows an "after" line: for every other slot
    // the next window's "before" line is the same boundary. Slot indices are
    // full-array, but a popped window past the last visible one renders no
    // cell to carry the line, so the check runs against the last visible row.
    if (dropSlot.index === row + 1 && row === lastVisibleRow) return "after";
    return null;
  };

  const allWindows = columns.flatMap((c) => c.windows);
  const draggingProps = draggingId ? allWindows.find((w) => w.id === draggingId) : undefined;

  // The shared provider renders one DragOverlay for every region, and computes
  // it from the active id during its own render (which runs before this one). So
  // the overlay reads the window list through a ref, not render-cycle state: the
  // list is stable during a drag, so a one-render-old value still finds the
  // dragged window.
  const allWindowsRef = useRef(allWindows);
  allWindowsRef.current = allWindows;

  const onStripExternalDrop = ({ active, over }: DragEndEvent) => {
    // Pick the public fields explicitly: the raw drop data also carries the
    // internal region-routing key, which must not leak into the payload.
    // Include each key only when present, so a consumer discriminating the
    // documented union by key presence ("gapIndex" in over) keeps working.
    const data = over?.data.current as
      | { columnId?: string; row?: number | null; gapIndex?: number }
      | undefined;
    onExternalDrop?.({
      active,
      over: data
        ? {
            ...(data.columnId !== undefined ? { columnId: data.columnId } : null),
            ...(data.row !== undefined ? { row: data.row } : null),
            ...(data.gapIndex !== undefined ? { gapIndex: data.gapIndex } : null),
          }
        : null,
    });
  };
  const renderWindowOverlay = (activeId: string): ReactNode => {
    const w = allWindowsRef.current.find((x) => x.id === activeId);
    return w ? <DragGhost title={w.title} grabX={grabXRef.current} /> : null;
  };

  // --- Split view -------------------------------------------------------------
  // With fewer than two windows there is nothing to pick, so no button.
  // Popped-out windows are in another browser window and can't fill a half.
  const splitCandidates = allWindows.filter((w) => !resolvedPopped.includes(w.id));
  const showSplitButton = splittable && splitCandidates.length >= 2;
  const splitSource =
    splitPickerFor != null ? allWindows.find((w) => w.id === splitPickerFor) : undefined;
  const confirmSplit = () => {
    if (splitPickerFor == null || splitChoice == null) return;
    if (!findWindow(model, splitPickerFor) || !findWindow(model, splitChoice)) return;
    if (resolvedPopped.includes(splitPickerFor) || resolvedPopped.includes(splitChoice)) return;
    setSplitPickerFor(null);
    if (resolvedFullscreen != null) setFullscreen(null);
    setSplit([splitPickerFor, splitChoice]);
    setActive(splitPickerFor);
  };

  const gapSize = toUnit(gap);

  // Flat strip grid: alternating gutter/column tracks (gutter i sits before
  // column i), fractional subrows so unequal stacks share the height exactly.
  // Windows are placed by grid-column/grid-row, NOT nested in column elements
  // — a rearrange only changes a keyed sibling's placement, so React keeps the
  // window's fiber and its content state survives the move. The dithered
  // "desk" the windows sit on is the strip's ::before (see the CSS).
  // All placements are computed here (main axis = track, cross axis = full
  // span or subrow range) and swap grid-column/grid-row when vertical. The
  // main-axis track numbers come from `bandTracks`: a vertical band that wraps
  // takes one track per line plus a spacer track between two lines, and its
  // backdrop spans them all.
  const gutterPlacement = (track: number): CSSProperties =>
    vertical ? { gridRow: track, gridColumn: "1 / -1" } : { gridColumn: track, gridRow: "1 / -1" };
  const backPlacement = (band: { start: number; span: number }): CSSProperties =>
    vertical
      ? { gridRow: `${band.start} / span ${band.span}`, gridColumn: "1 / -1" }
      : { gridColumn: `${band.start} / span ${band.span}`, gridRow: "1 / -1" };
  const windowPlacement = (
    mainTrack: number,
    track: { start: number; span: number },
  ): CSSProperties =>
    vertical
      ? { gridRow: mainTrack, gridColumn: `${track.start} / span ${track.span}` }
      : { gridColumn: mainTrack, gridRow: `${track.start} / span ${track.span}` };
  // A column whose windows are all popped out collapses away entirely — no
  // track and no gutter — so the strip tightens instead of leaving a gap where
  // the column was. A column the consumer rendered without windows is another
  // matter: it keeps its track, as the place to drop a window. Columns keep
  // their model index `mi` (for `WindowMove` / new-column drop targets, which
  // stay in full-array terms) but are laid out by their visible index `vci`.
  const visibleColumns = columns
    .map((col, mi) => ({
      col,
      mi,
      visible: col.windows.filter((w) => !resolvedPopped.includes(w.id)),
    }))
    .filter((c) => c.visible.length > 0 || c.col.windows.length === 0);
  const lastVisible =
    visibleColumns.length > 0 ? visibleColumns[visibleColumns.length - 1] : undefined;
  // Popped-out windows have left the strip, so the remaining windows in a column
  // share its full height: cross-axis track math and placement run on visible
  // windows, keyed by id, indexed by the column's visible position.
  // A vertical band wraps its windows onto lines of at most `perLine` (see
  // layout.ts); on the horizontal strip, and wherever a band's windows fit,
  // every band is one line and the grid is the plain gutter/column alternation.
  // Each line's cumulative breakpoints are merged into one minimal set of
  // fractional cross-axis tracks so every column can resize its stacked windows
  // independently without nesting or remounting windows.
  const placementById = new Map<string, CSSProperties>();
  const lineCounts = visibleColumns.map((c) => bandLines(c.visible.length, perLine));
  const tracks = bandTracks(lineCounts.map((lines) => lines.length));
  const lineEntries: {
    col: { props: WindowArrayColumnProps; windows: WindowArrayWindowProps[] };
    visible: WindowArrayWindowProps[];
    lineIndex: number;
    mainTrack: number;
    lineWindows: WindowArrayWindowProps[];
    fractions: number[];
  }[] = [];
  visibleColumns.forEach(({ col, visible }, vci) => {
    const first = tracks.bands[vci]?.start ?? vci * 2 + 2;
    const weights = columnWindowWeights(col, visible);
    const counts = lineCounts[vci] ?? [];
    let offset = 0;
    counts.forEach((count, lineIndex) => {
      const lineWindows = visible.slice(offset, offset + count);
      offset += count;
      const lineWeights = lineWindows.map((w) => weights[w.id] ?? 1);
      const fractions = normalizeRowSizes(lineWindows.length, lineWeights);
      lineEntries.push({
        col,
        visible,
        lineIndex,
        mainTrack: first + lineIndex * 2,
        lineWindows,
        fractions,
      });
    });
  });
  const cross = crossTracks(lineEntries.map((entry) => entry.fractions));
  const rowGutters: {
    key: string;
    col: { props: WindowArrayColumnProps; windows: WindowArrayWindowProps[] };
    visible: WindowArrayWindowProps[];
    lineIndex: number;
    lineWindowIds: string[];
    index: number;
    fractionBefore: number;
    placement: CSSProperties;
  }[] = [];
  lineEntries.forEach((entry, entryIdx) => {
    const spans = cross.spans[entryIdx] ?? [];
    const lineWindowIds = entry.lineWindows.map((w) => w.id);
    const resizable = entry.col.props.resizable ?? true;
    entry.lineWindows.forEach((w, i) => {
      const span = spans[i] ?? { start: 1, span: 1 };
      placementById.set(w.id, windowPlacement(entry.mainTrack, span));
      if (resizable && i + 1 < entry.lineWindows.length) {
        const nextSpan = spans[i + 1];
        if (nextSpan) {
          rowGutters.push({
            key: `${entry.col.props.id}:${entry.lineIndex}:${i}`,
            col: entry.col,
            visible: entry.visible,
            lineIndex: entry.lineIndex,
            lineWindowIds,
            index: i,
            fractionBefore: entry.fractions[i] ?? 0.5,
            placement: vertical
              ? { gridRow: entry.mainTrack, gridColumn: nextSpan.start }
              : { gridColumn: entry.mainTrack, gridRow: nextSpan.start },
          });
        }
      }
    });
  });
  // Vertical band heights come from their own store (seeded from the width,
  // capped to the container — issue #31); widths stay untouched while
  // collapsed so expanding back restores them. Every line of a wrapped band
  // has the band's height, with one gap between two lines (a spacer track:
  // the windows carry no block margin when vertical).
  const mainTracks: (number | null)[] = [null];
  visibleColumns.forEach(({ col }, vci) => {
    const size = vertical ? bandHeight(col.props) : columnWidth(col.props);
    const lines = lineCounts[vci]?.length ?? 1;
    for (let line = 0; line < lines; line++) {
      if (line > 0) mainTracks.push(null);
      mainTracks.push(size);
    }
    mainTracks.push(null);
  });
  if (squeeze > 0 && mainTracks.length > 1) {
    // The last sized track sits just before the trailing gutter.
    const last = mainTracks.length - 2;
    mainTracks[last] = Math.max(0, (mainTracks[last] ?? 0) - squeeze);
  }
  // Vertical orientation transposes the templates: column tracks become row
  // tracks and the fractional cross-axis tracks split the width instead of the height.
  const mainTemplate = mainTracks.map((w) => (w == null ? gapSize : `${w}px`)).join(" ");
  const crossTemplate = cross.weights.map((w) => `minmax(0, ${w.toFixed(6)}fr)`).join(" ");
  const stripStyle: CSSProperties | undefined = lastVisible
    ? vertical
      ? { gridTemplateRows: mainTemplate, gridTemplateColumns: crossTemplate }
      : { gridTemplateColumns: mainTemplate, gridTemplateRows: crossTemplate }
    : undefined;

  /** The drag layer's targets, in the order the strip renders them: each
   *  visible column's gutter and backdrop, the trailing gutter, the windows. */
  const dragTargets = (): WindowArrayDndTarget[] => {
    const targets: WindowArrayDndTarget[] = [];
    for (const { col, mi, visible } of visibleColumns) {
      targets.push({ kind: "gap", key: dragKey.gap(mi), index: mi });
      targets.push({
        kind: "column",
        key: dragKey.column(col.props.id),
        columnId: col.props.id,
        empty: visible.length === 0,
      });
    }
    if (lastVisible) {
      targets.push({ kind: "gap", key: dragKey.gap(columns.length), index: columns.length });
    }
    const anyOverlay = resolvedFullscreen != null || resolvedSplit != null;
    for (const col of columns) {
      col.windows.forEach((win, row) => {
        targets.push({
          kind: "window",
          key: dragKey.window(win.id),
          id: win.id,
          columnId: col.props.id,
          row,
          draggable: (win.movable ?? true) && onWindowMove != null && !anyOverlay,
        });
      });
    }
    return targets;
  };

  return (
    // A <section> with a consumer-supplied aria-label is a named region
    // landmark — document the label in API.md rather than defaulting one.
    // biome-ignore lint/a11y/noStaticElementInteractions: onKeyDown only forwards the consumer's handler and the pointer handlers only track paddle proximity; the section itself is not interactive.
    <section
      {...rest}
      ref={setRefs}
      className={cx(styles.root, className)}
      style={curveStyle(curve, {
        "--sf-wa-gap": gapSize,
        "--sf-wa-elevation": `var(--sf-elevation-${elevation})`,
        ...style,
      } as CSSProperties)}
      data-orientation={vertical ? "vertical" : "horizontal"}
      data-layout={layout !== "none" ? layout : undefined}
      data-stacked={stacked ? "" : undefined}
      data-has-fullscreen={resolvedFullscreen != null ? "" : undefined}
      data-has-split={resolvedSplit != null ? "" : undefined}
      data-snap={snap ? "" : undefined}
      data-controls={controls ? "" : undefined}
      data-interacting={
        draggingId != null || resizingId != null || resizingRowKey != null ? "" : undefined
      }
      data-dragging-window={draggingId != null ? "" : undefined}
      onKeyDown={onKeyDownProp}
      onPointerMove={handleRootPointerMove}
      onPointerLeave={handleRootPointerLeave}
    >
      {(() => {
        const strip = (
          <div ref={viewportRef} className={styles.viewport}>
            <div ref={stripRef} className={styles.strip} style={stripStyle}>
              {visibleColumns.map(({ col, mi, visible }, vci) => {
                const before = vci > 0 ? visibleColumns[vci - 1] : undefined;
                const band = tracks.bands[vci] ?? {
                  gutter: vci * 2 + 1,
                  start: vci * 2 + 2,
                  span: 1,
                };
                return (
                  <Fragment key={col.props.id}>
                    <GutterView
                      // Drop index is the model position (full-array terms); the
                      // grid slot is the visible position, so collapsed columns
                      // leave no gutter.
                      index={mi}
                      placement={gutterPlacement(band.gutter)}
                      vertical={vertical}
                      leftColumn={before ? before.col.props : null}
                      width={
                        before
                          ? vertical
                            ? bandHeight(before.col.props)
                            : columnWidth(before.col.props)
                          : 0
                      }
                      minWidth={before ? (before.col.props.minWidth ?? columnMinWidth) : 0}
                      resizing={before != null && resizingId === before.col.props.id}
                      dropActive={dropSlot?.kind === "column" && dropSlot.index === mi}
                      onPointerDown={onGutterPointerDown}
                      onKeyDown={resizeByKey}
                      onReset={resetWidth}
                      dragNodes={dragNodes}
                    />
                    <ColumnBackdrop
                      col={col.props}
                      windowCount={visible.length}
                      dropActive={
                        visible.length === 0 &&
                        dropSlot?.kind === "cell" &&
                        dropSlot.columnId === col.props.id
                      }
                      placement={backPlacement(band)}
                      registerColumn={columnRefs.current}
                      dragNodes={dragNodes}
                    />
                    {/* Snap edges for the further lines of a wrapped band: the
                        backdrop gives the band one start edge, at its first
                        line. */}
                    {snap &&
                      (lineCounts[vci] ?? []).slice(1).map((_, i) => (
                        <div
                          // biome-ignore lint/suspicious/noArrayIndexKey: a line has no identity but its place in the band.
                          key={`line-${i + 1}`}
                          aria-hidden="true"
                          className={styles.lineBack}
                          style={gutterPlacement(band.start + (i + 1) * 2)}
                        />
                      ))}
                  </Fragment>
                );
              })}
              {lastVisible && (
                <GutterView
                  index={columns.length}
                  placement={gutterPlacement(tracks.end)}
                  vertical={vertical}
                  leftColumn={lastVisible.col.props}
                  width={
                    vertical
                      ? bandHeight(lastVisible.col.props)
                      : columnWidth(lastVisible.col.props)
                  }
                  minWidth={lastVisible.col.props.minWidth ?? columnMinWidth}
                  resizing={resizingId === lastVisible.col.props.id}
                  dropActive={dropSlot?.kind === "column" && dropSlot.index === columns.length}
                  onPointerDown={onGutterPointerDown}
                  onKeyDown={resizeByKey}
                  onReset={resetWidth}
                  dragNodes={dragNodes}
                />
              )}
              {/* One flat keyed list for every window on the strip — the single
                stable parent that makes cross-column moves state-preserving.
                Do NOT nest these under per-column elements or fragments. */}
              {columns.flatMap((col) => {
                // Full-array row of the column's last visible window (-1 when
                // all are popped), for the "after" drop-line check.
                let lastVisibleRow = -1;
                col.windows.forEach((w, i) => {
                  if (!resolvedPopped.includes(w.id)) lastVisibleRow = i;
                });
                return col.windows.map((win, row) => (
                  <WindowView
                    key={win.id}
                    dragNodes={dragNodes}
                    dragReady={dnd != null}
                    win={win}
                    surface={surface}
                    columnId={col.props.id}
                    placement={placementById.get(win.id)}
                    active={resolvedActive === win.id}
                    fullscreen={resolvedFullscreen === win.id}
                    split={
                      resolvedSplit == null
                        ? null
                        : resolvedSplit[0] === win.id
                          ? "1"
                          : resolvedSplit[1] === win.id
                            ? "2"
                            : null
                    }
                    anyOverlay={resolvedFullscreen != null || resolvedSplit != null}
                    rovingTab={rovingId === win.id}
                    dragging={draggingId === win.id}
                    dropEdge={dropEdgeFor(col.props.id, row, lastVisibleRow)}
                    moveEnabled={(win.movable ?? true) && onWindowMove != null}
                    onActivate={() => {
                      // Clicking a window or its chrome activates it and scrolls
                      // it into full view if it is partially covered (a no-op
                      // when already fully visible).
                      if (resolvedActive !== win.id) {
                        setActive(win.id);
                      } else {
                        revealWindow(win.id);
                      }
                    }}
                    onToggleFullscreen={() => {
                      setActive(win.id);
                      if (resolvedSplit != null) setSplit(null);
                      setFullscreen(resolvedFullscreen === win.id ? null : win.id);
                    }}
                    showSplitButton={showSplitButton}
                    onSplitButton={() => {
                      if (
                        resolvedSplit != null &&
                        (resolvedSplit[0] === win.id || resolvedSplit[1] === win.id)
                      ) {
                        setSplit(null);
                      } else {
                        setSplitChoice(null);
                        setSplitPickerFor(win.id);
                      }
                    }}
                    popped={resolvedPopped.includes(win.id)}
                    showPopOutButton={popOutable}
                    pip={popOutPip}
                    onPopOutChange={(open) => {
                      if (open) {
                        if (fullscreen === win.id) setFullscreen(null);
                        if (split != null && (split[0] === win.id || split[1] === win.id)) {
                          setSplit(null);
                        }
                        // The window leaves the strip: hand active focus to a
                        // visible neighbour so the roving Tab stop stays real,
                        // but hold the strip's scroll position (no reveal jump).
                        if (resolvedActive === win.id) {
                          skipRevealRef.current = true;
                          const next = successor(visibleModel, win.id);
                          setActive(next ?? edgeWindow(visibleModel, "first"));
                        }
                        if (!resolvedPopped.includes(win.id)) {
                          setPopped([...resolvedPopped, win.id]);
                        }
                      } else if (resolvedPopped.includes(win.id)) {
                        // Coming back: focus and activate the returning window.
                        pendingFocusRef.current = win.id;
                        setActive(win.id);
                        setPopped(resolvedPopped.filter((p) => p !== win.id));
                      }
                    }}
                    onKeyDown={onHandleKeyDown(win.id)}
                    registerHandle={handleRefs.current}
                  />
                ));
              })}
              {/* Cross-axis resize splitters between stacked windows inside each
                  column (or side-by-side windows on a line when vertical).
                  Rendered after column gutters and windows so column gutters
                  remain first in separator order and splitters paint cleanly
                  in the gap between windows. */}
              {rowGutters.map((rg) => (
                <RowGutterView
                  key={rg.key}
                  columnId={rg.col.props.id}
                  lineIndex={rg.lineIndex}
                  index={rg.index}
                  vertical={vertical}
                  placement={rg.placement}
                  fractionBefore={rg.fractionBefore}
                  resizing={resizingRowKey === rg.key}
                  onPointerDown={onRowGutterPointerDown}
                  onKeyDown={(event) =>
                    resizeRowByKey(rg.col, rg.visible, rg.lineWindowIds, rg.index, event)
                  }
                  onReset={() => resetRowSizes(rg.col.props, rg.visible.length)}
                />
              ))}
            </div>
          </div>
        );
        // The drag layer follows the strip and wraps none of it, so no window
        // remounts when it arrives (under a shared provider it adds no
        // DndContext of its own).
        return (
          <>
            {strip}
            {dnd ? (
              <dnd.WindowArrayDnd
                regionId={regionId}
                targets={dragTargets()}
                nodes={dragNodes}
                onDragStart={onDragStart}
                onDragMove={onDragMove}
                onDragEnd={onDragEnd}
                onDragCancel={onDragCancel}
                onExternalDrop={onStripExternalDrop}
                renderOverlay={renderWindowOverlay}
                overlay={
                  draggingProps ? (
                    <DragGhost title={draggingProps.title} grabX={grabXRef.current} />
                  ) : null
                }
              />
            ) : null}
          </>
        );
      })()}
      {controls && resolvedFullscreen == null && resolvedSplit == null && columns.length > 0 && (
        <>
          <button
            type="button"
            aria-label="Previous column"
            className={`${styles.pager} ${hitArea.both}`}
            data-side="start"
            data-visible={nearEdges.start ? "" : undefined}
            disabled={switchTarget("left") == null && !activeClipped.start}
            onClick={() => switchColumn("left", false)}
          >
            {vertical ? (
              <Glyph slot="chevronUp" fallback={ChevronUp} size={CHROME_ICON_SIZE} />
            ) : (
              <Glyph slot="chevronLeft" fallback={ChevronLeft} size={CHROME_ICON_SIZE} />
            )}
          </button>
          <button
            type="button"
            aria-label="Next column"
            className={`${styles.pager} ${hitArea.both}`}
            data-side="end"
            data-visible={nearEdges.end ? "" : undefined}
            disabled={switchTarget("right") == null && !activeClipped.end}
            onClick={() => switchColumn("right", false)}
          >
            {vertical ? (
              <Glyph slot="chevronDown" fallback={ChevronDown} size={CHROME_ICON_SIZE} />
            ) : (
              <Glyph slot="chevronRight" fallback={ChevronRight} size={CHROME_ICON_SIZE} />
            )}
          </button>
        </>
      )}
      {splittable && (
        // The picker dialog behind the split button. Portaled to the body, so
        // nothing inside `.root` gains a containing block (see the CSS header).
        <Dialog.Root
          open={splitPickerFor != null}
          onOpenChange={(open) => {
            if (!open) setSplitPickerFor(null);
          }}
        >
          <Dialog.Portal>
            <Dialog.Backdrop />
            <Dialog.Popup>
              <Dialog.Title>Split view</Dialog.Title>
              <Dialog.Description>
                {splitSource?.title} fills the first half. Pick the window for the second half.
              </Dialog.Description>
              <RadioTable
                aria-label="Second window"
                value={splitChoice}
                onValueChange={(value) => setSplitChoice(String(value))}
              >
                {splitCandidates
                  .filter((w) => w.id !== splitPickerFor)
                  .map((w) => (
                    <RadioTable.Option key={w.id} value={w.id} label={w.title} />
                  ))}
              </RadioTable>
              <div className={styles.splitDialogFooter}>
                <Dialog.Close render={<Button variant="secondary">Cancel</Button>} />
                <Button disabled={splitChoice == null} onClick={confirmSplit}>
                  Split
                </Button>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </section>
  );
});

// --- Internal views ----------------------------------------------------------

interface ColumnBackdropProps {
  col: WindowArrayColumnProps;
  windowCount: number;
  /** A dragged window is over this empty column and would land in it. */
  dropActive: boolean;
  placement: CSSProperties;
  registerColumn: Map<string, HTMLDivElement>;
  /** Where the backdrop reports its element to the drag layer. */
  dragNodes: DragNodes;
}

/** Invisible grid item spanning a column's full track under its windows. It
 *  carries the consumer's Column props, is the measuring target for
 *  auto-scroll, and is the drop target for an empty column (occupied columns
 *  defer to their windows' droppables). The windows themselves are NOT its
 *  children. */
function ColumnBackdrop({
  col,
  windowCount,
  dropActive,
  placement,
  registerColumn,
  dragNodes,
}: ColumnBackdropProps) {
  const {
    id,
    width: _width,
    defaultWidth: _defaultWidth,
    onWidthChange: _onWidthChange,
    minWidth: _minWidth,
    rowSizes: _rowSizes,
    defaultRowSizes: _defaultRowSizes,
    onRowSizesChange: _onRowSizesChange,
    resizable: _resizable,
    className,
    style,
    children: _children,
    ...rest
  } = col;
  return (
    <div
      {...rest}
      ref={(el) => {
        // The drag layer's droppable for an empty column binds to it.
        dragNodes.attach(dragKey.column(id), el);
        if (el) registerColumn.set(id, el);
        else registerColumn.delete(id);
      }}
      data-column-id={id}
      data-empty={windowCount === 0 ? "" : undefined}
      data-drop-active={dropActive ? "" : undefined}
      className={cx(styles.columnBack, className)}
      style={{ ...placement, ...style }}
    />
  );
}

interface GutterViewProps {
  index: number;
  placement: CSSProperties;
  /** Layout axis — flips the separator's aria-orientation and resize cursor. */
  vertical: boolean;
  /** The column this gutter resizes (its leading neighbour); null for the
   *  leading gutter, which is drop-only. */
  leftColumn: WindowArrayColumnProps | null;
  width: number;
  minWidth: number;
  resizing: boolean;
  dropActive: boolean;
  onPointerDown: (event: React.PointerEvent) => void;
  onKeyDown: (col: WindowArrayColumnProps, event: ReactKeyboardEvent<HTMLDivElement>) => void;
  onReset: (col: WindowArrayColumnProps) => void;
  /** Where the gutter reports its element to the drag layer. */
  dragNodes: DragNodes;
}

function GutterView({
  index,
  placement,
  vertical,
  leftColumn,
  width,
  minWidth,
  resizing,
  dropActive,
  onPointerDown,
  onKeyDown,
  onReset,
  dragNodes,
}: GutterViewProps) {
  // The drag layer's droppable for this gap binds to the gutter.
  const setNodeRef = useCallback(
    (el: HTMLDivElement | null) => dragNodes.attach(dragKey.gap(index), el),
    [dragNodes, index],
  );
  const resizable = leftColumn != null && (leftColumn.resizable ?? true);
  if (!resizable) {
    return (
      <div
        ref={setNodeRef}
        aria-hidden="true"
        className={`${styles.gutter} ${hitArea.handle}`}
        style={placement}
        data-drop-active={dropActive ? "" : undefined}
      />
    );
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: a focusable, draggable resize grip is not an <hr>
    <div
      ref={setNodeRef}
      role="separator"
      // A separator's aria-orientation names the line's own axis: a horizontal
      // line (vertical strip) is "horizontal", resized with Up/Down.
      aria-orientation={vertical ? "horizontal" : "vertical"}
      aria-label="Resize column"
      aria-valuenow={Math.round(width)}
      aria-valuemin={minWidth}
      tabIndex={0}
      className={`${styles.gutter} ${hitArea.handle}`}
      style={placement}
      data-resizable=""
      data-resize-for={leftColumn.id}
      data-dragging={resizing ? "" : undefined}
      data-drop-active={dropActive ? "" : undefined}
      onPointerDown={onPointerDown}
      onKeyDown={(event) => onKeyDown(leftColumn, event)}
      onDoubleClick={() => onReset(leftColumn)}
    />
  );
}

interface RowGutterViewProps {
  columnId: string;
  lineIndex: number;
  index: number;
  vertical: boolean;
  placement: CSSProperties;
  fractionBefore: number;
  resizing: boolean;
  onPointerDown: (event: React.PointerEvent) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
  onReset: () => void;
}

function RowGutterView({
  columnId,
  lineIndex,
  index,
  vertical,
  placement,
  fractionBefore,
  resizing,
  onPointerDown,
  onKeyDown,
  onReset,
}: RowGutterViewProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a focusable, draggable resize grip is not an <hr>
    <div
      role="separator"
      // A horizontal line (between stacked windows in a column) is "horizontal",
      // resized with Up/Down; in a vertical band the divider between side-by-side
      // windows is "vertical", resized with Left/Right.
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-label="Resize window"
      aria-valuenow={Math.round(fractionBefore * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      className={`${styles.rowGutter} ${hitArea.handle}`}
      style={placement}
      data-row-col={columnId}
      data-row-line={lineIndex}
      data-row-index={index}
      data-dragging={resizing ? "" : undefined}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={onReset}
    />
  );
}

interface WindowViewProps {
  win: WindowArrayWindowProps;
  surface: ControlSurface;
  columnId: string;
  /** Where the window reports its element to the drag layer and its handle
   *  finds the activator listeners. */
  dragNodes: DragNodes;
  /** The drag layer has loaded (a move by drag can start). */
  dragReady: boolean;
  /** Grid placement among the column's *visible* windows; absent while popped
   *  (a popped window renders only its browser-window portal, not a cell). */
  placement: CSSProperties | undefined;
  active: boolean;
  fullscreen: boolean;
  /** Which half this window fills while the strip is split, else null. */
  split: "1" | "2" | null;
  /** A fullscreen window or a split pair is showing — dragging is off. */
  anyOverlay: boolean;
  rovingTab: boolean;
  dragging: boolean;
  dropEdge: "before" | "after" | null;
  moveEnabled: boolean;
  onActivate: () => void;
  onToggleFullscreen: () => void;
  showSplitButton: boolean;
  onSplitButton: () => void;
  /** This window's content is showing in a separate browser window. */
  popped: boolean;
  showPopOutButton: boolean;
  /** Prefer a chromeless Picture-in-Picture window for the pop-out. */
  pip: boolean;
  /** Requested pop-out state change (button, restore, popup closed/blocked). */
  onPopOutChange: (open: boolean) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
  registerHandle: Map<string, HTMLButtonElement>;
}

function WindowView({
  win,
  surface,
  columnId,
  dragNodes,
  dragReady,
  placement,
  active,
  fullscreen,
  split,
  anyOverlay,
  rovingTab,
  dragging,
  dropEdge,
  moveEnabled,
  onActivate,
  onToggleFullscreen,
  showSplitButton,
  onSplitButton,
  popped,
  showPopOutButton,
  pip,
  onPopOutChange,
  onKeyDown,
  registerHandle,
}: WindowViewProps) {
  const {
    id,
    title,
    onClose,
    maximizable = true,
    movable: _movable,
    actions,
    className,
    style,
    children,
    ...rest
  } = win;
  const titleId = useId();
  // A drag can start once the layer has loaded; until then, and whenever
  // dragging is off, the handle forwards to no listener.
  const dragEnabled = moveEnabled && !anyOverlay && dragReady;
  const dragNodeKey = dragKey.window(id);
  const forwardToDrag = (eventName: string) => (event: unknown) =>
    dragNodes.dispatch(dragNodeKey, eventName, event);
  const sectionRef = useRef<HTMLElement | null>(null);
  // The popup opens roughly over the window it came from: the rect is
  // measured in the pop-out button's click (before the state flip commits),
  // so the PopOut's open effect reads a fresh value.
  const popRectRef = useRef<PopOutRect | undefined>(undefined);
  const popWinRef = useRef<Window | null>(null);
  const measurePopRect = () => {
    const el = sectionRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    popRectRef.current = {
      left: r.left,
      top: r.top,
      width: Math.max(r.width, 320),
      height: Math.max(r.height, 240),
    };
  };

  // The chrome buttons after the title. Split and fullscreen only make sense in
  // the strip, so they drop out once popped; the pop-out button, any custom
  // actions, and close travel into the popped window's title bar too.
  const actionButtons = (
    <div
      className={styles.actions}
      onPointerDown={(event) => {
        // Buttons never start a drag (Dialog.Actions pattern).
        event.stopPropagation();
      }}
    >
      {actions}
      {popped && <PopOutMaximizeButton />}
      {showPopOutButton && (
        <button
          type="button"
          aria-label={popped ? "Bring the window back" : "Open in a separate window"}
          aria-pressed={popped}
          className={`${styles.iconButton} ${hitArea.block}`}
          onClick={() => {
            if (!popped) measurePopRect();
            onPopOutChange(!popped);
          }}
        >
          {popped ? (
            <Glyph slot="popIn" fallback={PopIn} size={CHROME_ICON_SIZE} />
          ) : (
            <Glyph slot="popOut" fallback={ExternalLink} size={CHROME_ICON_SIZE} />
          )}
        </button>
      )}
      {showSplitButton && !popped && (
        <button
          type="button"
          aria-label={split != null ? "Exit split view" : "Split view"}
          aria-pressed={split != null}
          className={`${styles.iconButton} ${hitArea.block}`}
          onClick={onSplitButton}
        >
          <Glyph slot="split" fallback={Split} size={CHROME_ICON_SIZE} />
        </button>
      )}
      {maximizable && split == null && !popped && (
        <button
          type="button"
          aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          aria-pressed={fullscreen}
          className={`${styles.iconButton} ${hitArea.block}`}
          onClick={onToggleFullscreen}
        >
          {fullscreen ? (
            <Glyph slot="collapse" fallback={Collapse} size={CHROME_ICON_SIZE} />
          ) : (
            <Glyph slot="expand" fallback={Expand} size={CHROME_ICON_SIZE} />
          )}
        </button>
      )}
      {onClose && (
        <button
          type="button"
          aria-label="Close"
          className={`${styles.iconButton} ${hitArea.block}`}
          onClick={onClose}
        >
          <Glyph slot="close" fallback={X} size={CHROME_ICON_SIZE} />
        </button>
      )}
    </div>
  );

  // Popped out: nothing occupies the strip. The content and its chrome render
  // in the separate browser window; closing it (or the return button) pops the
  // window back into the strip.
  if (popped) {
    return (
      <PopOut
        open
        onOpenChange={(next) => {
          if (!next) onPopOutChange(false);
        }}
        title={typeof title === "string" ? title : id}
        name={`sf-popout-${id}`}
        rect={popRectRef.current}
        pip={pip}
        windowRef={popWinRef}
        // The title bar below carries the maximize toggle; no corner button.
        maximizable={false}
      >
        {/* biome-ignore lint/a11y/useSemanticElements: same "group" rationale as the in-strip window. */}
        <section role="group" aria-labelledby={titleId} className={styles.poppedWindow}>
          <header className={cx(styles.titlebar, surfaceClass[surface])}>
            {/* Not the draggable handle button (a lone window doesn't drag), so
                a plain element that still centres and ellipsizes the title. */}
            <div id={titleId} className={styles.poppedTitle}>
              <span>{title}</span>
            </div>
            {actionButtons}
          </header>
          <div className={styles.body}>{children}</div>
        </section>
      </PopOut>
    );
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: a window holds arbitrary interactive content — "group" labelled by its title fits; <fieldset> does not.
    <section
      {...rest}
      ref={(el) => {
        // The drag layer's draggable and droppable for this window bind to it.
        dragNodes.attach(dragNodeKey, el);
        sectionRef.current = el;
      }}
      role="group"
      aria-labelledby={titleId}
      data-window-id={id}
      data-column-id={columnId}
      className={cx(styles.window, className)}
      style={{ ...placement, ...style }}
      data-active={active ? "" : undefined}
      data-fullscreen={fullscreen ? "" : undefined}
      data-split={split ?? undefined}
      data-dragging={dragging ? "" : undefined}
      data-drop-edge={dropEdge ?? undefined}
      onPointerDownCapture={onActivate}
    >
      <header
        className={cx(styles.titlebar, surfaceClass[surface])}
        data-movable={dragEnabled ? "" : undefined}
      >
        {/* The handle button is the window's single roving Tab stop: its text
            is the accessible name, arrows navigate, Shift+arrows move, and the
            dnd-kit pointer listeners (from the drag layer) make it the drag
            grip. */}
        <button
          // dnd-kit's pointer, mouse and touch sensors start from these.
          onPointerDown={dragEnabled ? forwardToDrag("onPointerDown") : undefined}
          onMouseDown={dragEnabled ? forwardToDrag("onMouseDown") : undefined}
          onTouchStart={dragEnabled ? forwardToDrag("onTouchStart") : undefined}
          type="button"
          id={titleId}
          ref={(el) => {
            if (el) registerHandle.set(id, el);
            else registerHandle.delete(id);
          }}
          className={styles.handle}
          tabIndex={rovingTab ? 0 : -1}
          onClick={onActivate}
          onKeyDown={onKeyDown}
        >
          {title}
        </button>
        {actionButtons}
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}

/** The popped title bar's maximize toggle. Only a chromeless Picture-in-Picture
 *  window needs one (a `window.open` popup has the OS control), so it renders
 *  nothing otherwise. Lives inside the PopOut, where the click counts as the
 *  user gesture the browser wants for `resizeTo`. */
function PopOutMaximizeButton() {
  const popWindow = usePopOutWindow();
  if (!popWindow?.pip) return null;
  return (
    <button
      type="button"
      aria-label={popWindow.maximized ? "Restore window size" : "Maximize window"}
      aria-pressed={popWindow.maximized}
      className={`${styles.iconButton} ${hitArea.block}`}
      onClick={popWindow.toggleMaximize}
    >
      {popWindow.maximized ? (
        <Glyph slot="collapse" fallback={Collapse} size={CHROME_ICON_SIZE} />
      ) : (
        <Glyph slot="expand" fallback={Expand} size={CHROME_ICON_SIZE} />
      )}
    </button>
  );
}

// --- WindowButton -------------------------------------------------------------

export interface WindowArrayWindowButtonProps extends ComponentPropsWithoutRef<"button"> {}

/** A title-bar icon button sharing the window chrome's exact styling (the
 *  ✕ / fullscreen look) — for the `Window` `actions` slot, so custom actions
 *  match the built-in pair (issue #26). The actions row already swallows
 *  pointer-down, so these never start a window drag. Give it an `aria-label`;
 *  the content should be a 16px line-set icon like the built-ins. */
const WindowButton = forwardRef<HTMLButtonElement, WindowArrayWindowButtonProps>(
  function WindowArrayWindowButton({ className, type, ...rest }, ref) {
    return (
      <button
        {...rest}
        ref={ref}
        type={type ?? "button"}
        className={cx(styles.iconButton, hitArea.block, className)}
      />
    );
  },
);

export const WindowArray = Object.assign(Root, { Column, Window, WindowButton });

/** The title bar shown under the pointer while a window is dragged. The
 *  overlay starts on the window's box; the ghost moves in to where the pointer
 *  took the bar, less a unit, so the pointer rests on its leading part. */
function DragGhost({ title, grabX }: { title: ReactNode; grabX: number }) {
  return (
    <div
      className={styles.dragGhost}
      style={{ "--sf-window-array-grab-x": `${grabX}px` } as CSSProperties}
    >
      {title}
    </div>
  );
}

/** The viewport point of a drag's activating pointer or touch event. */
function pointOf(event: Event | null): { x: number; y: number } | null {
  if (!event) return null;
  if ("touches" in event) {
    const t = (event as TouchEvent).touches[0] ?? (event as TouchEvent).changedTouches[0];
    return t ? { x: t.clientX, y: t.clientY } : null;
  }
  if ("clientX" in event) {
    const m = event as MouseEvent;
    return { x: m.clientX, y: m.clientY };
  }
  return null;
}
