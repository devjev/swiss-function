import { expect, test } from "@playwright/experimental-ct-react";
import { DEFAULT_UNIT_PX as U } from "../../lib/useCssPx";
import type { ChatMessage } from "../Chat";
import { MenuBar } from "../MenuBar";
import { ChatDrawer } from "./ChatDrawer";
import { MegachatDemo } from "./Megachat.harness";

const messages: ChatMessage[] = [{ id: "1", role: "assistant", content: "Hello" }];

test("open shows the chat input in the pushed panel", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer defaultOpen messages={messages} onSubmit={() => {}}>
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await expect(c.getByText("app content")).toBeVisible();
  await expect(c.getByPlaceholder("Ask anything…")).toBeVisible();
  // The resize divider is present while open.
  await expect(c.getByRole("separator")).toBeVisible();
});

test("header has a fullscreen toggle and a close button", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer defaultOpen title="Assistant" messages={messages} onSubmit={() => {}}>
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await expect(c.getByRole("heading", { name: "Assistant" })).toBeVisible();
  await expect(c.getByRole("button", { name: "Close", exact: true })).toBeVisible();
  const fs = c.getByRole("button", { name: "Enter fullscreen" });
  await expect(fs).toBeVisible();
  await fs.click();
  await expect(c.getByRole("button", { name: "Exit fullscreen" })).toBeVisible();
});

test("thinking mounts the effect canvas", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer defaultOpen thinking messages={messages} onSubmit={() => {}}>
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await expect(c.locator("canvas")).toHaveCount(1);
});

test("forwards reveal to the inner Chat (mode=stream resolves streaming text fast)", async ({
  mount,
  page,
}) => {
  const content = "Streaming a fairly long assistant reply of many tokens indeed here";
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        messages={[{ id: "a", role: "assistant", content, isStreaming: true }]}
        onSubmit={() => {}}
        reveal={{ mode: "stream", tailLength: 3, charIntervalMs: 20 }}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await page.waitForTimeout(80);
  const txt = (await c.textContent()) ?? "";
  const resolved = txt.replace(/[▒▓█ ]/g, "");
  const nonWs = content.replace(/\s/g, "");
  // With reveal forwarded, stream mode has resolved almost everything already;
  // the default dramatic reveal would show only a few characters by now.
  expect(resolved.length).toBeGreaterThan(nonWs.length - 6);
});

test("centered: dragging one edge mirrors the other, keeping the column centered", async ({
  mount,
  page,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 420 }}>
      <ChatDrawer
        defaultOpen
        centered
        defaultSize={600}
        defaultChatWidth={300}
        minChatWidth={200}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  const left = c.getByRole("separator", { name: "Resize chat (left edge)" });
  const right = c.getByRole("separator", { name: "Resize chat (right edge)" });
  await expect(left).toBeVisible();
  await expect(right).toBeVisible();

  // The handle hairline sits at its box centre, on the column edge.
  const lb = await left.boundingBox();
  const rb = await right.boundingBox();
  if (!lb || !rb) throw new Error("missing boxes");
  const widthBefore = rb.x + rb.width / 2 - (lb.x + lb.width / 2);
  const midBefore = (lb.x + rb.x + (lb.width + rb.width) / 2) / 2;
  expect(Math.abs(widthBefore - 300)).toBeLessThan(3);

  // Drag the right edge 60px outward: the left edge mirrors, so the width
  // grows by 120 and the midpoint stays put.
  await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await page.mouse.down();
  await page.mouse.move(rb.x + rb.width / 2 + 60, rb.y + rb.height / 2, { steps: 6 });
  await page.mouse.up();

  const la = await left.boundingBox();
  const ra = await right.boundingBox();
  if (!la || !ra) throw new Error("missing boxes");
  const widthAfter = ra.x + ra.width / 2 - (la.x + la.width / 2);
  const midAfter = (la.x + ra.x + (la.width + ra.width) / 2) / 2;
  expect(Math.abs(widthAfter - 420)).toBeLessThan(3);
  expect(Math.abs(midAfter - midBefore)).toBeLessThan(2);
  await expect(right).toHaveAttribute("aria-valuenow", "420");
});

