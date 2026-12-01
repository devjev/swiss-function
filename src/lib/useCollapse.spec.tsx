import { expect, test } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { CollapseProbe } from "./useCollapse.harness";

/** Hide or show the mounted host, as a tab panel with `keepMounted` does. */
const display = (host: Locator, value: "none" | "") =>
  host.evaluate((el, v) => {
    (el as HTMLElement).style.display = v;
  }, value);

/** Two frames: the observer has fired and React has rendered what it set. */
const frames = (page: Page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

for (const collapseAt of ["900px", 45] as const) {
  test(`mounted hidden, it collapses once shown narrower than collapseAt (${collapseAt})`, async ({
    mount,
    page,
  }) => {
    // 45 units are 900px at the default density.
    const host = await mount(
      <div style={{ display: "none" }}>
        <CollapseProbe width={763} collapseAt={collapseAt} />
      </div>,
    );
    const probe = host.getByTestId("probe");
    await frames(page);
    await expect(probe).toHaveAttribute("data-collapsed", "false");
    await display(host, "");
    await expect(probe).toHaveAttribute("data-collapsed", "true");
  });
}

test("a measure taken while hidden keeps the last answer", async ({ mount, page }) => {
  const host = await mount(
    <div>
      <CollapseProbe width={1000} collapseAt="900px" />
    </div>,
  );
  const probe = host.getByTestId("probe");
  await expect(probe).toHaveAttribute("data-collapsed", "false");
  // Hidden, the element measures 0, which is narrower than anything.
  await display(host, "none");
  await frames(page);
  await expect(probe).toHaveAttribute("data-collapsed", "false");
  await display(host, "");
  await frames(page);
  await expect(probe).toHaveAttribute("data-collapsed", "false");
});

test("a collapsed element stays collapsed while hidden and once shown", async ({ mount, page }) => {
  const host = await mount(
    <div>
      <CollapseProbe width={600} collapseAt="900px" />
    </div>,
  );
  const probe = host.getByTestId("probe");
  await expect(probe).toHaveAttribute("data-collapsed", "true");
  await display(host, "none");
  await frames(page);
  await expect(probe).toHaveAttribute("data-collapsed", "true");
  await display(host, "");
  await frames(page);
  await expect(probe).toHaveAttribute("data-collapsed", "true");
});
