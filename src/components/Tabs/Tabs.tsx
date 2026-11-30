import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ComponentPropsWithoutRef, CSSProperties, ReactElement } from "react";
import {
  Children,
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cx, mergeClassName } from "../../lib/cx";
import { hitArea } from "../../lib/hitArea";
import { Glyph } from "../../lib/icons";
import { mergeRefs } from "../../lib/mergeRefs";
import type { ControlSurface } from "../../lib/surface";
import { curveStyle, surfaceClass } from "../../lib/surface";
import { useOverflow } from "../../lib/useOverflow";
import { MoreHorizontal } from "../Icon";
import { Menu } from "../Menu";
import styles from "./Tabs.module.css";

const Root = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<typeof BaseTabs.Root>>(
  function TabsRoot({ className, ...rest }, ref) {
    return <BaseTabs.Root {...rest} ref={ref} className={mergeClassName(styles.root, className)} />;
  },
);

/** The face of every tab, set on `Tabs.List` (`surface`), read by each tab. */
const SurfaceContext = createContext<ControlSurface>("flat");

export interface TabsTabProps extends ComponentPropsWithoutRef<typeof BaseTabs.Tab> {
  /**
   * The tab's own colour (any CSS colour or `--sf-*` token). The tab's face
   * takes its hue, mixed in OKLCH so the material survives, and the
   * `Indicator` strip takes it at full strength while the tab is selected.
   * The caption stays in the body colour.
   */
  color?: string;
}

const Tab = forwardRef<HTMLButtonElement, TabsTabProps>(function TabsTab(
  { className, children, color, style, ...rest },
  ref,
) {
  // Selecting a tab bolds its caption; bold text is wider, so without a width
  // reserve the whole row reflows (issue #41). When the label is plain text we
  // stash it in `data-text` and let CSS paint a hidden bold copy underneath —
  // the tab always sizes to its bold width, so weight can change with no jump.
  const label = typeof children === "string" ? children : undefined;
  return (
    <BaseTabs.Tab
      {...rest}
      ref={ref}
      style={tintStyle(color, style)}
      data-tinted={color != null || undefined}
      className={mergeClassName(
        cx(styles.tab, surfaceClass[useContext(SurfaceContext)], hitArea.block),
        className,
      )}
    >
      <span className={styles.label} data-text={label}>
        {children}
      </span>
    </BaseTabs.Tab>
  );
});

/** Adds `--sf-tab-color` to a tab's style, keeping Base UI's function form. */
function tintStyle<S>(
  color: string | undefined,
  style: CSSProperties | ((state: S) => CSSProperties | undefined) | undefined,
) {
  if (color == null) return style;
  const tint = { "--sf-tab-color": color } as CSSProperties;
  if (typeof style === "function") return (state: S) => ({ ...style(state), ...tint });
  return { ...style, ...tint };
}

const Indicator = forwardRef<HTMLSpanElement, ComponentPropsWithoutRef<typeof BaseTabs.Indicator>>(
  function TabsIndicator({ className, ...rest }, ref) {
    // The strip takes the selected tab's `color`. Base UI keeps the selection
    // in a context this part doesn't read, so watch `aria-selected` in the
    // list and copy the selected tab's colour onto the strip.
    const ownRef = useRef<HTMLSpanElement>(null);
    useLayoutEffect(() => {
      const el = ownRef.current;
      const list = el?.closest('[role="tablist"]');
      if (!el || !list || typeof MutationObserver === "undefined") return;
      const read = () => {
        const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
        const color = tab?.style.getPropertyValue("--sf-tab-color") ?? "";
        // Compare first: writing the strip's style is itself a mutation the
        // observer sees.
        if (el.style.getPropertyValue("--sf-tab-color") === color) return;
        if (color) el.style.setProperty("--sf-tab-color", color);
        else el.style.removeProperty("--sf-tab-color");
      };
      read();
      const mo = new MutationObserver(read);
      mo.observe(list, {
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-selected", "style"],
      });
      return () => mo.disconnect();
    }, []);
    return (
      <BaseTabs.Indicator
        {...rest}
        ref={mergeRefs(ownRef, ref)}
        className={mergeClassName(styles.indicator, className)}
      />
    );
  },
);

const Panel = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<typeof BaseTabs.Panel>>(
  function TabsPanel({ className, ...rest }, ref) {
    return (
      <BaseTabs.Panel {...rest} ref={ref} className={mergeClassName(styles.panel, className)} />
    );
  },
);

type TabElement = ReactElement<ComponentPropsWithoutRef<typeof Tab>>;

const isTab = (c: unknown): c is TabElement => isValidElement(c) && c.type === Tab;

export interface TabsListProps extends ComponentPropsWithoutRef<typeof BaseTabs.List> {
  /**
   * Fold tabs that don't fit into a trailing `⋯` overflow menu instead of
   * overrunning the row. Container-width based (works in split panes/sidebars).
   * The selected tab is always kept visible. Off by default.
   */
  overflow?: boolean;
  /** Accessible name for the `⋯` overflow trigger. Default `"More tabs"`. */
  menuLabel?: string;
  /** The face of every tab (`lib/surface`): `"flat"` (default, a folder tab is
   *  a flat card), `"dish"`, `"dome"` or `"concave"`. */
  surface?: ControlSurface;
  /** Amplitude of the tabs' face ramp as a multiple of `--sf-curve`. */
  curve?: number;
}