test("centered: arrow keys step the pressed edge, mirrored and clamped", async ({
  mount,
  page,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 420 }}>
      <ChatDrawer
        defaultOpen
        centered
        defaultSize={600}
        defaultChatWidth={300}
        minChatWidth={200}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  const right = c.getByRole("separator", { name: "Resize chat (right edge)" });
  await right.focus();
  // ArrowRight moves the right edge outward by 24; the mirror doubles it.
  await page.keyboard.press("ArrowRight");
  await expect(right).toHaveAttribute("aria-valuenow", "348");
  await page.keyboard.press("ArrowLeft");
  await expect(right).toHaveAttribute("aria-valuenow", "300");

  // On the left edge, ArrowLeft is the outward (grow) direction.
  const left = c.getByRole("separator", { name: "Resize chat (left edge)" });
  await left.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(left).toHaveAttribute("aria-valuenow", "348");

  // Shrinking clamps at minChatWidth.
  for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
  await expect(left).toHaveAttribute("aria-valuenow", "200");
});

test("the SplitPane divider wins the seam hit test (panel drag resizes, no text selection)", async ({
  mount,
  page,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 420 }}>
      <ChatDrawer
        defaultOpen
        defaultSize={400}
        minSize={200}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  const divider = c.getByRole("separator", { name: "Resize panel" });
  const db = await divider.boundingBox();
  if (!db) throw new Error("missing box");

  // Grab the divider at its centre (the seam line, where the panel's content
  // layer used to win the hit test) and drag left: the panel must grow.
  await page.mouse.move(db.x + db.width / 2, db.y + db.height / 2);
  await page.mouse.down();
  await page.mouse.move(db.x + db.width / 2 - 80, db.y + db.height / 2, { steps: 6 });
  await page.mouse.up();

  const after = await divider.boundingBox();
  if (!after) throw new Error("missing box");
  expect(db.x - after.x).toBeGreaterThan(60);
});

test("centered margins: content shows when wide, hides under marginMinWidth, returns", async ({
  mount,
  page,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 420 }}>
      <ChatDrawer
        defaultOpen
        centered
        defaultSize={600}
        defaultChatWidth={240}
        minChatWidth={200}
        marginMinWidth={120}
        margins={{ left: <div>left note</div>, right: <div>right note</div> }}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  // Gutters ≈ (552 − 240) / 2 = 156px ≥ 120 → visible on both sides.
  await expect(c.getByText("left note")).toBeVisible();
  await expect(c.getByText("right note")).toBeVisible();

  // Widen the chat until the gutters drop under the threshold: 240 + 2×50 =
  // 340 → gutters ≈ 106px < 120 → both sides hide, but stay mounted.
  const right = c.getByRole("separator", { name: "Resize chat (right edge)" });
  const rb = await right.boundingBox();
  if (!rb) throw new Error("missing box");
  await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await page.mouse.down();
  await page.mouse.move(rb.x + rb.width / 2 + 50, rb.y + rb.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(c.getByText("left note")).toBeHidden();
  await expect(c.getByText("right note")).toBeHidden();
  await expect(c.getByText("left note")).toHaveCount(1); // mounted, display: none

  // Shrink one keyboard step (340 − 48 = 292 → gutters ≈ 130px) → back.
  await right.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(c.getByText("left note")).toBeVisible();
  await expect(c.getByText("right note")).toBeVisible();
});

test("margins render only in centered mode", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 420 }}>
      <ChatDrawer
        defaultOpen
        margins={{ left: <div>left note</div> }}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await expect(c.getByText("left note")).toHaveCount(0);
});

test("non-centered has no edge handles", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 420 }}>
      <ChatDrawer defaultOpen messages={messages} onSubmit={() => {}}>
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  // Only the SplitPane divider remains.
  await expect(c.getByRole("separator")).toHaveCount(1);
});

test("forwards reveal={false}: streaming text lands as plain markdown", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        messages={[{ id: "a", role: "assistant", content: "Hello **world**", isStreaming: true }]}
        onSubmit={() => {}}
        reveal={false}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await expect(c.getByText("world")).toBeVisible();
  const txt = (await c.textContent()) ?? "";
  expect(/[▒▓█]/.test(txt)).toBe(false);
});

test("fullscreen is controllable from outside (expanded / onExpandedChange)", async ({ mount }) => {
  let reported: boolean | null = null;
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        title="Assistant"
        messages={messages}
        onSubmit={() => {}}
        expanded
        onExpandedChange={(next) => {
          reported = next;
        }}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  // Controlled on: the header shows the exit toggle without any click.
  const exit = c.getByRole("button", { name: "Exit fullscreen" });
  await expect(exit).toBeVisible();
  await exit.click();
  // Still controlled on; the change was reported for the owner to apply.
  await expect(c.getByRole("button", { name: "Exit fullscreen" })).toBeVisible();
  expect(reported).toBe(false);
});

