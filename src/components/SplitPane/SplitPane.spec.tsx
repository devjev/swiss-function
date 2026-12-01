import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { SplitPane } from "./SplitPane";

/** Whether Chromium's accessibility tree exposes a node of this name.
 *  Playwright's role queries do not honour `inert`, so this asks the browser. */
async function exposed(page: Page, name: string): Promise<boolean> {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  await cdp.detach();
  return nodes.some((node) => !node.ignored && node.name?.value === name);
}

test("open shows the panel + a divider; closed collapses the panel", async ({ mount, page }) => {
  const c = await mount(
    <div style={{ inlineSize: 700, blockSize: 300 }}>
      <SplitPane defaultOpen side="right" defaultSize={300}>
        <SplitPane.Main>
          <div>main</div>
        </SplitPane.Main>
        <SplitPane.Panel data-testid="panel">
          <div>panel body</div>
        </SplitPane.Panel>
      </SplitPane>
    </div>,
  );
  await expect(c.getByRole("separator")).toBeVisible();
  const open = await c.getByTestId("panel").evaluate((el) => el.getBoundingClientRect().width);
  expect(open).toBeGreaterThan(250);

  // Close it: the divider goes away and the panel collapses to ~0.
  await c.update(
    <div style={{ inlineSize: 700, blockSize: 300 }}>
      <SplitPane open={false} side="right" defaultSize={300}>
        <SplitPane.Main>
          <div>main</div>
        </SplitPane.Main>
        <SplitPane.Panel data-testid="panel">
          <div>panel body</div>
        </SplitPane.Panel>
      </SplitPane>
    </div>,
  );
  await expect(c.getByRole("separator")).toHaveCount(0);
  await page.waitForTimeout(320); // let the collapse transition finish
  const closed = await c.getByTestId("panel").evaluate((el) => el.getBoundingClientRect().width);
  expect(closed).toBeLessThan(2);
});

test("dragging the divider toward the main pane grows the panel", async ({ mount, page }) => {
  const c = await mount(
    <div style={{ inlineSize: 700, blockSize: 300 }}>
      <SplitPane defaultOpen side="right" defaultSize={300} minSize={150} maxSize={600}>
        <SplitPane.Main>
          <div>main</div>
        </SplitPane.Main>
        <SplitPane.Panel data-testid="panel">
          <div>panel body</div>
        </SplitPane.Panel>
      </SplitPane>
    </div>,
  );
  const panel = c.getByTestId("panel");
  const before = await panel.boundingBox();
  const sep = await c.getByRole("separator").boundingBox();
  if (!before || !sep) throw new Error("missing boxes");

  // Right-edge panel: dragging the divider LEFT widens it.
  await page.mouse.move(sep.x + sep.width / 2, sep.y + sep.height / 2);
  await page.mouse.down();
  await page.mouse.move(sep.x + sep.width / 2 - 90, sep.y + sep.height / 2, { steps: 6 });
  await page.mouse.up();

  const after = await panel.boundingBox();
  if (!after) throw new Error("missing box");
  expect(after.width).toBeGreaterThan(before.width + 60);
});

test("a percentage panel keeps its share when the container resizes", async ({ mount }) => {
  const c = await mount(
    <div data-testid="wrap" style={{ inlineSize: 800, blockSize: 300 }}>
      <SplitPane defaultOpen side="right" defaultSize="30%" minSize={100}>
        <SplitPane.Main>
          <div>main</div>
        </SplitPane.Main>
        <SplitPane.Panel data-testid="panel">
          <div>panel</div>
        </SplitPane.Panel>
      </SplitPane>
    </div>,
  );
  const panel = c.getByTestId("panel");
  await expect.poll(async () => Math.round((await panel.boundingBox())?.width ?? 0)).toBe(240);
  await c.evaluate((el) => {
    (el as HTMLElement).style.inlineSize = "500px";
  });
  await expect.poll(async () => Math.round((await panel.boundingBox())?.width ?? 0)).toBe(150);
});

