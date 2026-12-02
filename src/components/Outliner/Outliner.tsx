import { Popover as BasePopover } from "@base-ui/react/popover";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import type {
  ClipboardEvent,
  ComponentProps,
  DragEvent,
  FocusEvent,
  InputEvent,
  KeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import {
  Fragment,
  forwardRef,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type ReactMarkdown from "react-markdown";
import { cx } from "../../lib/cx";
import { Glyph } from "../../lib/icons";
import { mergeRefs } from "../../lib/mergeRefs";
import { DEFAULT_TABLE_ROW_PX, useCssPx, useRemeasureOnSizeChange } from "../../lib/useCssPx";
import { useLongPress } from "../../lib/useLongPress";
import { useCoarsePointer } from "../../lib/useMediaQuery";
import { ChevronRight } from "../Icon";
import { Markdown } from "../Markdown";
import { Popover } from "../Popover";
import {
  applyCompletion,
  type CompletionMatch,
  cycleHighlight,
  findTrigger,
  insertLink,
  pairInput,
  spanPairs,
  type TextEdit,
  toggleWrap,
  unpairBackspace,
} from "./assist";
import {
  codeEnter,
  codeTab,
  cycleTask,
  nextOrdered,
  parseBlock,
  renumber,
  setDate,
  setHeading,
  setTaskDone,
  toggleQuote,
  turnInto,
} from "./blocks";
import { caretLine, caretRect, offsetAtX } from "./caret";
import { isOutlineText, parseOutline, toMarkdownList, withIds } from "./clipboard";
import { type BlockCommand, blockCommands, matchCommands } from "./commands";
import {
  ActionsContext,
  EmbedChainContext,
  EmbedContext,
  type OutlinerActions,
  TreeContext,
} from "./context";
import type { DropTarget } from "./drag";
import { OUTLINER_REMARK_PLUGINS } from "./highlight";
import { History } from "./history";
import { BlockBoundary, renderLabel } from "./label";
import {
  type InlineSpan,
  MAX_TRANSCLUSION_DEPTH,
  passthroughUrlTransform,
  preprocessOutlinerMarkdown,
  readInline,
} from "./markdown-extensions";
import { defaultMenuItems, findReferences, type MenuFacts, type MenuRun, subtreeIds } from "./menu";
import styles from "./Outliner.module.css";
import { OutlinerBullet } from "./OutlinerBullet";
import type { BulletPointerDown } from "./OutlinerDrag";
import { OutlinerToolbar, scrollUpBy } from "./OutlinerToolbar";
import { DueChip } from "./OutlinerWidgets";
import { blockSelection, extendSelection } from "./selection";
import { type OutlinerCommand, structureMoves } from "./toolbar";
import {
  deleteBullet,
  deleteSubtree,
  duplicateSubtree,
  expandAncestors,
  fillBullet,
  findBullet,
  flatVisible,
  getNextVisible,
  getParentId,
  getPrevVisible,
  indent,
  insertSiblingsAfter,
  mergeInto,
  moveBlocks,
  moveDown,
  moveUp,
  outdent,
  pathTo,
  prependChildren,
  setCollapsed,
  splitBullet,
  toggleCollapsed,
  updateContent,
} from "./tree";
import type {
  Bullet,
  BulletId,
  FlatBullet,
  OutlinerBlockType,
  OutlinerCompletion,
  OutlinerHandle,
  OutlinerMark,
  OutlinerMenuItem,
  OutlinerProps,
  OutlinerValue,
} from "./types";
import { zoomBack, zoomRoot, zoomView } from "./zoom";

// dnd-kit arrives with the first outline that can be reordered.
const OutlinerDrag = lazy(() => import("./OutlinerDrag"));
// The block menu arrives with its first opening.
const OutlinerMenu = lazy(() => import("./OutlinerMenu"));

type Components = ComponentProps<typeof ReactMarkdown>["components"];

function defaultGenerateId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `b_${Math.random().toString(36).slice(2)}`;
}

/** Where the caret belongs once the next render is on screen. A structural
 *  edit (a split, a merge, a move to the next block) names the block and the
 *  position; the textarea it refers to may not exist until React has rendered. */
type Caret =
  | { id: BulletId; start: number; end: number }
  | { id: BulletId; edge: "start" | "end" }
  /** The first or last visual line, at a viewport x: Arrow Up / Down. */
  | { id: BulletId; clientX: number; line: "first" | "last" };

/** Where the user was, kept with every undo step: the caret in a block's
 *  text, or a selection of blocks. */
type Place =
  | { kind: "text"; id: BulletId; start: number; end: number }
  | { kind: "blocks"; anchor: BulletId; focus: BulletId }
  | null;

/** What an undo step returns to: the zoom and the place in it. */
interface Step {
  root: BulletId | null;
  place: Place;
}

let mac: boolean | null = null;
function isMac(): boolean {
  if (mac === null) {
    const nav = typeof navigator === "undefined" ? null : navigator;
    const data = (nav as (Navigator & { userAgentData?: { platform?: string } }) | null)
      ?.userAgentData;
    mac = /mac|iphone|ipad|ipod/i.test(data?.platform || nav?.platform || nav?.userAgent || "");
  }
  return mac;
}

/** The zoom keys. Mod+. and Mod+, anywhere; Alt+Right and Alt+Left as well,
 *  except in a block's text on a Mac, where they move the caret by a word. */
function zoomKey(
  e: { key: string; altKey: boolean; shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
  inText: boolean,
): "in" | "out" | null {
  if (e.shiftKey) return null;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && !e.altKey) return e.key === "." ? "in" : e.key === "," ? "out" : null;
  if (e.altKey && !mod && !(inText && isMac())) {
    return e.key === "ArrowRight" ? "in" : e.key === "ArrowLeft" ? "out" : null;
  }
  return null;
}

/** The row of this outline that holds `from`. A row of an embedded outline
 *  inside it belongs to that outline, so the search goes on above it. */
function ownRow(root: HTMLElement, from: Element | null): HTMLElement | null {
  let row = from?.closest<HTMLElement>("[data-bullet-id]") ?? null;
  while (row && row.closest("[data-outliner]") !== root) {
    row = row.parentElement?.closest<HTMLElement>("[data-bullet-id]") ?? null;
  }
  return row;
}

/** A file as a block: an image, or a link for anything else. */
function fileBlock(file: File, url: string): string {
  const name = file.name.replace(/[[\]|]/g, "");
  const href = url.replace(/ /g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29");
  return file.type.startsWith("image/") ? `![${name}](${href})` : `[${name}](${href})`;
}

/** Keeps the focus where it is: a press on the breadcrumb must not take the
 *  caret out of the block being edited. */
const keepFocus = (e: ReactMouseEvent) => e.preventDefault();

/** How long after a drag the caret is guarded: dnd-kit's sensor keeps its
 *  document listeners for 50ms after the drop. */
const SENSOR_TAIL_MS = 100;

/** Rows rendered beyond the visible ones, each way, when virtualized. */
const OVERSCAN = 12;
/** How long after a finger lifts its press and its click may still arrive
 *  (ms): a menu opened by a long press ignores them. */
const LIFT_TAIL_MS = 350;
const NO_MARKS: readonly OutlinerMark[] = [];

/** An open completion list: the block and the trigger it belongs to, the
 *  entries, and the highlighted one. */
interface CompletionState {
  blockId: BulletId;
  match: CompletionMatch;
  items: CompletionEntry[];
  index: number;
}

/** An entry of the list: the app's, or one of the outline's block commands. */
type CompletionEntry = OutlinerCompletion & { command?: BlockCommand };

/**
 * An outline edited as one document, after Roam Research and Logseq: a block
 * is a textarea over its markdown while the caret is in it and rendered
 * markdown otherwise, and Enter, Backspace, Tab and the arrows carry the caret
 * and the structure from block to block.
 *
 * Two levels of focus. In a block's text, the keys edit. Escape steps out to
 * the block itself (selected): the arrows walk the tree, Shift extends the
 * selection over several blocks, Enter goes back in. Escape again releases the
 * selection, and Tab then leaves the outline.
 */
export const Outliner = forwardRef<HTMLDivElement, OutlinerProps>(
  function OutlinerRoot(props, ref) {
    const {
      value: fullValue,
      onChange,
      readOnly = false,
      generateId = defaultGenerateId,
      onWikiLinkClick,
      resolveBlockRef,
      completions,
      blockTypes,
      commands: commandsOn = true,
      onUpload,
      placeholder = "Empty outline. Click to write.",
      root: rootProp,
      defaultRoot = null,
      onRootChange,
      zoomable = true,
      rootLabel = "Outline",
      reorderable = true,
      virtualized = false,
      frame = true,
      toolbar = "auto",
      marks,
      blockMenu = true,
      blockMenuItems,
      blockHref,
      apiRef,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      className,
      onKeyDown,
      onFocus,
      onBlur,
      onCopy,
      onCut,
      onPaste,
      onDragOver,
      onDrop,
      onContextMenu,
      ...rest
    } = props;

    // An outline that renders an embedded block (`{{embed ((id))}}`) sits inside
    // another one: it shows the block as an ordinary row, with no breadcrumb.
    const embedChain = useContext(EmbedChainContext);
    const embedded = embedChain.length > 0;

    // The selection runs from an anchor to a focus; `active` is the focus, the
    // row that holds the keyboard.
    const [activeState, setActiveId] = useState<BulletId | null>(null);
    const [anchorState, setAnchorId] = useState<BulletId | null>(null);
    const [editingState, setEditingId] = useState<BulletId | null>(null);
    const [, rerender] = useReducer((n: number) => n + 1, 0);
    const [completionState, setCompletion] = useState<CompletionState | null>(null);
    const [rootState, setRootState] = useState<BulletId | null>(defaultRoot);
    /** The rows being dragged by a bullet, with their children. */
    const [dragging, setDragging] = useState<ReadonlySet<BulletId> | null>(null);
    /** The caret is in this outline's own text, and not in an embedded block's
     *  (an outline of its own inside this one, which leaves this one holding
     *  the block it was editing). */
    const [ownCaret, setOwnCaret] = useState(false);
    /** The block menu: the block it was opened on, the point, and its items.
     *  It stays as it was while the menu closes, so that the items do not
     *  change under the closing popup. */
    const [menu, setMenu] = useState<{
      id: BulletId;
      x: number;
      y: number;
      items: OutlinerMenuItem[];
      /** The block's marks, read at the head of the menu. */
      notes: readonly OutlinerMark[];
      /** Opened from the row's key or the keyboard: the first item takes the
       *  focus, so Enter chooses it. A right click and a long press leave the
       *  choice to the pointer. */
      first: boolean;
    } | null>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(menu);
    menuRef.current = menu;

    // --- Zoom: everything below edits `value`, the view. Unzoomed it is the
    // whole tree; zoomed, a tree of one block (see zoom.ts) ---
    const wantedRoot = rootProp !== undefined ? rootProp : rootState;
    const zoomed = useMemo(() => zoomRoot(fullValue, wantedRoot), [fullValue, wantedRoot]);
    const value = useMemo(() => (zoomed ? zoomView(zoomed) : fullValue), [zoomed, fullValue]);
    const rootId = zoomed?.id ?? null;
    const crumbs = useMemo(
      () => (rootId ? pathTo(fullValue, rootId).slice(0, -1) : []),
      [fullValue, rootId],
    );

    const flat = useMemo(() => flatVisible(value), [value]);
    const visible = useMemo(() => new Map(flat.map((f, i) => [f.id, i])), [flat]);
    // A block that left the screen (deleted, or folded away) holds neither the
    // selection nor the caret.
    const activeId = activeState && visible.has(activeState) ? activeState : null;
    const anchorId = anchorState && visible.has(anchorState) ? anchorState : activeId;
    const editingId = !readOnly && editingState && visible.has(editingState) ? editingState : null;
    const selection = useMemo(
      () => (activeId && anchorId && !editingId ? blockSelection(flat, anchorId, activeId) : null),
      [flat, activeId, anchorId, editingId],
    );

    // The list shows for the block being edited, once there is something in it.
    const completion =
      completionState && completionState.blockId === editingId && completionState.items.length > 0
        ? completionState
        : null;

    // The registered types that also render a span inside a block's text, and
    // their delimiters as pairs for the typing help (`$` closes itself).
    const inlineTypes = useMemo(
      () => (blockTypes ?? []).filter((type) => type.inline !== undefined),
      [blockTypes],
    );
    const inlinePairs = useMemo(
      () => spanPairs(inlineTypes.map((type) => type.inline as InlineSpan)),
      [inlineTypes],
    );
    // A block's text as one plain line, its inline spans rendered: for the
    // breadcrumb, the drag label, a board's titles and a query's results.
    const label = useCallback(
      (content: string, plain?: boolean) => renderLabel(content, inlineTypes, plain),
      [inlineTypes],
    );

    // The handlers below are created once, so a keystroke re-renders one row;
    // they read what is current from here.
    const current = {
      value,
      full: fullValue,
      zoomed,
      rootId,
      rootControlled: rootProp !== undefined,
      onRootChange,
      zoomable,
      virtualized,
      onChange,
      readOnly,
      generateId,
      completions,
      blockTypes,
      spanPairs: inlinePairs,
      commandsOn,
      onUpload,
      flat,
      activeId,
      anchorId,
      editingId,
      selection,
      completion,
      dragging,
    };
    const latest = useRef(current);
    latest.current = current;

    const rootRef = useRef<HTMLDivElement>(null);
    const treeRef = useRef<HTMLDivElement>(null);
    /** The touch toolbar's bar, which sits outside the root (a portal). */
    const toolbarRef = useRef<HTMLDivElement>(null);
    const menuPopupRef = useRef<HTMLDivElement>(null);
    /** Opens the block menu of a block at a point of the viewport, by a key
     *  (the row's or the keyboard's), the pointer or a finger; false when there
     *  is nothing to show. Set further down, where the items are made. */
    const openMenuRef = useRef<
      (id: BulletId, point: { x: number; y: number }, by: "key" | "pointer" | "touch") => boolean
    >(() => false);
    /** After a long press: until when a press outside the menu does not close
     *  it. The finger that opened it is still down, and lifting it is no
     *  press outside. */
    const menuHeld = useRef(0);
    const rowRefs = useRef(new Map<BulletId, HTMLDivElement>());
    const editorRefs = useRef(new Map<BulletId, HTMLTextAreaElement>());
    const pendingCaret = useRef<Caret | null>(null);
    /** Virtualized: the block that was just brought on screen, and how often
     *  the outline has rendered since (see below). */
    const keepVisible = useRef<{ id: BulletId; renders: number } | null>(null);
    /** The x the caret keeps while Arrow Up / Down run through several blocks. */
    const goalX = useRef<number | null>(null);
    /** The last selected block: where a Tab back into the outline lands. */
    const lastActive = useRef<BulletId | null>(null);
    if (activeId) lastActive.current = activeId;
    /** The caret as it was before the key or paste being handled changed the
     *  text: what an undo of that change returns to. */
    const caretBefore = useRef<{ id: BulletId; start: number; end: number } | null>(null);
    /** A drag or Shift+click that selected blocks: the click that ends it must
     *  not enter a block. */
    const suppressClick = useRef(false);
    /** The completion request last sent (so a caret that has not moved does not
     *  ask again), and the one the user closed with Escape. */
    const requested = useRef("");
    const dismissed = useRef("");
    const listId = useId();

    // --- History ---
    const [history] = useState(() => new History<Step>());
    /** The tree this component last put out. Any other `value` came from
     *  outside, and the recorded steps no longer lead to it. */
    const emitted = useRef(fullValue);
    if (emitted.current !== fullValue) {
      history.clear();
      emitted.current = fullValue;
    }

    // --- Virtualization: only the rows on screen are in the DOM, plus the ones
    // that must not leave it (the block with the caret or the focus, the outline's
    // tab stop, a block being dragged) ---
    const tabbableId =
      activeId ??
      (lastActive.current && visible.has(lastActive.current) ? lastActive.current : flat[0]?.id);
    const rowPx = useCssPx(rootRef, "calc(var(--sf-unit) * 1.25)", DEFAULT_TABLE_ROW_PX);
    const pinned: number[] = [];
    if (virtualized) {
      for (const id of [tabbableId, editingId, ...(dragging ?? [])]) {
        const index = id ? visible.get(id) : undefined;
        if (index !== undefined) pinned.push(index);
      }
    }
    const virtualizer = useVirtualizer({
      count: flat.length,
      enabled: virtualized,
      getScrollElement: () => treeRef.current,
      estimateSize: () => rowPx,
      overscan: OVERSCAN,
      getItemKey: (index) => flat[index]?.id ?? index,
      rangeExtractor: (range) => {
        const indexes = defaultRangeExtractor(range);
        if (pinned.length === 0) return indexes;
        return [...new Set([...indexes, ...pinned])].sort((a, b) => a - b);
      },
    });
    useRemeasureOnSizeChange(virtualizer, rowPx);
    const virtualizerRef = useRef(virtualizer);
    virtualizerRef.current = virtualizer;

    const registerRow = useCallback((id: BulletId, el: HTMLDivElement | null) => {
      if (el) rowRefs.current.set(id, el);
      else rowRefs.current.delete(id);
      // A row's height follows its text: the virtualizer measures each one.
      if (latest.current.virtualized) virtualizerRef.current.measureElement(el);
    }, []);
    const registerEditor = useCallback((id: BulletId, el: HTMLTextAreaElement | null) => {
      if (el) editorRefs.current.set(id, el);
      else editorRefs.current.delete(id);
    }, []);

    const holdInView = useCallback((id: BulletId) => {
      const view = rootRef.current?.ownerDocument.defaultView;
      if (!view) return;
      const keep = { id, renders: 0 };
      keepVisible.current = keep;
      let seen = 0;
      let quiet = 0;
      const tick = () => {
        if (keepVisible.current !== keep) return;
        if (keep.renders === seen) quiet++;
        else {
          quiet = 0;
          seen = keep.renders;
        }
        if (quiet >= 2) keepVisible.current = null;
        else view.requestAnimationFrame(tick);
      };
      view.requestAnimationFrame(tick);
    }, []);

    // --- Caret placement, after the render that shows the block ---
    useLayoutEffect(() => {
      const caret = pendingCaret.current;
      if (!caret) return;
      const textarea = editorRefs.current.get(caret.id);
      if (!textarea) return;
      pendingCaret.current = null;
      const length = textarea.value.length;
      let start: number;
      let end: number;
      if ("line" in caret) {
        const x = caret.clientX - textarea.getBoundingClientRect().left;
        start = end = offsetAtX(textarea, x, caret.line);
      } else if ("edge" in caret) {
        start = end = caret.edge === "start" ? 0 : length;
      } else {
        start = Math.min(caret.start, length);
        end = Math.min(caret.end, length);
      }
      if (textarea.ownerDocument.activeElement !== textarea)
        textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(start, end);
      rowRefs.current.get(caret.id)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (latest.current.virtualized) holdInView(caret.id);
      refreshCompletion(caret.id);
    });

    // --- Focus on the selected block ---
    // A layout effect: the focus is back inside the outline before the blur
    // handler's deferred check runs.
    useLayoutEffect(() => {
      if (!activeId || editingId) return;
      rowRefs.current.get(activeId)?.focus();
      if (latest.current.virtualized) holdInView(activeId);
    }, [activeId, editingId, holdInView]);

    // --- Virtualized: a block brought on screen stays there ---
    // The rows around it take their real heights only once they are rendered,
    // which moves it after the scroll that showed it. So it is scrolled into
    // view again on every render, until two frames pass without one (the
    // measuring is over) or the user's next key, press or wheel.
    useLayoutEffect(() => {
      const keep = keepVisible.current;
      if (!keep) return;
      keep.renders++;
      rowRefs.current.get(keep.id)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    useEffect(() => {
      const root = rootRef.current;
      if (!root || !virtualized) return;
      const release = () => {
        keepVisible.current = null;
      };
      const events = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
      for (const type of events) {
        root.addEventListener(type, release, { capture: true, passive: true });
      }
      return () => {
        for (const type of events) root.removeEventListener(type, release, { capture: true });
      };
    }, [virtualized]);
    // A move reorders the rows, and a row the browser re-inserts loses focus.
    // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the tree changes
    useEffect(() => {
      if (!activeId || editingId) return;
      const row = rowRefs.current.get(activeId);
      const doc = row?.ownerDocument;
      if (row && doc && (doc.activeElement === doc.body || doc.activeElement === null)) row.focus();
    }, [value]);

    /** Select blocks: one, or the run from `anchor` to `focus`. */
    const select = useCallback((focus: BulletId | null, anchor: BulletId | null = focus) => {
      setEditingId(null);
      setAnchorId(anchor);
      setActiveId(focus);
    }, []);

    /** Put the caret in a block. */
    const editAt = useCallback((caret: Caret) => {
      pendingCaret.current = caret;
      setActiveId(caret.id);
      setAnchorId(caret.id);
      setEditingId(caret.id);
      // The block may already be the one being edited: render anyway, so the
      // caret is applied.
      rerender();
    }, []);

    /** Where the user is now. `beforeInput` asks for the caret as it was before
     *  the keystroke being handled. */
    const place = useCallback((beforeInput: boolean): Place => {
      const { editingId: editing, activeId: active, anchorId: anchor } = latest.current;
      if (editing) {
        const before = caretBefore.current;
        if (beforeInput && before?.id === editing) return { kind: "text", ...before };
        const textarea = editorRefs.current.get(editing);
        if (!textarea) return null;
        return {
          kind: "text",
          id: editing,
          start: textarea.selectionStart,
          end: textarea.selectionEnd,
        };
      }
      return active ? { kind: "blocks", anchor: anchor ?? active, focus: active } : null;
    }, []);

    /** Put a change out, as one undo step. `typingIn` marks a keystroke in a
     *  block, which joins the run of typing in progress. */
    const commitFull = useCallback(
      (next: OutlinerValue, typingIn?: BulletId): boolean => {
        const { full, rootId: root } = latest.current;
        if (next === full) return false;
        history.record(
          { value: full, ui: { root, place: place(true) } },
          typingIn ? { id: typingIn, now: Date.now() } : undefined,
        );
        emitted.current = next;
        latest.current.onChange(next);
        return true;
      },
      [history, place],
    );

    /** The same for a change to the view. False when nothing changed, or when
     *  the change would take a block out of the zoomed one. */
    const commit = useCallback(
      (next: OutlinerValue, typingIn?: BulletId): boolean => {
        const { value: view, full, zoomed: on } = latest.current;
        if (next === view) return false;
        // Ordered blocks (`1. `) are numbered by their place.
        const numbered = renumber(next);
        const nextFull = on ? zoomBack(full, on, numbered) : numbered;
        return nextFull ? commitFull(nextFull, typingIn) : false;
      },
      [commitFull],
    );

    const setRoot = useCallback((id: BulletId | null) => {
      if (id === latest.current.rootId) return;
      if (!latest.current.rootControlled) setRootState(id);
      latest.current.onRootChange?.(id);
    }, []);

    const travel = useCallback(
      (direction: "undo" | "redo") => {
        if (latest.current.readOnly) return;
        const here = {
          value: latest.current.full,
          ui: { root: latest.current.rootId, place: place(false) },
        };
        const state = direction === "undo" ? history.undo(here) : history.redo(here);
        if (!state) return;
        emitted.current = state.value;
        latest.current.onChange(state.value);
        setRoot(state.ui.root);
        const there = state.ui.place;
        if (!there) select(null);
        else if (there.kind === "text") editAt(there);
        else select(there.focus, there.anchor);
      },
      [history, place, select, editAt, setRoot],
    );

    // --- Zoom ---
    /** Keep the caret through a zoom: the block stays, its row may move. */
    const holdCaret = useCallback(() => {
      const here = place(false);
      if (here?.kind === "text") {
        pendingCaret.current = { id: here.id, start: here.start, end: here.end };
      }
    }, [place]);

    const zoomTo = useCallback(
      (id: BulletId | null) => {
        history.breakTyping();
        holdCaret();
        setRoot(id);
      },
      [history, holdCaret, setRoot],
    );

    /** One level up: the zoomed block's parent, then the whole outline. */
    const zoomOut = useCallback(() => {
      const { zoomed: on, full } = latest.current;
      if (on) zoomTo(getParentId(full, on.id));
    }, [zoomTo]);

    const handleBulletClick = useCallback(
      (id: BulletId) => {
        if (latest.current.zoomable) zoomTo(id);
      },
      [zoomTo],
    );

    // --- Dragging blocks by a bullet (OutlinerDrag, loaded on demand) ---
    const dragHandlers = useRef(new Map<BulletId, BulletPointerDown>());
    const bindDrag = useCallback((id: BulletId, handler: BulletPointerDown | null) => {
      if (handler) dragHandlers.current.set(id, handler);
      else dragHandlers.current.delete(id);
    }, []);
    /** The caret as it was at the press on a bullet. dnd-kit's pointer sensor
     *  clears the page's selection when the drag starts, on every
     *  `selectionchange` while it drags and for a moment after, and in Chromium
     *  that sends the caret of a focused textarea to its start. So the caret is
     *  noted before the sensor sees the press, put back when the drag ends, and
     *  again whenever the sensor undoes that, for as long as the sensor listens. */
    const dragCaret = useRef<Place>(null);
    const handleBulletPointerDown = useCallback(
      (id: BulletId, e: ReactPointerEvent<HTMLElement>) => {
        if (e.button !== 0) return;
        dragCaret.current = place(false);
        dragHandlers.current.get(id)?.(e);
      },
      [place],
    );
    const dragRoots = useCallback((id: BulletId): BulletId[] => {
      const selected = latest.current.selection;
      return selected?.ids.has(id) ? selected.roots : [id];
    }, []);
    const getRootElement = useCallback(() => rootRef.current, []);
    const getRowElement = useCallback((id: BulletId) => rowRefs.current.get(id), []);
    const handleDraggingChange = useCallback((ids: ReadonlySet<BulletId> | null) => {
      setDragging(ids);
      if (ids) return;
      const held = dragCaret.current;
      dragCaret.current = null;
      if (held?.kind !== "text") return;
      pendingCaret.current = { id: held.id, start: held.start, end: held.end };
      const doc = rootRef.current?.ownerDocument;
      if (!doc) return;
      const restore = () => {
        const textarea = editorRefs.current.get(held.id);
        if (!textarea || doc.activeElement !== textarea) return;
        if (textarea.selectionStart !== held.start || textarea.selectionEnd !== held.end) {
          textarea.setSelectionRange(held.start, held.end);
        }
      };
      doc.addEventListener("selectionchange", restore);
      setTimeout(() => doc.removeEventListener("selectionchange", restore), SENSOR_TAIL_MS);
    }, []);
    const handleDrop = useCallback(
      (roots: BulletId[], target: DropTarget) => {
        history.breakTyping();
        commit(moveBlocks(latest.current.value, roots, target.parentId, target.afterId));
      },
      [commit, history],
    );

    const handleEnter = useCallback(
      (id: BulletId, offset: number | null) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          return;
        }
        goalX.current = null;
        history.breakTyping();
        if (latest.current.readOnly || offset === null) {
          select(id);
          return;
        }
        editAt({ id, start: offset, end: offset });
      },
      [editAt, select, history],
    );

    // --- Selecting blocks with the pointer: Shift+click, or a drag from one
    // block into another ---
    const handleRowMouseDown = useCallback(
      (id: BulletId, e: ReactMouseEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        const root = rootRef.current;
        if (!root) return;
        // A press on the bullet starts a block drag or a zoom, and one inside a
        // table, a board, an image or an embedded block is that widget's.
        const pressed = e.target as HTMLElement;
        if (pressed.closest("[data-bullet-handle]")) return;
        const widget = pressed.closest("[data-widget]");
        if (widget && e.currentTarget.contains(widget)) return;
        const doc = root.ownerDocument;
        const { activeId: active, anchorId: anchor, editingId: editing } = latest.current;
        const from = e.shiftKey ? (anchor ?? active ?? editing) : null;
        if (from && from !== id) {
          // Keep the focus and the page's text selection out of it.
          e.preventDefault();
          suppressClick.current = true;
          select(id, from);
        }
        let dragged = false;
        const move = (ev: MouseEvent) => {
          const under = doc.elementFromPoint(ev.clientX, ev.clientY);
          const row = under && root.contains(under) ? ownRow(root, under) : null;
          const over = row?.getAttribute("data-bullet-id");
          if (!over || (!dragged && over === id)) return;
          dragged = true;
          suppressClick.current = true;
          root.toggleAttribute("data-dragging", true);
          doc.defaultView?.getSelection()?.removeAllRanges();
          select(over, from ?? id);
        };
        const up = () => {
          doc.removeEventListener("mousemove", move);
          doc.removeEventListener("mouseup", up);
          root.removeAttribute("data-dragging");
          // The click that follows lands on a row only when the press and the
          // release share one; either way the flag must not outlive it.
          setTimeout(() => {
            suppressClick.current = false;
          }, 0);
        };
        doc.addEventListener("mousemove", move);
        doc.addEventListener("mouseup", up);
      },
      [select],
    );

    const handleToggleCollapsed = useCallback(
      (id: BulletId) => {
        commit(toggleCollapsed(latest.current.value, id));
      },
      [commit],
    );

    // --- Completion: `[[page`, `((block`, `#tag`, `/command` ---
    /** Look at the caret and open, update or close the completion list. */
    const refreshCompletion = useCallback((id: BulletId) => {
      const { completions: source, commandsOn: withCommands, blockTypes: types } = latest.current;
      if (!source && !withCommands) return;
      const textarea = editorRefs.current.get(id);
      const match =
        textarea && textarea.selectionStart === textarea.selectionEnd
          ? findTrigger(textarea.value, textarea.selectionStart)
          : null;
      if (!match) {
        requested.current = "";
        dismissed.current = "";
        setCompletion(null);
        return;
      }
      // Escape closes the list for this trigger; it comes back for the next one.
      const place = `${id}:${match.trigger}:${match.from}`;
      if (dismissed.current === place) return;
      const request = `${place}:${match.query}`;
      if (requested.current === request) return;
      requested.current = request;
      // `/` also lists the block commands, after the app's own entries.
      const own: CompletionEntry[] =
        match.trigger === "/" && withCommands && textarea
          ? matchCommands(
              blockCommands(types),
              match.query,
              textarea.value.slice(0, match.from - 1) + textarea.value.slice(match.to),
            ).map((command) => ({
              label: command.label,
              description: command.description,
              command,
            }))
          : [];
      const settle = (items: OutlinerCompletion[]) => {
        if (requested.current !== request) return;
        setCompletion({ blockId: id, match, items: [...items, ...own], index: 0 });
      };
      const result = source?.({ trigger: match.trigger, query: match.query, blockId: id }) ?? [];
      if (Array.isArray(result)) settle(result);
      else result.then(settle, () => settle([]));
    }, []);

    const closeCompletion = useCallback(() => {
      const open = latest.current.completion;
      if (open) dismissed.current = `${open.blockId}:${open.match.trigger}:${open.match.from}`;
      setCompletion(null);
    }, []);

    /** Change the text of the block being edited and place the selection.
     *  `typing` joins it to the run of keystrokes in progress. */
    const applyEdit = useCallback(
      (id: BulletId, edit: TextEdit, typing = false) => {
        commit(updateContent(latest.current.value, id, edit.text), typing ? id : undefined);
        pendingCaret.current = { id, start: edit.start, end: edit.end };
        rerender();
      },
      [commit],
    );

    const acceptCompletion = useCallback(
      (item: CompletionEntry | undefined) => {
        const open = latest.current.completion;
        const textarea = open && editorRefs.current.get(open.blockId);
        if (!open || !textarea || !item) return;
        const id = open.blockId;
        const match = findTrigger(textarea.value, textarea.selectionStart) ?? open.match;
        caretBefore.current = {
          id,
          start: textarea.selectionStart,
          end: textarea.selectionEnd,
        };
        setCompletion(null);
        if (item.command) {
          // A block command works on the block's text without the `/query`.
          const rest = textarea.value.slice(0, match.from - 1) + textarea.value.slice(match.to);
          const result = item.command.apply(rest, match.from - 1);
          const fresh = withIds(result.children ?? [], latest.current.generateId);
          const typed = updateContent(latest.current.value, id, result.text);
          history.breakTyping();
          commit(fresh.length > 0 ? prependChildren(typed, id, fresh) : typed);
          const at = result.caret ?? result.text.length;
          editAt({ id, start: at, end: at });
          return;
        }
        if (item.onSelect) {
          // An action of the app's: the query goes, and the app is told.
          applyEdit(id, applyCompletion(textarea.value, match, item.insert ?? ""));
          item.onSelect({ blockId: id });
          return;
        }
        applyEdit(id, applyCompletion(textarea.value, match, item.insert ?? item.label));
      },
      [applyEdit, commit, editAt, history],
    );

    const handleTextChange = useCallback(
      (id: BulletId, text: string) => {
        goalX.current = null;
        const next = renumber(updateContent(latest.current.value, id, text));
        // Typing `1. ` after an ordered block gives the block its own number,
        // which can be a digit longer: the caret moves with the text.
        const now = findBullet(next, id)?.bullet.content ?? text;
        const textarea = editorRefs.current.get(id);
        if (now !== text && textarea) {
          const shift = now.length - text.length;
          pendingCaret.current = {
            id,
            start: textarea.selectionStart + shift,
            end: textarea.selectionEnd + shift,
          };
          rerender();
        }
        commit(next, id);
        refreshCompletion(id);
      },
      [commit, refreshCompletion],
    );

    // --- A character about to be typed: brackets come in pairs ---
    const handleEditorBeforeInput = useCallback(
      (id: BulletId, e: InputEvent<HTMLTextAreaElement>) => {
        if (e.data?.length !== 1) return;
        const textarea = e.currentTarget;
        // Code is typed as it is.
        if (textarea.value.startsWith("```")) return;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const edit = pairInput(textarea.value, start, end, e.data, latest.current.spanPairs);
        if (!edit) return;
        e.preventDefault();
        caretBefore.current = { id, start, end };
        applyEdit(id, edit, true);
      },
      [applyEdit],
    );

    const handleTaskToggle = useCallback(
      (id: BulletId, done: boolean) => {
        const self = findBullet(latest.current.value, id)?.bullet;
        if (!self || latest.current.readOnly) return;
        commit(updateContent(latest.current.value, id, setTaskDone(self.content, done)));
      },
      [commit],
    );

    // --- Structure commands in a block's text: the chords and the touch
    // toolbar's keys run the same function ---
    /** A tree change on the block being edited that keeps the caret where it is. */
    const changeInPlace = useCallback(
      (id: BulletId, next: OutlinerValue) => {
        const textarea = editorRefs.current.get(id);
        if (!textarea || !commit(next)) return;
        pendingCaret.current = { id, start: textarea.selectionStart, end: textarea.selectionEnd };
        rerender();
      },
      [commit],
    );

    const runCommand = useCallback(
      (id: BulletId, command: OutlinerCommand) => {
        const textarea = editorRefs.current.get(id);
        if (!textarea) return;
        const tree = latest.current.value;
        switch (command) {
          case "outdent":
            changeInPlace(id, outdent(tree, id));
            return;
          case "indent":
            changeInPlace(id, indent(tree, id));
            return;
          case "moveUp":
            changeInPlace(id, moveUp(tree, id));
            return;
          case "moveDown":
            changeInPlace(id, moveDown(tree, id));
            return;
          case "task": {
            // No task, open, done.
            const text = cycleTask(textarea.value);
            const shift = text.length - textarea.value.length;
            applyEdit(id, {
              text,
              start: Math.max(0, textarea.selectionStart + shift),
              end: Math.max(0, textarea.selectionEnd + shift),
            });
            return;
          }
          case "undo":
          case "redo":
            // One history for text and structure: the textarea's own undo would
            // know nothing of a split or a merge.
            travel(command);
            return;
          case "done":
            // Leave the text; the block stays selected.
            select(id);
            return;
        }
      },
      [changeInPlace, applyEdit, travel, select],
    );

    /** A key of the touch toolbar: the command, on the block being edited. */
    const handleToolbarCommand = useCallback(
      (command: OutlinerCommand) => {
        const { editingId: id, dragging: dragged } = latest.current;
        const textarea = id ? editorRefs.current.get(id) : undefined;
        if (!id || !textarea || dragged) return;
        // A press on a key leaves the focus in the text. A key activated some
        // other way (a screen reader) may have taken it: the text has it back
        // before the command runs, so the on-screen keyboard stays.
        if (command !== "done" && textarea.ownerDocument.activeElement !== textarea) {
          textarea.focus({ preventScroll: true });
        }
        // What the key handler notes before a chord: the end of a run of
        // Arrow Up / Down, and the caret an undo of this change returns to.
        goalX.current = null;
        caretBefore.current = {
          id,
          start: textarea.selectionStart,
          end: textarea.selectionEnd,
        };
        runCommand(id, command);
      },
      [runCommand],
    );

    // --- Keys in a block's text ---
    const handleEditorKeyDown = useCallback(
      (id: BulletId, e: KeyboardEvent<HTMLTextAreaElement>) => {
        // A key that confirms an IME composition is not a command.
        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
        // While a block is being dragged the keys belong to the drag (Escape
        // cancels it).
        if (latest.current.dragging) return;
        const textarea = e.currentTarget;
        const { value: tree, generateId: newId, flat: rows } = latest.current;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const caretOnly = start === end;
        const length = textarea.value.length;
        const mod = e.metaKey || e.ctrlKey;
        const vertical = e.key === "ArrowUp" || e.key === "ArrowDown";
        if (!vertical) goalX.current = null;
        caretBefore.current = { id, start, end };
        // A caret move ends a run of typing: the next keystroke is its own step.
        if (/^(Arrow|Home|End|Page)/.test(e.key)) history.breakTyping();

        // An open completion list takes the keys that choose from it.
        const open = latest.current.completion;
        if (open && !mod && !e.altKey && !e.shiftKey) {
          if (vertical) {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            const count = open.items.length;
            setCompletion({ ...open, index: (open.index + step + count) % count });
            return;
          }
          if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            acceptCompletion(open.items[open.index]);
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            closeCompletion();
            return;
          }
        }

        const zoom = latest.current.zoomable ? zoomKey(e, true) : null;
        if (zoom) {
          e.preventDefault();
          if (zoom === "in") zoomTo(id);
          else zoomOut();
          return;
        }

        // Mod+Alt+1 to 3 make the block a heading (0 takes it off). AltGr is
        // Ctrl+Alt on Windows and types characters there: left alone.
        if (
          mod &&
          e.altKey &&
          !e.shiftKey &&
          /^Digit[0-3]$/.test(e.code) &&
          !e.getModifierState("AltGraph")
        ) {
          e.preventDefault();
          const level = Number(e.code.slice(5)) as 0 | 1 | 2 | 3;
          const { text, shift } = setHeading(textarea.value, level);
          applyEdit(id, { text, start: Math.max(0, start + shift), end: Math.max(0, end + shift) });
          return;
        }
        // Mod+Shift+. quotes the block.
        if (mod && e.shiftKey && !e.altKey && e.code === "Period") {
          e.preventDefault();
          const { text, shift } = toggleQuote(textarea.value);
          applyEdit(id, { text, start: Math.max(0, start + shift), end: Math.max(0, end + shift) });
          return;
        }

        if (mod && !e.altKey) {
          const key = e.key.toLowerCase();
          if (key === "z" || key === "y") {
            e.preventDefault();
            runCommand(id, key === "y" || e.shiftKey ? "redo" : "undo");
            return;
          }
          // Formatting chords: bold, italic, link, strikethrough, highlight.
          const format =
            key === "b" && !e.shiftKey
              ? toggleWrap(textarea.value, start, end, "**")
              : key === "i" && !e.shiftKey
                ? toggleWrap(textarea.value, start, end, "*")
                : key === "k" && !e.shiftKey
                  ? insertLink(textarea.value, start, end)
                  : key === "s" && e.shiftKey
                    ? toggleWrap(textarea.value, start, end, "~~")
                    : key === "h" && e.shiftKey
                      ? cycleHighlight(textarea.value, start, end)
                      : null;
          if (format) {
            e.preventDefault();
            applyEdit(id, format);
            return;
          }
          if (e.key === "Enter" && !e.shiftKey) {
            // Mod+Enter: no task, open, done.
            e.preventDefault();
            runCommand(id, "task");
            return;
          }
          if (key === "a" && start === 0 && end === length) {
            // The text is already selected (or empty): the next level is every block.
            const first = rows[0];
            const last = rows[rows.length - 1];
            if (first && last) {
              e.preventDefault();
              select(last.id, first.id);
            }
            return;
          }
        }

        switch (e.key) {
          case "Escape": {
            e.preventDefault();
            runCommand(id, "done");
            return;
          }
          case "Enter": {
            // Shift+Enter is a line break inside the block (the textarea's own).
            if (e.shiftKey || mod || e.altKey) return;
            e.preventDefault();
            // In a code block Enter is a line break, and it closes a new fence.
            const code = codeEnter(textarea.value, start, end);
            if (code) {
              applyEdit(id, code, true);
              return;
            }
            // Enter on an empty list number ends the list.
            const here = parseBlock(textarea.value);
            if (here.ordered && !here.task && here.body === "") {
              applyEdit(id, { text: "", start: 0, end: 0 });
              return;
            }
            const split = splitBullet(tree, id, start, end, newId());
            if (!split) return;
            let next = split.value;
            let offset = split.offset;
            // The block after an ordered one continues the list.
            const lead = split.focusId === id ? null : nextOrdered(textarea.value);
            const fresh = lead ? findBullet(next, split.focusId)?.bullet : undefined;
            if (lead && fresh) {
              next = updateContent(next, split.focusId, lead + fresh.content);
              offset += lead.length;
            }
            if (!commit(next)) return;
            editAt({ id: split.focusId, start: offset, end: offset });
            return;
          }
          case "Tab": {
            if (!e.shiftKey && textarea.value.startsWith("```")) {
              // In a code block Tab indents the code.
              e.preventDefault();
              applyEdit(id, codeTab(textarea.value, start, end), true);
              return;
            }
            e.preventDefault();
            runCommand(id, e.shiftKey ? "outdent" : "indent");
            return;
          }
          case "Backspace": {
            const unpaired = unpairBackspace(textarea.value, start, end, latest.current.spanPairs);
            if (unpaired) {
              e.preventDefault();
              applyEdit(id, unpaired, true);
              return;
            }
            if (!caretOnly || start !== 0) return;
            const prev = getPrevVisible(tree, id);
            if (!prev) {
              // The first block: an empty one goes, and the caret moves on.
              const self = findBullet(tree, id)?.bullet;
              const next = getNextVisible(tree, id);
              if (self && next && self.content === "" && !self.children?.length) {
                e.preventDefault();
                commit(deleteBullet(tree, id));
                editAt({ id: next, edge: "start" });
              }
              return;
            }
            e.preventDefault();
            const merged = mergeInto(tree, prev, id);
            if (!merged) return;
            commit(merged.value);
            editAt({ id: merged.focusId, start: merged.offset, end: merged.offset });
            return;
          }
          case "Delete": {
            if (!caretOnly || start !== length) return;
            const next = getNextVisible(tree, id);
            if (!next) return;
            e.preventDefault();
            const merged = mergeInto(tree, id, next);
            if (!merged) return;
            commit(merged.value);
            editAt({ id, start: merged.offset, end: merged.offset });
            return;
          }
          case "ArrowUp":
          case "ArrowDown": {
            const up = e.key === "ArrowUp";
            if (e.shiftKey && (mod || e.altKey)) {
              e.preventDefault();
              runCommand(id, up ? "moveUp" : "moveDown");
              return;
            }
            if (mod && !e.altKey) {
              // The zoomed block always shows its children.
              const self = findBullet(tree, id)?.bullet;
              e.preventDefault();
              if (self?.children?.length && id !== latest.current.rootId) {
                changeInPlace(id, setCollapsed(tree, id, up));
              }
              return;
            }
            if (e.altKey) return;
            if (e.shiftKey) {
              // Shift+Arrow selects text while there is a line to go to; from the
              // block's first / last line it selects the block itself.
              const tip = textarea.selectionDirection === "backward" ? start : end;
              const line = caretLine(textarea, tip);
              if (up ? line.first : line.last) {
                e.preventDefault();
                select(id);
              }
              return;
            }
            if (!caretOnly) return;
            const line = caretLine(textarea);
            const target = up
              ? line.first && getPrevVisible(tree, id)
              : line.last && getNextVisible(tree, id);
            if (!target) {
              // Still inside the block (the textarea moves the caret itself), or
              // at the outline's edge.
              if (!(up ? line.first : line.last)) goalX.current = null;
              return;
            }
            e.preventDefault();
            const clientX = goalX.current ?? textarea.getBoundingClientRect().left + line.x;
            goalX.current = clientX;
            editAt({ id: target, clientX, line: up ? "last" : "first" });
            return;
          }
          case "ArrowLeft": {
            if (!caretOnly || start !== 0 || mod || e.shiftKey || e.altKey) return;
            const prev = getPrevVisible(tree, id);
            if (!prev) return;
            e.preventDefault();
            editAt({ id: prev, edge: "end" });
            return;
          }
          case "ArrowRight": {
            if (!caretOnly || start !== length || mod || e.shiftKey || e.altKey) return;
            const next = getNextVisible(tree, id);
            if (!next) return;
            e.preventDefault();
            editAt({ id: next, edge: "start" });
            return;
          }
        }
      },
      [
        commit,
        editAt,
        select,
        history,
        applyEdit,
        acceptCompletion,
        closeCompletion,
        zoomTo,
        zoomOut,
        runCommand,
        changeInPlace,
      ],
    );

    /** The blocks a command on row `id` acts on: the selection's roots when the
     *  row is in it, else the row alone. */
    const targets = (id: BulletId): BulletId[] => (selection?.ids.has(id) ? selection.roots : [id]);

    // --- Keys on a block (selected, or focused after a Tab into the outline) ---
    const handleRootKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented || editingId || dragging) return;
      const target = e.target as HTMLElement;
      const id = target.dataset?.bulletId;
      // Only a key on the row itself: a wiki link inside it keeps its Enter.
      if (!id || rowRefs.current.get(id) !== target) return;
      const selected = activeId === id;
      const mod = e.metaKey || e.ctrlKey;
      const self = findBullet(value, id)?.bullet;
      // The zoomed block always shows its children: it does not fold.
      const hasChildren = (self?.children?.length ?? 0) > 0 && id !== rootId;
      const roots = targets(id);

      const zoom = zoomable ? zoomKey(e, false) : null;
      if (zoom) {
        e.preventDefault();
        if (zoom === "in") zoomTo(id);
        else zoomOut();
        return;
      }

      if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
        // The block menu, at the row's key (or the row's start without one).
        const rect = (target.querySelector("[data-menu-key]") ?? target).getBoundingClientRect();
        if (openMenuRef.current(id, { x: rect.left, y: rect.bottom }, "key")) e.preventDefault();
        return;
      }

      if (
        mod &&
        e.altKey &&
        !e.shiftKey &&
        !readOnly &&
        /^Digit[0-3]$/.test(e.code) &&
        !e.getModifierState("AltGraph")
      ) {
        // Mod+Alt+1 to 3: every selected block becomes a heading of that level.
        e.preventDefault();
        const level = Number(e.code.slice(5)) as 0 | 1 | 2 | 3;
        commit(
          roots.reduce((tree, root) => {
            const text = findBullet(tree, root)?.bullet.content;
            return text === undefined
              ? tree
              : updateContent(tree, root, setHeading(text, level).text);
          }, value),
        );
        if (!selected) select(id);
        return;
      }

      if (mod && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === "z" || key === "y") {
          e.preventDefault();
          travel(key === "y" || e.shiftKey ? "redo" : "undo");
          return;
        }
        if (key === "a") {
          const first = flat[0];
          const last = flat[flat.length - 1];
          if (first && last) {
            e.preventDefault();
            select(last.id, first.id);
          }
          return;
        }
      }

      switch (e.key) {
        case "ArrowUp":
        case "ArrowDown": {
          const up = e.key === "ArrowUp";
          e.preventDefault();
          if (e.shiftKey && (mod || e.altKey)) {
            if (readOnly) return;
            // Each root in turn, leading with the one in the direction of travel;
            // if that one cannot move, none does.
            const order = up ? roots : [...roots].reverse();
            let next = value;
            for (const root of order) {
              const moved = up ? moveUp(next, root) : moveDown(next, root);
              if (moved === next) break;
              next = moved;
            }
            commit(next);
            if (!selected) select(id);
            return;
          }
          if (mod) {
            if (hasChildren) commit(setCollapsed(value, id, up));
            if (!selected) select(id);
            return;
          }
          if (e.shiftKey) {
            const anchor = selected ? (anchorId ?? id) : id;
            select(extendSelection(flat, anchor, id, up ? -1 : 1), anchor);
            return;
          }
          select((up ? getPrevVisible(value, id) : getNextVisible(value, id)) ?? id);
          return;
        }
        case "ArrowLeft": {
          e.preventDefault();
          if (hasChildren && !self?.collapsed) {
            commit(setCollapsed(value, id, true));
            select(id);
          } else {
            select(getParentId(value, id) ?? id);
          }
          return;
        }
        case "ArrowRight": {
          e.preventDefault();
          if (hasChildren && self?.collapsed) {
            commit(setCollapsed(value, id, false));
            select(id);
          } else {
            select(self?.children?.[0]?.id ?? id);
          }
          return;
        }
        case "Home":
        case "End": {
          e.preventDefault();
          const edge = e.key === "Home" ? flat[0] : flat[flat.length - 1];
          const to = edge?.id ?? id;
          select(to, e.shiftKey && selected ? (anchorId ?? id) : to);
          return;
        }
        case " ": {
          e.preventDefault();
          select(id);
          return;
        }
        case "Enter":
        case "F2": {
          e.preventDefault();
          if (readOnly) select(id);
          else if (mod && e.key === "Enter") {
            // Mod+Enter: no task, open, done, on every selected block.
            commit(
              roots.reduce((tree, root) => {
                const text = findBullet(tree, root)?.bullet.content;
                return text === undefined ? tree : updateContent(tree, root, cycleTask(text));
              }, value),
            );
            if (!selected) select(id);
          } else editAt({ id, edge: "end" });
          return;
        }
        case "Tab": {
          // Tab indents the selected blocks; on a block that is only focused it
          // moves on, so the outline never holds the keyboard.
          if (readOnly || !selected || mod || e.altKey) return;
          e.preventDefault();
          commit(roots.reduce((tree, root) => (e.shiftKey ? outdent : indent)(tree, root), value));
          return;
        }
        case "Backspace":
        case "Delete": {
          if (readOnly || !selected) return;
          e.preventDefault();
          removeBlocks(roots);
          return;
        }
        case "Escape": {
          if (!selected) return;
          // Release the selection; the focus stays on the row, and Tab leaves.
          e.preventDefault();
          select(null);
          return;
        }
      }
    };

    /** Delete blocks with their children, and select what was next to them. */
    const removeBlocks = (roots: BulletId[]) => {
      const firstIndex = flat.findIndex((f) => f.id === roots[0]);
      const gone = new Set(roots);
      // The row above the first root, else the first row left below them.
      let neighbour = flat[firstIndex - 1]?.id ?? null;
      if (!neighbour) {
        let depth = Number.POSITIVE_INFINITY;
        for (const row of flat.slice(Math.max(firstIndex, 0))) {
          if (gone.has(row.id)) depth = row.depth;
          else if (row.depth <= depth) {
            neighbour = row.id;
            break;
          }
        }
      }
      if (commit(roots.reduce((tree, root) => deleteSubtree(tree, root), value))) select(neighbour);
    };

    // --- Clipboard: selected blocks travel as a markdown list ---
    const copyBlocks = (e: ClipboardEvent<HTMLDivElement>): BulletId[] | null => {
      if (e.defaultPrevented || editingId || !selection || !activeId) return null;
      if (e.target !== rowRefs.current.get(activeId)) return null;
      const bullets = selection.roots
        .map((id) => findBullet(value, id)?.bullet)
        .filter((b): b is Bullet => b !== undefined);
      e.clipboardData.setData("text/plain", toMarkdownList(bullets));
      e.preventDefault();
      return selection.roots;
    };

    const handleCopy = (e: ClipboardEvent<HTMLDivElement>) => {
      onCopy?.(e);
      copyBlocks(e);
    };

    const handleCut = (e: ClipboardEvent<HTMLDivElement>) => {
      onCut?.(e);
      if (editingId) {
        // The textarea cuts its own text; note the caret for the undo step.
        const textarea = editorRefs.current.get(editingId);
        if (textarea) {
          caretBefore.current = {
            id: editingId,
            start: textarea.selectionStart,
            end: textarea.selectionEnd,
          };
        }
        history.breakTyping();
        return;
      }
      const roots = readOnly ? null : copyBlocks(e);
      if (roots) removeBlocks(roots);
    };

    const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
      onPaste?.(e);
      if (e.defaultPrevented || readOnly) return;
      const files = Array.from(e.clipboardData.files);
      if (files.length > 0 && onUpload) {
        e.preventDefault();
        void insertFiles(files, editingId ?? selection?.roots[selection.roots.length - 1] ?? null);
        return;
      }
      const text = e.clipboardData.getData("text/plain");
      if (!text) return;

      if (editingId) {
        const textarea = editorRefs.current.get(editingId);
        if (!textarea || e.target !== textarea) return;
        caretBefore.current = {
          id: editingId,
          start: textarea.selectionStart,
          end: textarea.selectionEnd,
        };
        history.breakTyping();
        // One line, or the lines of one paragraph: the textarea pastes it as text.
        if (!isOutlineText(text)) return;
        e.preventDefault();
        const fresh = withIds(parseOutline(text), generateId);
        const [first, ...others] = fresh;
        if (!first) return;
        const self = findBullet(value, editingId)?.bullet;
        const last = fresh[fresh.length - 1] as Bullet;
        if (editingId === rootId) {
          // The zoomed block has no siblings in view: the blocks go under it.
          commit(prependChildren(value, editingId, fresh));
          editAt({ id: last.id, edge: "end" });
        } else if (self && self.content === "" && !self.children?.length) {
          // An empty block becomes the first pasted one.
          const filled = fillBullet(value, editingId, first.content, first.children);
          commit(insertSiblingsAfter(filled, editingId, others));
          editAt({ id: others.length > 0 ? last.id : editingId, edge: "end" });
        } else {
          commit(insertSiblingsAfter(value, editingId, fresh));
          editAt({ id: last.id, edge: "end" });
        }
        return;
      }

      if (!selection || !activeId || e.target !== rowRefs.current.get(activeId)) return;
      e.preventDefault();
      const blocks = isOutlineText(text)
        ? parseOutline(text)
        : [{ content: text.trim(), children: [] }];
      const fresh = withIds(blocks, generateId);
      const after = selection.roots[selection.roots.length - 1];
      const first = fresh[0];
      const last = fresh[fresh.length - 1];
      if (!after || !first || !last) return;
      const pasted =
        after === rootId
          ? prependChildren(value, after, fresh)
          : insertSiblingsAfter(value, after, fresh);
      if (commit(pasted)) select(last.id, first.id);
    };

    // --- Which outline has the caret: this one, or an embedded block in it ---
    const handleFocus = (e: FocusEvent<HTMLDivElement>) => {
      onFocus?.(e);
      // A key of the touch toolbar that took the focus: the caret is where it was.
      const target: Element = e.target;
      if (toolbarRef.current?.contains(target)) return;
      setOwnCaret(editingId !== null && target === editorRefs.current.get(editingId));
    };

    // --- Focus leaving the outline drops the selection and the caret ---
    const handleBlur = (e: FocusEvent<HTMLDivElement>) => {
      onBlur?.(e);
      const root = rootRef.current;
      if (!root) return;
      // The touch toolbar and the block menu belong to the outline, though
      // they are outside the root.
      const inside = (node: Node | null) =>
        node !== null &&
        (root.contains(node) ||
          toolbarRef.current?.contains(node) === true ||
          menuPopupRef.current?.contains(node) === true);
      if (inside(e.relatedTarget as Node | null)) return;
      // The textarea of a block being left unmounts before the next one takes
      // the focus, so look again once that has happened.
      const doc = root.ownerDocument;
      (doc.defaultView ?? window).requestAnimationFrame(() => {
        if (inside(doc.activeElement)) return;
        select(null);
      });
    };

    // --- Files: pasted or dropped, stored by the app, shown as blocks ---
    const insertFiles = async (files: File[], after: BulletId | null) => {
      const upload = latest.current.onUpload;
      if (!upload) return;
      const urls = await upload(files);
      const fresh = files.flatMap((file, i) => {
        const url = urls[i];
        return url ? [{ id: generateId(), content: fileBlock(file, url) }] : [];
      });
      const last = fresh[fresh.length - 1];
      if (!last) return;
      // The upload took time: the tree is read again.
      const { value: view, rootId: root } = latest.current;
      const target = after && findBullet(view, after) ? after : null;
      const end = root ? null : view[view.length - 1]?.id;
      const next =
        target && target !== root
          ? insertSiblingsAfter(view, target, fresh)
          : root
            ? prependChildren(view, root, fresh)
            : end
              ? insertSiblingsAfter(view, end, fresh)
              : fresh;
      if (commit(next)) select(last.id, fresh[0]?.id ?? last.id);
    };

    const handleFileDragOver = (e: DragEvent<HTMLDivElement>) => {
      onDragOver?.(e);
      if (onUpload && !readOnly && e.dataTransfer.types.includes("Files")) e.preventDefault();
    };

    const handleFileDrop = (e: DragEvent<HTMLDivElement>) => {
      onDrop?.(e);
      const files = Array.from(e.dataTransfer.files);
      const root = rootRef.current;
      if (e.defaultPrevented || !root || !onUpload || readOnly || files.length === 0) return;
      e.preventDefault();
      const row = ownRow(root, e.target as Element);
      void insertFiles(files, row?.getAttribute("data-bullet-id") ?? null);
    };

    const startFirstBlock = () => {
      const id = generateId();
      commit([{ id, content: "" }]);
      editAt({ id, edge: "start" });
    };

    // --- Markdown components for wiki-links + block-refs ---
    const preprocess = useMemo(() => {
      const spans = inlineTypes.map((type) => type.inline as InlineSpan);
      return (source: string) => preprocessOutlinerMarkdown(source, spans);
    }, [inlineTypes]);
    const markdownComponents = useMemo<Components>(
      () =>
        buildOutlinerComponents({
          onWikiLinkClick,
          resolveBlockRef,
          inlineTypes,
          preprocess,
          depth: 0,
        }),
      [onWikiLinkClick, resolveBlockRef, inlineTypes, preprocess],
    );

    // The highlighted entry stays in sight as the arrows go down a long list.
    const highlighted = completion ? `${listId}-${completion.index}` : null;
    useEffect(() => {
      if (!highlighted) return;
      rootRef.current?.ownerDocument
        .getElementById(highlighted)
        ?.scrollIntoView({ block: "nearest" });
    }, [highlighted]);

    // The list hangs under the trigger, where the query begins, and follows the
    // textarea when the outline scrolls.
    const completionBlock = completion?.blockId;
    const completionFrom = completion?.match.from;
    const completionAnchor = useMemo(() => {
      if (completionBlock === undefined || completionFrom === undefined) return null;
      const textarea = editorRefs.current.get(completionBlock);
      if (!textarea) return null;
      return {
        getBoundingClientRect: () => caretRect(textarea, completionFrom),
        contextElement: textarea,
      };
    }, [completionBlock, completionFrom]);

    // --- Imperative controls ---
    /** Bring a block on screen: unfold its ancestors, and zoom out when it is
     *  outside the zoomed block. False when the id is not in the tree. */
    const reveal = useCallback(
      (id: BulletId): boolean => {
        const { full, value: view, zoomed: on } = latest.current;
        if (!findBullet(full, id)) return false;
        if (on && !findBullet(view, id)) {
          setRoot(null);
          commitFull(expandAncestors(full, id));
        } else {
          commit(expandAncestors(view, id));
        }
        return true;
      },
      [commit, commitFull, setRoot],
    );

    // --- What the special blocks ask of the outline (see context.ts) ---
    const actions = useMemo<OutlinerActions>(
      () => ({
        readOnly,
        markdownComponents,
        preprocess,
        label,
        jumpTo: (id) => {
          if (!reveal(id)) return;
          history.breakTyping();
          goalX.current = null;
          if (latest.current.readOnly) select(id);
          else editAt({ id, edge: "end" });
        },
        setContent: (id, content) => {
          history.breakTyping();
          commit(updateContent(latest.current.value, id, content));
        },
        typeContent: (id, content) => {
          commit(updateContent(latest.current.value, id, content), id);
        },
        setDate: (id, old, next) => {
          const self = findBullet(latest.current.value, id)?.bullet;
          if (!self) return;
          history.breakTyping();
          commit(updateContent(latest.current.value, id, setDate(self.content, old, next)));
        },
        moveBlock: (id, parentId, afterId) => {
          history.breakTyping();
          commit(moveBlocks(latest.current.value, [id], parentId, afterId));
        },
      }),
      [readOnly, markdownComponents, preprocess, label, reveal, history, select, editAt, commit],
    );

    // An embedded block is this same tree, shown again from that block down by
    // an outline of its own: an edit there is an edit here.
    const handleEmbedChange = useCallback(
      (next: OutlinerValue) => {
        commitFull(next);
      },
      [commitFull],
    );
    const renderEmbed = (id: BulletId, host: BulletId) => {
      const target = findBullet(fullValue, id)?.bullet;
      // A block that holds its own embed (directly, or further down) has no end.
      if (
        embedChain.includes(id) ||
        embedChain.length >= MAX_TRANSCLUSION_DEPTH ||
        (target && findBullet([target], host))
      ) {
        return <span className={styles.blockRefMissing}>⟨the block embeds itself⟩</span>;
      }
      if (!target) {
        const text = resolveBlockRef?.(id);
        if (text == null) {
          return <span className={styles.blockRefMissing}>⟨ref not found: {id}⟩</span>;
        }
        return (
          <Markdown
            value={text}
            preprocess={preprocess}
            components={markdownComponents}
            urlTransform={passthroughUrlTransform}
            remarkPlugins={OUTLINER_REMARK_PLUGINS}
          />
        );
      }
      return (
        <EmbedChainContext value={[...embedChain, id]}>
          <Outliner
            value={fullValue}
            onChange={handleEmbedChange}
            root={id}
            zoomable={false}
            reorderable={false}
            frame={false}
            readOnly={readOnly}
            generateId={generateId}
            onWikiLinkClick={onWikiLinkClick}
            resolveBlockRef={resolveBlockRef}
            completions={completions}
            blockTypes={blockTypes}
            commands={commandsOn}
            onUpload={onUpload}
            toolbar={toolbar}
            marks={marks}
            blockMenu={blockMenu}
            blockMenuItems={blockMenuItems}
            blockHref={blockHref}
            aria-label="Embedded block"
          />
        </EmbedChainContext>
      );
    };

    // --- The block menu: a row's key, a right click, a long press, a key ---
    /** The items for the block `id`: the defaults from what the outline knows,
     *  then the application's say. They act on the selected blocks when the
     *  block is among them, and on the block alone otherwise. */
    const menuItemsFor = (id: BulletId, notes: readonly OutlinerMark[]): OutlinerMenuItem[] => {
      const self = findBullet(value, id)?.bullet;
      if (!self) return [];
      const roots = targets(id);
      const blocks = roots.flatMap((root) => findBullet(value, root)?.bullet ?? []);
      const inView = zoomed !== null;
      const movesOf = (root: BulletId | undefined) =>
        structureMoves(flat, (root === undefined ? undefined : visible.get(root)) ?? -1, inView);
      const rootIds = new Set(roots);
      const removed = subtreeIds(blocks);
      const facts: MenuFacts = {
        blocks,
        readOnly,
        holdsRoot: rootId !== null && rootIds.has(rootId),
        // The run moves as its first block going up and its last going down.
        moves: {
          moveUp: movesOf(roots[0]).moveUp,
          moveDown: movesOf(roots[roots.length - 1]).moveDown,
          indent: movesOf(roots[0]).indent,
          outdent: roots.every((root) => movesOf(root).outdent),
        },
        zoomable,
        links: blockHref ? roots.map(blockHref) : null,
        references: findReferences(fullValue, rootIds),
        under: removed.size - blocks.length,
        orphaned: findReferences(fullValue, removed, removed).length,
        mac: isMac(),
      };
      /** A change from the menu is an undo step of its own. */
      const change = (next: OutlinerValue) => {
        history.breakTyping();
        return commit(next);
      };
      const run: MenuRun = {
        copy: (text) => {
          const clipboard = rootRef.current?.ownerDocument.defaultView?.navigator.clipboard;
          // Refused or unsupported: nothing to report.
          void clipboard?.writeText(text).catch(() => {});
        },
        edit: () => {
          history.breakTyping();
          goalX.current = null;
          editAt({ id, edge: "end" });
        },
        duplicate: () => {
          let next = latest.current.value;
          const copies: BulletId[] = [];
          for (const root of roots) {
            const result = duplicateSubtree(next, root, latest.current.generateId);
            if (!result) continue;
            next = result.value;
            copies.push(result.copyId);
          }
          // A block being edited keeps the caret; otherwise the copies are
          // selected.
          if (change(next) && !latest.current.editingId) {
            select(copies[copies.length - 1] ?? null, copies[0] ?? null);
          }
        },
        turn: (kind) => {
          change(
            roots.reduce((tree, root) => {
              const text = findBullet(tree, root)?.bullet.content;
              return text === undefined ? tree : updateContent(tree, root, turnInto(text, kind));
            }, latest.current.value),
          );
        },
        remove: () => {
          const editing = latest.current.editingId;
          history.breakTyping();
          // The caret stays in a block that is not removed.
          if (editing && !removed.has(editing)) {
            commit(roots.reduce((tree, root) => deleteSubtree(tree, root), latest.current.value));
          } else removeBlocks(roots);
        },
        move: (command) => {
          const tree = latest.current.value;
          let next = tree;
          if (command === "moveUp" || command === "moveDown") {
            // As the keys do: each block in turn, leading with the one in the
            // direction of travel; if that one cannot move, none does.
            const up = command === "moveUp";
            for (const root of up ? roots : [...roots].reverse()) {
              const moved = up ? moveUp(next, root) : moveDown(next, root);
              if (moved === next) break;
              next = moved;
            }
          } else {
            next = roots.reduce(
              (t, root) => (command === "indent" ? indent : outdent)(t, root),
              tree,
            );
          }
          change(next);
        },
        zoom: () => zoomTo(id),
        fold: (collapsed) => {
          change(
            blocks.reduce(
              (tree, block) =>
                block.children?.length ? setCollapsed(tree, block.id, collapsed) : tree,
              latest.current.value,
            ),
          );
        },
        jump: (to) => actions.jumpTo(to),
      };
      const defaults = defaultMenuItems(facts, run);
      return blockMenuItems
        ? blockMenuItems({ block: self, blocks, marks: notes }, defaults)
        : defaults;
    };
    openMenuRef.current = (id, point, by) => {
      if (!blockMenu || dragging) return false;
      const notes = marks?.[id] ?? NO_MARKS;
      const items = menuItemsFor(id, notes);
      if (items.length === 0) return false;
      menuHeld.current = 0;
      if (by === "touch") {
        // The finger is still down. When it lifts, the browser sends a press
        // and a click to what is under it, which is now outside the menu.
        menuHeld.current = Number.POSITIVE_INFINITY;
        suppressClick.current = true;
        const doc = rootRef.current?.ownerDocument;
        const lifted = (event: PointerEvent) => {
          doc?.removeEventListener("pointerup", lifted, true);
          doc?.removeEventListener("pointercancel", lifted, true);
          doc?.removeEventListener("pointerdown", lifted, true);
          // A new press says the finger lifted unseen: it closes the menu as
          // any press outside does.
          const tail = event.type === "pointerdown" ? 0 : LIFT_TAIL_MS;
          menuHeld.current = tail && performance.now() + tail;
          setTimeout(() => {
            suppressClick.current = false;
          }, tail);
        };
        doc?.addEventListener("pointerup", lifted, true);
        doc?.addEventListener("pointercancel", lifted, true);
        doc?.addEventListener("pointerdown", lifted, true);
      }
      setMenu({ id, ...point, items, notes, first: by === "key" });
      setMenuOpen(true);
      return true;
    };
    const closeMenu = useCallback((reason: string) => {
      const outside = reason === "outside-press" || reason === "focus-out";
      if (outside && performance.now() < menuHeld.current) return;
      setMenuOpen(false);
    }, []);
    /** The key at the end of a row. */
    const handleMenuKey = useCallback((id: BulletId, key: HTMLElement) => {
      const rect = key.getBoundingClientRect();
      openMenuRef.current(id, { x: rect.left, y: rect.bottom }, "key");
    }, []);
    /** The row of this outline that a right click or a long press on `target`
     *  asks the menu of. Null where the browser's own menu, or an inner
     *  outline's, serves better: the text being edited (spelling, paste), a
     *  link, and a table, a board, an image or an embedded block. */
    const menuRow = (target: Element): BulletId | null => {
      const root = rootRef.current;
      // An event from the menu itself arrives here through React's tree.
      if (!root?.contains(target)) return null;
      if (target.closest("textarea, input, a[href]")) return null;
      const row = ownRow(root, target);
      if (!row) return null;
      const widget = target.closest("[data-widget]");
      if (widget && row.contains(widget)) return null;
      return row.getAttribute("data-bullet-id");
    };
    const handleContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
      onContextMenu?.(e);
      if (e.defaultPrevented || !blockMenu) return;
      // A key that opened the menu may be followed by this event.
      if (menuOpen) {
        e.preventDefault();
        return;
      }
      const id = menuRow(e.target as Element);
      if (id && openMenuRef.current(id, { x: e.clientX, y: e.clientY }, "pointer")) {
        e.preventDefault();
      }
    };
    // A long press with a finger opens the same menu: iOS Safari fires no
    // `contextmenu` event. A press on the bullet is the start of a drag.
    const longPress = useLongPress(
      (point, target) => {
        if (target.closest("[data-bullet-handle]")) return;
        const id = menuRow(target);
        if (id) openMenuRef.current(id, point, "touch");
      },
      { enabled: blockMenu },
    );
    /** Where the focus goes when the menu closes: the text being edited, else
     *  the selected block, else the block the menu was on. A copy from another
     *  block's menu so leaves the caret where it was, and an item that moved
     *  the caret or the selection has the focus follow it. */
    const menuFinalFocus = useCallback((): HTMLElement | false => {
      const { editingId: editing, activeId: active } = latest.current;
      const on = menuRef.current?.id;
      return (
        (editing && editorRefs.current.get(editing)) ||
        (active && rowRefs.current.get(active)) ||
        (on && rowRefs.current.get(on)) ||
        false
      );
    }, []);

    useImperativeHandle(
      apiRef,
      (): OutlinerHandle => ({
        focus: () => {
          const { editingId: editing } = latest.current;
          const target = editing
            ? editorRefs.current.get(editing)
            : (rootRef.current?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]') ??
              null);
          target?.focus();
        },
        select: (id) => {
          if (id === null) select(null);
          else if (reveal(id)) select(id);
        },
        edit: (id, offset) => {
          if (latest.current.readOnly || !reveal(id)) return;
          history.breakTyping();
          goalX.current = null;
          editAt(offset === undefined ? { id, edge: "end" } : { id, start: offset, end: offset });
        },
        getSelection: () => {
          const { editingId: editing, selection: selected } = latest.current;
          const textarea = editing ? editorRefs.current.get(editing) : undefined;
          return {
            blocks: selected?.roots ?? [],
            editing:
              editing && textarea
                ? { id: editing, start: textarea.selectionStart, end: textarea.selectionEnd }
                : null,
          };
        },
        openMenu: (id) => {
          if (!reveal(id)) return;
          // After the render that shows the block: its row gives the place.
          const view = rootRef.current?.ownerDocument.defaultView ?? window;
          view.requestAnimationFrame(() => {
            const row = rowRefs.current.get(id);
            if (!row) return;
            const rect = (row.querySelector("[data-menu-key]") ?? row).getBoundingClientRect();
            openMenuRef.current(id, { x: rect.left, y: rect.bottom }, "key");
          });
        },
        undo: () => travel("undo"),
        redo: () => travel("redo"),
      }),
      [select, editAt, reveal, travel, history],
    );

    // --- Touch toolbar: the structure commands as keys above the on-screen
    // keyboard, while a block is being edited (never in read-only mode, where
    // no block is) ---
    const coarse = useCoarsePointer();
    const toolbarOn = toolbar === true || (toolbar === "auto" && coarse);
    // Only the outline that has the caret shows the bar, so an embedded block
    // and the outline around it never show two.
    const toolbarBlock = toolbarOn && ownCaret ? editingId : null;
    const toolbarAt = toolbarBlock ? visible.get(toolbarBlock) : undefined;
    const canUndo = history.canUndo;
    const canRedo = history.canRedo;
    const toolbarDisabled = useMemo(() => {
      const off = new Set<OutlinerCommand>();
      if (toolbarAt === undefined) return off;
      const moves = structureMoves(flat, toolbarAt, zoomed !== null);
      if (!moves.outdent) off.add("outdent");
      if (!moves.indent) off.add("indent");
      if (!moves.moveUp) off.add("moveUp");
      if (!moves.moveDown) off.add("moveDown");
      if (!canUndo) off.add("undo");
      if (!canRedo) off.add("redo");
      return off;
    }, [flat, toolbarAt, zoomed, canUndo, canRedo]);

    /** Keep the caret's line above the bar. The bar covers the bottom of the
     *  visible page, where the browser's own scrolling puts a line it brings
     *  into view. */
    const clearToolbar = useCallback(() => {
      const id = latest.current.editingId;
      const bar = toolbarRef.current;
      const row = id ? rowRefs.current.get(id) : undefined;
      if (!bar || !row) return;
      const top = bar.getBoundingClientRect().top;
      const rowEnd = row.getBoundingClientRect().bottom;
      if (rowEnd <= top) return;
      // The row reaches under the bar. In a block of several lines the caret
      // may be on one that still shows, so that line is the one measured.
      const textarea = id ? editorRefs.current.get(id) : undefined;
      const lineEnd = textarea
        ? caretRect(textarea, textarea.selectionEnd).bottom +
          (rowEnd - textarea.getBoundingClientRect().bottom)
        : rowEnd;
      scrollUpBy(row, Math.min(rowEnd, lineEnd) - top);
    }, []);
    // When the block, its place or its text changes (a keystroke can add a
    // line), and not on every render: a page the user scrolled away from the
    // block stays where they put it. It comes after the effect that places the
    // caret and scrolls its row into view.
    const toolbarText = toolbarAt === undefined ? undefined : flat[toolbarAt]?.bullet.content;
    // biome-ignore lint/correctness/useExhaustiveDependencies: the place and the text are what it runs on
    useLayoutEffect(() => {
      if (toolbarBlock) clearToolbar();
    }, [toolbarBlock, toolbarAt, toolbarText, clearToolbar]);
    /** The bar took its place above the keyboard. The outline ends with room
     *  for both (see the style sheet), so its last block can be scrolled clear
     *  of them without waiting for the browser to pan the page. */
    const placeToolbar = useCallback(
      (inset: number) => {
        rootRef.current?.style.setProperty("--sf-outliner-keyboard", `${inset}px`);
        clearToolbar();
      },
      [clearToolbar],
    );

    const canDrag = reorderable && !readOnly;
    const virtualItems = virtualized ? virtualizer.getVirtualItems() : null;
    const allIds = useMemo(() => flat.map((f) => f.id), [flat]);
    const mountedIds = virtualItems
      ? virtualItems.flatMap((item) => flat[item.index]?.id ?? [])
      : allIds;

    const renderRow = (f: FlatBullet, top?: number, virtualIndex?: number) => {
      const { id } = f;
      const isRoot = id === rootId;
      const isTitle = isRoot && !embedded;
      return (
        <OutlinerBullet
          key={id}
          bullet={f.bullet}
          // While zoomed the title sits above the first level.
          depth={rootId && !embedded ? Math.max(0, f.depth - 1) : f.depth}
          level={f.depth + 1}
          position={f.index + 1}
          siblings={f.siblings}
          hasChildren={f.hasChildren}
          ordinal={f.ordinal}
          ordinalDigits={f.ordinalDigits}
          isTitle={isTitle}
          fixedOpen={isRoot}
          isActive={activeId === id}
          isSelected={selection?.ids.has(id) ?? false}
          isEditing={editingId === id}
          isDragging={dragging?.has(id) ?? false}
          tabbable={tabbableId === id}
          readOnly={readOnly}
          top={top}
          virtualIndex={virtualIndex}
          markdownComponents={markdownComponents}
          blockTypes={blockTypes}
          completionListId={completion?.blockId === id ? listId : undefined}
          completionOptionId={
            completion?.blockId === id ? `${listId}-${completion.index}` : undefined
          }
          onEnter={handleEnter}
          onRowMouseDown={handleRowMouseDown}
          onToggleCollapsed={handleToggleCollapsed}
          onTaskToggle={handleTaskToggle}
          onTextChange={handleTextChange}
          onEditorKeyDown={handleEditorKeyDown}
          onEditorBeforeInput={handleEditorBeforeInput}
          onEditorSelect={refreshCompletion}
          onBulletClick={zoomable && !isRoot ? handleBulletClick : undefined}
          onBulletPointerDown={canDrag && !isRoot ? handleBulletPointerDown : undefined}
          onMenu={blockMenu ? handleMenuKey : undefined}
          menuOpen={menuOpen && menu?.id === id}
          marks={marks?.[id]}
          registerRow={registerRow}
          registerEditor={registerEditor}
        />
      );
    };

    return (
      <div
        {...rest}
        ref={mergeRefs(ref, rootRef)}
        className={cx(styles.root, className)}
        data-outliner=""
        data-frameless={!frame || undefined}
        data-virtualized={virtualized || undefined}
        data-toolbar={toolbarBlock ? "" : undefined}
        onKeyDown={handleRootKeyDown}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onCopy={handleCopy}
        onCut={handleCut}
        onPaste={handlePaste}
        onDragOver={handleFileDragOver}
        onDrop={handleFileDrop}
        onContextMenu={handleContextMenu}
        {...longPress}
      >
        {zoomed && !embedded && (
          <nav className={styles.breadcrumb} aria-label="Zoom path">
            <button
              type="button"
              className={styles.crumb}
              onMouseDown={keepFocus}
              onClick={() => zoomTo(null)}
            >
              {rootLabel}
            </button>
            {crumbs.map((crumb) => (
              <Fragment key={crumb.id}>
                <Glyph slot="chevronRight" fallback={ChevronRight} size="0.85em" />
                <button
                  type="button"
                  className={styles.crumb}
                  onMouseDown={keepFocus}
                  onClick={() => zoomTo(crumb.id)}
                >
                  {label(crumb.content) ?? "Empty block"}
                </button>
              </Fragment>
            ))}
          </nav>
        )}
        <ActionsContext value={actions}>
          <EmbedContext value={renderEmbed}>
            <TreeContext value={fullValue}>
              <div
                ref={treeRef}
                role="tree"
                aria-multiselectable="true"
                aria-label={ariaLabel ?? (ariaLabelledBy ? undefined : "Outline")}
                aria-labelledby={ariaLabelledBy}
                className={styles.tree}
              >
                {flat.length === 0 && !readOnly ? (
                  <div
                    role="treeitem"
                    aria-selected={false}
                    className={styles.row}
                    data-placeholder
                    tabIndex={0}
                    onClick={startFirstBlock}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      startFirstBlock();
                    }}
                  >
                    <span className={styles.fold} />
                    <span className={styles.bullet} aria-hidden="true">
                      <span className={styles.dot} />
                    </span>
                    <div className={styles.content}>
                      <span className={styles.placeholder}>{placeholder}</span>
                    </div>
                  </div>
                ) : virtualItems ? (
                  <div
                    role="presentation"
                    className={styles.spacer}
                    style={{ blockSize: virtualizer.getTotalSize() }}
                  >
                    {virtualItems.map((item) => {
                      const f = flat[item.index];
                      return f ? renderRow(f, item.start, item.index) : null;
                    })}
                  </div>
                ) : (
                  flat.map((f) => renderRow(f))
                )}
              </div>
            </TreeContext>
          </EmbedContext>
        </ActionsContext>
        {canDrag && (
          <Suspense fallback={null}>
            <OutlinerDrag
              rows={flat}
              mounted={mountedIds}
              floor={rootId ? 1 : 0}
              getRoot={getRootElement}
              getRow={getRowElement}
              rootsFor={dragRoots}
              bind={bindDrag}
              onDraggingChange={handleDraggingChange}
              onDrop={handleDrop}
              label={label}
              indicatorClassName={styles.dropLine}
              overlayClassName={styles.dragLabel}
            />
          </Suspense>
        )}
        {toolbarBlock && (
          <OutlinerToolbar
            barRef={toolbarRef}
            container={rootRef.current?.ownerDocument.body ?? null}
            disabled={toolbarDisabled}
            onCommand={handleToolbarCommand}
            onPlaced={placeToolbar}
          />
        )}
        {menu && (
          <Suspense fallback={null}>
            <OutlinerMenu
              at={menu}
              open={menuOpen}
              items={menu.items}
              notes={menu.notes}
              focusFirst={menu.first}
              popupRef={menuPopupRef}
              finalFocus={menuFinalFocus}
              onClose={closeMenu}
            />
          </Suspense>
        )}
        {completion && completionAnchor && (
          <Popover.Root
            open
            modal={false}
            onOpenChange={(open) => {
              if (!open) closeCompletion();
            }}
          >
            <Popover.Portal>
              <Popover.Positioner
                anchor={completionAnchor}
                side="bottom"
                align="start"
                sideOffset={2}
              >
                {/* The focus stays in the block's text: the arrows and Enter are
                  handled there, and the list is read through aria-activedescendant. */}
                <BasePopover.Popup
                  className={styles.completions}
                  initialFocus={false}
                  finalFocus={false}
                  aria-label="Suggestions"
                >
                  <div role="listbox" id={listId} aria-label="Suggestions">
                    {completion.items.map((item, index) => (
                      <div
                        // biome-ignore lint/suspicious/noArrayIndexKey: the list is replaced as a whole, and labels may repeat
                        key={index}
                        id={`${listId}-${index}`}
                        role="option"
                        tabIndex={-1}
                        aria-selected={index === completion.index}
                        data-highlighted={index === completion.index || undefined}
                        className={styles.completion}
                        // Keep the caret in the text while the pointer chooses.
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setCompletion({ ...completion, index })}
                        onClick={() => acceptCompletion(item)}
                      >
                        <span className={styles.completionLabel}>{item.label}</span>
                        {item.description && (
                          <span className={styles.completionDescription}>{item.description}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </BasePopover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        )}
      </div>
    );
  },
);

// The function is named apart from the component so that its body can render
// the component itself (an embedded block is another Outliner).
Outliner.displayName = "Outliner";

// --- Markdown components factory (recursive, depth-capped) ---

interface BuildComponentsOpts {
  onWikiLinkClick?: (name: string) => void;
  resolveBlockRef?: (id: string) => string | null;
  inlineTypes: readonly OutlinerBlockType[];
  preprocess: (source: string) => string;
  depth: number;
}

function buildOutlinerComponents(opts: BuildComponentsOpts): Components {
  return {
    a: ({ href, children }) => {
      if (typeof href === "string" && href.startsWith("date:")) {
        return <DueChip date={href.slice("date:".length)} />;
      }
      // A wiki link or a tag (issue #109): both open the page by name, and
      // `data-link` gives each its own link tokens (see Markdown.module.css).
      const kind =
        typeof href === "string" && (href.startsWith("wiki:") || href.startsWith("tag:"))
          ? href.slice(0, href.indexOf(":"))
          : null;
      if (kind && typeof href === "string") {
        const name = decodeURIComponent(href.slice(kind.length + 1));
        return (
          <button
            type="button"
            className={styles.wikiLink}
            data-link={kind}
            onClick={(e) => {
              e.stopPropagation();
              opts.onWikiLinkClick?.(name);
            }}
          >
            {children}
          </button>
        );
      }
      return (
        <a href={href} target="_blank" rel="noreferrer noopener">
          {children}
        </a>
      );
    },
    code: ({ children, className }) => {
      const text = typeof children === "string" ? children : String(children ?? "");
      const span = readInline(text);
      const spanType = span && opts.inlineTypes[span.index];
      if (span && spanType?.inline) {
        return (
          <BlockBoundary name={spanType.name} source={span.source}>
            {spanType.inline.render(span.source)}
          </BlockBoundary>
        );
      }
      if (text.startsWith("block-ref:")) {
        const id = text.slice("block-ref:".length);
        if (opts.depth >= MAX_TRANSCLUSION_DEPTH) {
          return <span className={styles.blockRefMissing}>⟨transclusion depth limit⟩</span>;
        }
        const resolved = opts.resolveBlockRef?.(id);
        if (resolved == null) {
          return <span className={styles.blockRefMissing}>⟨ref not found: {id}⟩</span>;
        }
        return (
          <span className={styles.blockRef}>
            <Markdown
              value={resolved}
              preprocess={opts.preprocess}
              components={buildOutlinerComponents({ ...opts, depth: opts.depth + 1 })}
              urlTransform={passthroughUrlTransform}
              remarkPlugins={OUTLINER_REMARK_PLUGINS}
              inline
            />
          </span>
        );
      }
      return <code className={className}>{children}</code>;
    },
  };
}