test("megachat: maximized and centered, a left-edge drag mirrors to the right edge", async ({
  mount,
  page,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 420 }}>
      <ChatDrawer
        defaultOpen
        expanded
        centered
        defaultChatWidth={400}
        minChatWidth={200}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  // Maximized: the panel is a fixed viewport overlay.
  const fixed = await page.evaluate(() => {
    const el = document.querySelector('[class*="fullscreen"]');
    return el ? getComputedStyle(el).position : null;
  });
  expect(fixed).toBe("fixed");
  const left = c.getByRole("separator", { name: "Resize chat (left edge)" });
  const right = c.getByRole("separator", { name: "Resize chat (right edge)" });
  const lb = await left.boundingBox();
  const rb = await right.boundingBox();
  if (!lb || !rb) throw new Error("missing boxes");
  const widthBefore = rb.x + rb.width / 2 - (lb.x + lb.width / 2);
  const midBefore = (lb.x + rb.x + (lb.width + rb.width) / 2) / 2;
  expect(Math.abs(widthBefore - 400)).toBeLessThan(3);
  // Pull the LEFT edge 60px to the left: the right edge mirrors to the right.
  await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2);
  await page.mouse.down();
  await page.mouse.move(lb.x + lb.width / 2 - 60, lb.y + lb.height / 2, { steps: 6 });
  await page.mouse.up();
  const la = await left.boundingBox();
  const ra = await right.boundingBox();
  if (!la || !ra) throw new Error("missing boxes");
  const widthAfter = ra.x + ra.width / 2 - (la.x + la.width / 2);
  const midAfter = (la.x + ra.x + (la.width + ra.width) / 2) / 2;
  expect(Math.abs(widthAfter - 520)).toBeLessThan(3);
  expect(Math.abs(midAfter - midBefore)).toBeLessThan(2);
  expect(Math.abs(ra.x + ra.width / 2 - (rb.x + rb.width / 2) - 60)).toBeLessThan(3);
  await expect(left).toHaveAttribute("aria-valuenow", "520");
});

test("megachat: a reply widget dragged into a margin is saved there, and can be removed", async ({
  mount,
  page,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 1200, blockSize: 640 }}>
      <MegachatDemo persist={false} />
    </div>,
  );
  const widget = c.locator('[data-widget="aum"]').first();
  await expect(widget).toBeVisible();
  const leftShelf = c.locator('[data-shelf="left"]');
  await expect(leftShelf.locator("[data-saved]")).toHaveCount(0);
  await widget.dragTo(leftShelf);
  await expect(leftShelf.locator("[data-saved]")).toHaveCount(1);
  await expect(leftShelf.locator('[data-saved="aum"]')).toBeVisible();
  // Saving copies: the reply keeps its widget.
  await expect(widget).toBeVisible();
  // Dropping it again on the same shelf does not duplicate it.
  await widget.dragTo(leftShelf);
  await expect(leftShelf.locator("[data-saved]")).toHaveCount(1);
  // The other shelf takes its own copy.
  await c.locator('[data-widget="flows-chart"]').first().dragTo(c.locator('[data-shelf="right"]'));
  await expect(c.locator('[data-shelf="right"] [data-saved]')).toHaveCount(1);
  await page.getByRole("button", { name: "Remove AUM" }).click();
  await expect(leftShelf.locator("[data-saved]")).toHaveCount(0);
});

test("the menu slot sits between the title and the actions", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        title="Assistant"
        menu={<div data-testid="bar">bar</div>}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  const order = await c.evaluate((root) => {
    const title = root.querySelector("h2");
    const bar = root.querySelector('[data-testid="bar"]');
    const close = root.querySelector('button[aria-label="Close"]');
    if (!title || !bar || !close) return "missing";
    const after = (a: Element, b: Element) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    return after(title, bar) && after(bar, close) ? "title, bar, actions" : "wrong";
  });
  expect(order).toBe("title, bar, actions");
});