test("a px panel is clamped to a container that shrinks below it, and comes back", async ({
  mount,
}) => {
  const c = await mount(
    <div data-testid="wrap" style={{ inlineSize: 700, blockSize: 300 }}>
      <SplitPane
        defaultOpen
        side="right"
        defaultSize={320}
        minSize={100}
        minMainSize={96}
        // The push clamp is under test; without this a 300px container overlays.
        overlayAt={false}
      >
        <SplitPane.Main>
          <div>main</div>
        </SplitPane.Main>
        <SplitPane.Panel data-testid="panel">
          <div>panel</div>
        </SplitPane.Panel>
      </SplitPane>
    </div>,
  );
  const panel = c.getByTestId("panel");
  await expect.poll(async () => Math.round((await panel.boundingBox())?.width ?? 0)).toBe(320);
  await c.evaluate((el) => {
    (el as HTMLElement).style.inlineSize = "300px";
  });
  // 300 minus the 96px main minimum.
  await expect.poll(async () => Math.round((await panel.boundingBox())?.width ?? 0)).toBe(204);
  await c.evaluate((el) => {
    (el as HTMLElement).style.inlineSize = "700px";
  });
  await expect.poll(async () => Math.round((await panel.boundingBox())?.width ?? 0)).toBe(320);
});

test("a controlled size follows the pointer during a drag and reports px and fraction", async ({
  mount,
  page,
}) => {
  const reports: Array<[number, number]> = [];
  const c = await mount(
    <div style={{ inlineSize: 800, blockSize: 300 }}>
      <SplitPane
        defaultOpen
        side="right"
        size={200}
        minSize={100}
        onSizeChange={(px, fraction) => {
          reports.push([Math.round(px), Math.round(fraction * 100) / 100]);
        }}
      >
        <SplitPane.Main>
          <div>main</div>
        </SplitPane.Main>
        <SplitPane.Panel data-testid="panel">
          <div>panel</div>
        </SplitPane.Panel>
      </SplitPane>
    </div>,
  );
  const panel = c.getByTestId("panel");
  await expect.poll(async () => Math.round((await panel.boundingBox())?.width ?? 0)).toBe(200);
  const sep = await c.getByRole("separator").boundingBox();
  if (!sep) throw new Error("no separator");
  await page.mouse.move(sep.x + sep.width / 2, sep.y + sep.height / 2);
  await page.mouse.down();
  await page.mouse.move(sep.x + sep.width / 2 - 100, sep.y + sep.height / 2, { steps: 5 });
  // Mid-drag the panel follows the pointer even though the size is controlled.
  await expect.poll(async () => Math.round((await panel.boundingBox())?.width ?? 0)).toBe(300);
  await page.mouse.up();
  // Released: back to the controlled 200 until the owner applies the report.
  await expect.poll(async () => Math.round((await panel.boundingBox())?.width ?? 0)).toBe(200);
  expect(reports).toEqual([[300, 0.38]]);
});

// --- Overlay: a container too narrow for two panes ---------------------------

const narrow = (props: { overlayAt?: number | false } = {}) => (
  <div style={{ inlineSize: 360, blockSize: 300 }}>
    <SplitPane defaultOpen side="right" defaultSize={300} {...props}>
      <SplitPane.Main data-testid="main">
        <div>main</div>
      </SplitPane.Main>
      <SplitPane.Panel data-testid="panel">
        <button type="button">in panel</button>
      </SplitPane.Panel>
    </SplitPane>
  </div>
);

test("under overlayAt the panel lies over the main pane, which keeps the container", async ({
  mount,
}) => {
  const c = await mount(narrow());
  // No divider, and the main pane is the full 360px with the panel on top.
  await expect(c.getByRole("separator")).toHaveCount(0);
  const main = await c.getByTestId("main").boundingBox();
  const panel = await c.getByTestId("panel").boundingBox();
  expect(main?.width).toBe(360);
  expect(panel?.width).toBe(300);
  // Flush with the container's far edge, a strip of the main pane left to tap.
  expect(panel && main && panel.x + panel.width).toBe(main && main.x + main.width);
  expect(await c.getByTestId("panel").evaluate((el) => getComputedStyle(el).position)).toBe(
    "absolute",
  );
});

