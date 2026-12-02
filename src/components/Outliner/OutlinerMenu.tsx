import { Fragment, type ReactNode, type RefObject, useEffect } from "react";
import { Menu } from "../Menu";
import styles from "./Outliner.module.css";
import type { OutlinerMenuItem } from "./types";

export interface OutlinerMenuProps {
  /** Where the menu opens, in the viewport. */
  at: { x: number; y: number };
  open: boolean;
  items: readonly OutlinerMenuItem[];
  /** Give the first item the focus as the menu opens, so that Enter chooses
   *  it: for a menu opened from a key. */
  focusFirst: boolean;
  /** The popup, so the outline can tell a focus in its menu from one that
   *  left it. */
  popupRef: RefObject<HTMLDivElement | null>;
  /** The element that takes the focus when the menu closes; `false` leaves the
   *  focus where it is. */
  finalFocus: () => HTMLElement | false;
  /** The menu asks to close, for Base UI's `reason` (`"item-press"`,
   *  `"escape-key"`, `"outside-press"`, ...). */
  onClose: (reason: string) => void;
}

/** The items between two rules. A run that starts with a heading is a group. */
function runs(items: readonly OutlinerMenuItem[]): OutlinerMenuItem[][] {
  const out: OutlinerMenuItem[][] = [];
  for (const item of items) {
    const last = out[out.length - 1];
    if (!last || item.separatorBefore || item.group) out.push([item]);
    else last.push(item);
  }
  return out;
}

/**
 * The block menu: one menu for the whole outline, opened at a point (the key's
 * corner, the pointer, the row's start). A module of its own, loaded with the
 * first opening.
 */
export default function OutlinerMenu({
  at,
  open,
  items,
  focusFirst,
  popupRef,
  finalFocus,
  onClose,
}: OutlinerMenuProps) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: `at` stands for each opening
  useEffect(() => {
    if (!open || !focusFirst) return;
    // After the popup has taken the focus, which it does as it mounts.
    const frame = requestAnimationFrame(() => {
      popupRef.current
        ?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, focusFirst, at, popupRef]);
  const anchor = {
    getBoundingClientRect: () => DOMRect.fromRect({ x: at.x, y: at.y, width: 0, height: 0 }),
  };
  const entry = (item: OutlinerMenuItem): ReactNode => (
    <Menu.Item
      key={item.id}
      className={styles.menuItem}
      disabled={item.disabled}
      data-tone={item.tone}
      data-menu-item={item.id}
      aria-keyshortcuts={item.shortcut}
      onClick={item.onSelect}
    >
      <span>{item.label}</span>
      {item.shortcut && <span className={styles.menuShortcut}>{item.shortcut}</span>}
    </Menu.Item>
  );
  return (
    <Menu.Root open={open} onOpenChange={(next, details) => !next && onClose(details.reason)}>
      {/* The menu has no button of its own: it opens from a row's key, a right
          click, a long press or a key, at the point they give. */}
      <Menu.Trigger className={styles.menuTrigger} aria-hidden="true" tabIndex={-1} />
      <Menu.Portal>
        <Menu.Positioner anchor={anchor} side="bottom" align="start" sideOffset={2}>
          <Menu.Popup
            ref={popupRef}
            className={styles.menuPopup}
            finalFocus={finalFocus}
            aria-label="Block menu"
          >
            {runs(items).map((run, index) => {
              const first = run[0] as OutlinerMenuItem;
              return (
                <Fragment key={first.id}>
                  {index > 0 && <Menu.Separator />}
                  {first.group ? (
                    <Menu.Group>
                      <Menu.GroupLabel>{first.group}</Menu.GroupLabel>
                      {run.map(entry)}
                    </Menu.Group>
                  ) : (
                    run.map(entry)
                  )}
                </Fragment>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