test("a MenuBar dropdown in the header of the maximized panel paints above it", async ({
  mount,
  page,
}) => {
  await mount(
    <div style={{ inlineSize: 900, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        defaultExpanded
        title="Assistant"
        menu={
          <MenuBar.Root transparent>
            <MenuBar.Menu>
              <MenuBar.Trigger>Conversation</MenuBar.Trigger>
              <MenuBar.Content>
                <MenuBar.Item>Rename</MenuBar.Item>
              </MenuBar.Content>
            </MenuBar.Menu>
          </MenuBar.Root>
        }
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await page.getByRole("menuitem", { name: "Conversation" }).click();
  const item = page.getByRole("menuitem", { name: "Rename" });
  await expect(item).toBeVisible();
  // The popup is in the top layer, above the full-screen panel, and it is the
  // element under the pointer (the panel does not cover it).
  const stacked = await item.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { topLayer: !!el.closest(":popover-open"), hitInside: !!hit && el.contains(hit) };
  });
  expect(stacked).toEqual({ topLayer: true, hitInside: true });
  await item.hover();
  await expect(item).toHaveCSS("background-color", /.+/);
});

test("chatAlign left: one free-edge handle, the column flush left, a drag moves that edge alone", async ({
  mount,
  page,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 420 }}>
      <ChatDrawer
        defaultOpen
        expanded
        centered
        chatAlign="left"
        defaultChatWidth={400}
        minChatWidth={200}
        margins={{ left: <div data-testid="m-left" />, right: <div data-testid="m-right" /> }}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await expect(c.getByRole("separator", { name: "Resize chat (left edge)" })).toHaveCount(0);
  await expect(c.getByTestId("m-left")).toHaveCount(0);
  await expect(c.getByTestId("m-right")).toBeAttached();
  const right = c.getByRole("separator", { name: "Resize chat (right edge)" });
  // The column starts at the body's left edge.
  const flush = await right.evaluate((el) => {
    const body = el.parentElement as HTMLElement;
    const column = body.querySelector('[class*="centerColumn"]') as HTMLElement;
    return Math.abs(column.getBoundingClientRect().left - body.getBoundingClientRect().left);
  });
  expect(flush).toBeLessThan(1);
  const rb = await right.boundingBox();
  if (!rb) throw new Error("missing box");
  await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await page.mouse.down();
  await page.mouse.move(rb.x + rb.width / 2 + 60, rb.y + rb.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(right).toHaveAttribute("aria-valuenow", "460");
  const ra = await right.boundingBox();
  if (!ra) throw new Error("missing box");
  expect(Math.abs(ra.x - rb.x - 60)).toBeLessThan(3);
});

test("megachat: aligning the chat left leaves one masonry shelf on the right", async ({
  mount,
  page,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 1100, blockSize: 480 }}>
      <MegachatDemo persist={false} />
    </div>,
  );
  await expect(c.locator("[data-shelf]")).toHaveCount(2);
  await page.getByRole("button", { name: "Chat on the left" }).click();
  await expect(c.locator("[data-shelf]")).toHaveCount(1);
  const shelf = c.locator('[data-shelf="right"]');
  await expect(shelf).toHaveAttribute("data-layout", "masonry");
  await expect(page.getByRole("button", { name: "Chat on the left" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await c.locator('[data-widget="aum"]').first().dragTo(shelf);
  await c.locator('[data-widget="flows"]').first().dragTo(shelf);
  await expect(shelf.locator("[data-saved]")).toHaveCount(2);
  // Both saved widgets are visible (measured and placed), neither on top of the other.
  const boxes = await shelf.locator("[data-saved]").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width) };
    }),
  );
  expect(boxes).toHaveLength(2);
  expect(boxes[0]).not.toEqual(boxes[1]);
  await page.getByRole("button", { name: "Chat centered" }).click();
  await expect(c.locator("[data-shelf]")).toHaveCount(2);
});

test("marginGap sets the gutter between margin content and the column", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        expanded
        centered
        defaultChatWidth={400}
        marginGap={2}
        margins={{ left: <div data-testid="m-left">left</div>, right: <div>right</div> }}
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  const gap = await c.getByTestId("m-left").evaluate((el) => {
    const content = el.parentElement as HTMLElement;
    const column = content
      .closest('[class*="centerBody"]')
      ?.querySelector('[class*="centerColumn"]');
    if (!column) return -1;
    return column.getBoundingClientRect().left - el.getBoundingClientRect().right;
  });
  expect(Math.abs(gap - 2 * U)).toBeLessThan(1);
});