test("a tap on the strip beside an overlaid panel closes it", async ({ mount, page }) => {
  const c = await mount(narrow());
  const main = await c.getByTestId("main").boundingBox();
  if (!main) throw new Error("no main pane");
  await page.mouse.click(main.x + 20, main.y + 150);
  await page.waitForTimeout(320);
  expect((await c.getByTestId("panel").boundingBox())?.width ?? 0).toBeLessThan(2);
});

test("Escape inside an overlaid panel closes it", async ({ mount, page }) => {
  const c = await mount(narrow());
  await c.getByRole("button", { name: "in panel" }).focus();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(320);
  expect((await c.getByTestId("panel").boundingBox())?.width ?? 0).toBeLessThan(2);
});

test("overlayAt={false} keeps pushing at every width", async ({ mount }) => {
  const c = await mount(narrow({ overlayAt: false }));
  await expect(c.getByRole("separator")).toBeVisible();
  const main = await c.getByTestId("main").boundingBox();
  expect(main?.width).toBeLessThan(120);
});

test("mounted hidden, as in a tab panel, it overlays once shown in a narrow container", async ({
  mount,
}) => {
  const c = await mount(<div style={{ display: "none" }}>{narrow()}</div>);
  await c.evaluate((el) => {
    (el as HTMLElement).style.display = "";
  });
  await expect(c.getByRole("separator")).toHaveCount(0);
  await expect
    .poll(() => c.getByTestId("panel").evaluate((el) => getComputedStyle(el).position))
    .toBe("absolute");
});

// --- A closed panel is out of reach -------------------------------------------

const withField = (open: boolean, props: { overlayAt?: number | false } = {}) => (
  <div style={{ inlineSize: 700, blockSize: 300 }}>
    <button type="button">before</button>
    <SplitPane open={open} side="right" defaultSize={300} {...props}>
      <SplitPane.Main>
        <button type="button">in main</button>
      </SplitPane.Main>
      <SplitPane.Panel data-testid="panel">
        <input aria-label="Draft" />
      </SplitPane.Panel>
    </SplitPane>
    <button type="button">after</button>
  </div>
);

test("a closed panel is inert: Tab passes it and it leaves the accessibility tree", async ({
  mount,
  page,
}) => {
  const c = await mount(withField(false));
  const panel = c.getByTestId("panel");
  await expect(panel).toHaveAttribute("inert", "");
  // Still mounted, so its state survives.
  await expect(panel.locator("input")).toHaveCount(1);
  await c.getByRole("button", { name: "in main" }).focus();
  await page.keyboard.press("Tab");
  await expect(c.getByRole("button", { name: "after" })).toBeFocused();
  expect(await exposed(page, "Draft")).toBe(false);
  expect(await exposed(page, "in main")).toBe(true);
});

test("closing makes the panel inert at once; opening lifts it at once, the content kept", async ({
  mount,
  page,
}) => {
  const c = await mount(withField(true));
  const panel = c.getByTestId("panel");
  const field = c.getByRole("textbox", { name: "Draft" });
  await expect(panel).not.toHaveAttribute("inert");
  await field.fill("half a sentence");

  await c.update(withField(false));
  // Inert while it still animates closed.
  await expect(panel).toHaveAttribute("inert", "");
  expect(await panel.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(2);
  await page.waitForTimeout(320);

  await c.update(withField(true));
  // Not inert while it animates open: the field takes focus at once.
  const opening = await panel.evaluate((el) => {
    const input = el.querySelector("input") as HTMLInputElement;
    input.focus();
    return {
      inert: (el as HTMLElement).inert,
      focused: document.activeElement === input,
      width: el.getBoundingClientRect().width,
      value: input.value,
    };
  });
  expect(opening.inert).toBe(false);
  expect(opening.focused).toBe(true);
  expect(opening.width).toBeLessThan(300);
  expect(opening.value).toBe("half a sentence");
});

test("an overlaid panel closed by Escape is inert", async ({ mount, page }) => {
  const c = await mount(narrow());
  const panel = c.getByTestId("panel");
  await expect(panel).not.toHaveAttribute("inert");
  await c.getByRole("button", { name: "in panel" }).focus();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveAttribute("inert", "");
  await expect(c.getByRole("button", { name: "in panel" })).not.toBeFocused();
  expect(await exposed(page, "in panel")).toBe(false);
  await expect(panel.locator("button")).toHaveCount(1);
});