const List = forwardRef<HTMLDivElement, TabsListProps>(function TabsList(
  { overflow, menuLabel, surface = "flat", curve, style, ...rest },
  ref,
) {
  const listStyle = curveStyle(curve, style);
  let list: ReactElement;
  if (overflow) {
    list = (
      <OverflowList {...rest} ref={ref} style={listStyle} menuLabel={menuLabel ?? "More tabs"} />
    );
  } else {
    const { className, ...bare } = rest;
    list = (
      <BaseTabs.List
        {...bare}
        ref={ref}
        style={listStyle}
        className={mergeClassName(styles.list, className)}
      />
    );
  }
  return <SurfaceContext.Provider value={surface}>{list}</SurfaceContext.Provider>;
});

const OverflowList = forwardRef<HTMLDivElement, Omit<TabsListProps, "overflow">>(
  function TabsOverflowList({ className, children, menuLabel = "More tabs", ...rest }, ref) {
    const { rootRef, ghostRef, visibleCount } = useOverflow<HTMLDivElement>();
    const surface = useContext(SurfaceContext);
    const [activeIndex, setActiveIndex] = useState(-1);

    // Tabs fold; anything else (typically the Indicator) rides along untouched.
    const childArray = Children.toArray(children);
    const tabEls = childArray.filter(isTab);
    const otherEls = childArray.filter((c) => !isTab(c));
    const total = tabEls.length;

    // Track which tab is selected so it can be kept visible. Base UI owns the
    // selection in a context this component doesn't consume, so a selection
    // change doesn't re-render us; watch `aria-selected` in the DOM instead
    // (works controlled or uncontrolled, no private Base UI context).
    useLayoutEffect(() => {
      const list = rootRef.current;
      if (!list || typeof MutationObserver === "undefined") return;
      const read = () => {
        const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));
        const idx = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
        setActiveIndex((prev) => (prev === idx ? prev : idx));
      };
      read();
      const mo = new MutationObserver(read);
      mo.observe(list, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
      return () => mo.disconnect();
    }, [rootRef]);

    const folding = visibleCount < total;
    const budget = folding ? Math.max(0, Math.min(visibleCount, total)) : total;
    // Keep the selected tab visible: if it would fold, spend a leading slot on it.
    const activeBeyond = folding && activeIndex >= budget;
    const shownLeading = activeBeyond ? Math.max(0, budget - 1) : budget;
    const isVisible = (i: number) => !folding || i < shownLeading || i === activeIndex;
    const foldedIdx = tabEls.map((_, i) => i).filter((i) => !isVisible(i));

    const selectTab = (i: number) => {
      // Clicking the (hidden) real tab drives Base UI's own selection — no
      // controlled value or private context needed. Pin it optimistically so it
      // is already visible on the next render (no flash before the observer fires).
      rootRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[i]?.click();
      setActiveIndex(i);
    };

    const labelOf = (el: TabElement) => el.props.children;
    const textOf = (el: TabElement) =>
      typeof el.props.children === "string" ? el.props.children : undefined;

    return (
      <div className={styles.overflowWrap}>
        {/* Hidden, inert clone at the real row's width — measured for the cut. */}
        <div
          ref={ghostRef}
          className={cx(styles.list, styles.overflowList, styles.ghost)}
          aria-hidden
          inert
        >
          {tabEls.map((el, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: positional measurement stand-ins
            <span key={i} data-overflow-item className={styles.tab}>
              <span className={styles.label} data-text={textOf(el)}>
                {labelOf(el)}
              </span>
            </span>
          ))}
          <span
            data-overflow-trigger
            className={cx(styles.tab, styles.trigger, styles.ghostTrigger)}
          >
            <Glyph slot="moreHorizontal" fallback={MoreHorizontal} size="16px" />
          </span>
        </div>
        <BaseTabs.List
          {...rest}
          ref={mergeRefs(rootRef, ref)}
          className={mergeClassName(cx(styles.list, styles.overflowList), className)}
        >
          {tabEls.map((el, i) =>
            cloneElement(el, {
              style: { ...el.props.style, display: isVisible(i) ? undefined : "none" },
            }),
          )}
          {otherEls}
          {folding && foldedIdx.length > 0 && (
            <Menu.Root>
              <Menu.Trigger
                className={cx(styles.tab, styles.trigger, surfaceClass[surface], hitArea.block)}
                aria-label={menuLabel}
              >
                <Glyph slot="moreHorizontal" fallback={MoreHorizontal} size="16px" />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner side="bottom" align="end" sideOffset={4}>
                  <Menu.Popup>
                    {foldedIdx.map((i) => (
                      <Menu.Item key={i} onClick={() => selectTab(i)}>
                        {labelOf(tabEls[i] as TabElement)}
                      </Menu.Item>
                    ))}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
        </BaseTabs.List>
      </div>
    );
  },
);

export const Tabs = { Root, List, Tab, Indicator, Panel };