test("minimap reaches the panel's transcript", async ({ mount }) => {
  const talk: ChatMessage[] = Array.from({ length: 8 }, (_, i) =>
    i % 2 === 0
      ? { id: `q-${i}`, role: "user" as const, content: `Question ${i / 2 + 1}` }
      : {
          id: `a-${i}`,
          role: "assistant" as const,
          content: "An answer, a few lines long.\n\nAnd a second paragraph.",
        },
  );
  const c = await mount(
    <div style={{ inlineSize: 900, blockSize: 400 }}>
      <ChatDrawer defaultOpen minimap messages={talk} onSubmit={() => {}}>
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  // The rail, with the questions as its labels, inside the panel.
  await expect(c.getByRole("scrollbar")).toHaveCount(1);
  await expect(c.getByRole("button", { name: "Question 1" })).toBeVisible();
  expect(
    await c.getByTestId("chat-messages").evaluate((el) => getComputedStyle(el).scrollbarWidth),
  ).toBe("none");
});

test("fullscreen pads the panel by the safe-area insets (issue #110)", async ({ mount, page }) => {
  // Emulation has no safe areas; the tokens that carry them are set by hand.
  await page.addStyleTag({
    content:
      ":root { --sf-safe-top: 47px; --sf-safe-right: 0px; --sf-safe-bottom: 34px; --sf-safe-left: 0px; }",
  });
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer defaultOpen title="Assistant" messages={messages} onSubmit={() => {}} expanded>
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  const exit = c.getByRole("button", { name: "Exit fullscreen" });
  await expect(exit).toBeVisible();
  const box = await exit.boundingBox();
  // The header starts under the notch.
  expect(box?.y ?? 0).toBeGreaterThanOrEqual(47);
});

test("thinking shows the chat's working indicator; Escape interrupts and keeps full screen", async ({
  mount,
  page,
}) => {
  let interrupts = 0;
  let reported: boolean | null = null;
  await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        defaultExpanded
        thinking
        messages={messages}
        onSubmit={() => {}}
        onInterrupt={() => interrupts++}
        onExpandedChange={(next) => {
          reported = next;
        }}
        footer={[{ left: "~/app", right: "model" }]}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  // `working` defaults to `thinking`, and the footer reaches the chat.
  await expect(page.locator("form").getByRole("status")).toContainText("Working");
  await expect(page.getByText("model", { exact: true })).toBeVisible();
  // One Escape is one action: it interrupts the run and leaves full screen on.
  await page.locator("textarea").press("Escape");
  expect(interrupts).toBe(1);
  expect(reported).toBe(null);
  await expect(page.getByRole("button", { name: "Exit fullscreen" })).toBeVisible();
});

test('variant="log": the chat fills the panel with no gutter and no frame, the header ruled', async ({
  mount,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        variant="log"
        title="Assistant"
        messages={messages}
        onSubmit={() => {}}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  const fit = await c.evaluate((root) => {
    const chat = root.querySelector('[data-variant="log"][data-frame]') as HTMLElement;
    const panel = chat.closest('[data-variant="log"]:not([data-frame])') as HTMLElement;
    const header = panel.querySelector("h2")?.parentElement as HTMLElement;
    const c = chat.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const h = header.getBoundingClientRect();
    return {
      sides: [Math.round(c.left - p.left), Math.round(p.right - c.right)],
      bottom: Math.round(p.bottom - c.bottom),
      underHeader: Math.round(c.top - h.bottom),
      border: getComputedStyle(chat).borderTopWidth,
      shadow: getComputedStyle(chat).boxShadow,
      rule: getComputedStyle(header).borderBottomWidth,
      headerHeight: Math.round(h.height),
    };
  });
  expect(fit.sides).toEqual([0, 0]);
  expect(fit.bottom).toBe(0);
  expect(fit.underHeader).toBe(0);
  expect(fit.border).toBe("0px");
  expect(fit.shadow).toBe("none");
  expect(fit.rule).toBe("1px");
  expect(fit.headerHeight).toBe(2 * U);
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("with the keyboard up, the panel keeps its header in view and its editor on the keyboard", async ({
    mount,
    page,
  }) => {
    await mount(
      <div style={{ inlineSize: "100vw", blockSize: "100dvh" }}>
        <ChatDrawer
          defaultOpen
          defaultExpanded
          title="Assistant"
          messages={messages}
          onSubmit={() => {}}
        >
          <div>app content</div>
        </ChatDrawer>
      </div>,
    );
    const field = page.locator("textarea");
    await field.tap();
    // A 300px keyboard, then the page panned 100px to show the field, as iOS
    // does: the visual viewport reports both.
    const keyboard = 300;
    await page.evaluate((px) => {
      const viewport = window.visualViewport;
      if (!viewport) throw new Error("no visualViewport");
      const full = document.documentElement.clientHeight;
      Object.defineProperty(viewport, "height", { configurable: true, get: () => full - px });
      viewport.dispatchEvent(new Event("resize"));
    }, keyboard);
    const place = () =>
      page.evaluate(() => {
        const vv = window.visualViewport as VisualViewport;
        const header = document.querySelector("h2") as HTMLElement;
        const editor = document.querySelector("textarea") as HTMLElement;
        return {
          visibleTop: vv.offsetTop,
          visibleBottom: vv.offsetTop + vv.height,
          headerTop: header.getBoundingClientRect().top,
          editorBottom: editor.getBoundingClientRect().bottom,
        };
      });
    await expect.poll(async () => (await place()).editorBottom).toBeLessThanOrEqual(844 - keyboard);
    const up = await place();
    expect(up.headerTop).toBeGreaterThanOrEqual(up.visibleTop);
    // Within a unit of the keyboard: the editor sits on it, not halfway up.
    expect(up.visibleBottom - up.editorBottom).toBeLessThan(2 * 24);

    await page.evaluate(() => {
      const viewport = window.visualViewport as VisualViewport;
      Object.defineProperty(viewport, "offsetTop", { configurable: true, get: () => 100 });
      viewport.dispatchEvent(new Event("scroll"));
    });
    await expect.poll(async () => (await place()).headerTop).toBeGreaterThanOrEqual(100);
    const panned = await place();
    expect(panned.editorBottom).toBeLessThanOrEqual(panned.visibleBottom);

    // The keyboard goes down: the panel is whole again.
    await page.evaluate(() => {
      const viewport = window.visualViewport as VisualViewport;
      Object.defineProperty(viewport, "offsetTop", { configurable: true, get: () => 0 });
      Object.defineProperty(viewport, "height", {
        configurable: true,
        get: () => document.documentElement.clientHeight,
      });
      viewport.dispatchEvent(new Event("resize"));
    });
    await expect.poll(async () => (await place()).editorBottom).toBeGreaterThan(844 - 100);
  });
});

test("full screen fills the window in a narrow container, where the panel overlays", async ({
  mount,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const c = await mount(
    <div style={{ inlineSize: 300, blockSize: 400 }}>
      <ChatDrawer defaultOpen title="Assistant" messages={messages} onSubmit={() => {}}>
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await c.getByRole("button", { name: "Enter fullscreen" }).click();
  const box = await page.getByRole("button", { name: "Exit fullscreen" }).evaluate((el) => {
    let panel = el as HTMLElement;
    while (panel.parentElement && getComputedStyle(panel).position !== "fixed") {
      panel = panel.parentElement;
    }
    const r = panel.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height].map(Math.round);
  });
  expect(box).toEqual([0, 0, 390, 844]);
});

test("a closed drawer is inert: Tab passes its field, which keeps its draft", async ({
  mount,
  page,
}) => {
  const drawer = (open: boolean) => (
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer open={open} messages={messages} onSubmit={() => {}}>
        <button type="button">in app</button>
      </ChatDrawer>
      <button type="button">after</button>
    </div>
  );
  const c = await mount(drawer(true));
  const field = c.locator("textarea");
  await field.fill("a draft");
  await c.update(drawer(false));
  await expect.poll(() => field.evaluate((el) => el.closest("[inert]") !== null)).toBe(true);
  await c.getByRole("button", { name: "in app" }).focus();
  await page.keyboard.press("Tab");
  await expect(c.getByRole("button", { name: "after" })).toBeFocused();
  await c.update(drawer(true));
  await expect(field).toHaveValue("a draft");
  await field.focus();
  await expect(field).toBeFocused();
});

test("Close in full screen leaves full screen, and a closed drawer never shows it", async ({
  mount,
  page,
}) => {
  const reports: boolean[] = [];
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 400 }}>
      <ChatDrawer
        defaultOpen
        title="Assistant"
        messages={messages}
        onSubmit={() => {}}
        expanded
        onExpandedChange={(next) => reports.push(next)}
      >
        <div>app content</div>
      </ChatDrawer>
    </div>,
  );
  await c.getByRole("button", { name: "Close", exact: true }).click();
  // Reported for the owner, who keeps `expanded` on here: the closed panel
  // collapses all the same instead of staying over the page, inert.
  expect(reports).toEqual([false]);
  await page.waitForTimeout(320);
  const panel = await c.locator("textarea").evaluate((el) => {
    const p = el.closest("[inert]") as HTMLElement | null;
    return p && { position: getComputedStyle(p).position, width: p.getBoundingClientRect().width };
  });
  expect(panel?.position).not.toBe("fixed");
  expect(panel?.width ?? 999).toBeLessThan(2);
});
