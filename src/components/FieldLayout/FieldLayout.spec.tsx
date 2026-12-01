import { expect, test } from "@playwright/experimental-ct-react";
import { DEFAULT_UNIT_PX } from "../../lib/useCssPx";
import { DatePicker } from "../DatePicker";
import { Input } from "../Input";
import { TextEdit } from "../TextEdit";
import { FieldLayout } from "./FieldLayout";

// The unit is 1.5rem = 24px at the default root font size.
// One --sf-unit in px at the default density.
const U = DEFAULT_UNIT_PX;

test("a rigid field holds its whole-unit width; a row with a filler justifies", async ({
  mount,
}) => {
  const c = await mount(
    <div style={{ width: 720 }}>
      <FieldLayout padding={1}>
        <FieldLayout.Section data-testid="sec">
          <FieldLayout.Field label="Ticker" kind="rigid" width={8}>
            <Input aria-label="Ticker" defaultValue="GEF" />
          </FieldLayout.Field>
          <FieldLayout.Field label="Name">
            <Input aria-label="Name" defaultValue="Fund" />
          </FieldLayout.Field>
          <FieldLayout.Filler data-testid="filler" />
        </FieldLayout.Section>
      </FieldLayout>
    </div>,
  );

  // The rigid control is exactly 8u wide.
  const ticker = c.getByRole("textbox", { name: "Ticker" });
  const tickerBox = await ticker.boundingBox();
  if (!tickerBox) throw new Error("no ticker box");
  expect(tickerBox.width).toBeCloseTo(8 * U, 0);

  // The row justifies: the trailing filler's right edge meets the section's
  // right content edge (everything wide enough to be one line).
  const sec = c.getByTestId("sec");
  const filler = c.getByTestId("filler");
  const [secBox, fillerBox] = await Promise.all([sec.boundingBox(), filler.boundingBox()]);
  if (!secBox || !fillerBox) throw new Error("no box");
  expect(fillerBox.x + fillerBox.width).toBeCloseTo(secBox.x + secBox.width, 0);
});

function threeFields() {
  return (
    <FieldLayout>
      <FieldLayout.Section data-testid="sec">
        <FieldLayout.Field label="A">
          <Input aria-label="A" />
        </FieldLayout.Field>
        <FieldLayout.Field label="B">
          <Input aria-label="B" />
        </FieldLayout.Field>
        <FieldLayout.Field label="C">
          <Input aria-label="C" />
        </FieldLayout.Field>
      </FieldLayout.Section>
    </FieldLayout>
  );
}

test("wide: three flexible fields share one line (flex-wrap breaks on the 14u basis)", async ({
  mount,
}) => {
  // Three 14u-basis fields share a line only past ~1104px (3×336 + 2×24 gap +
  // 2×24 pad) — wrapping is basis-driven, not min-driven.
  const c = await mount(<div style={{ width: 1140 }}>{threeFields()}</div>);
  const [a, b, cc] = await Promise.all(
    ["A", "B", "C"].map((n) => c.getByRole("textbox", { name: n }).boundingBox()),
  );
  expect(a?.y).toBeCloseTo(b?.y ?? -1, 0);
  expect(b?.y).toBeCloseTo(cc?.y ?? -1, 0);
});

test("narrow: rows carry fewer fields and keep strict source order", async ({ mount }) => {
  const c = await mount(<div style={{ width: 360 }}>{threeFields()}</div>);
  const [a, b, cc] = await Promise.all(
    ["A", "B", "C"].map((n) => c.getByRole("textbox", { name: n }).boundingBox()),
  );
  if (!a || !b || !cc) throw new Error("no box");
  // Each stands alone at this width; strict source order means they stack A→B→C
  // top to bottom (never reordered, unlike a grid dense pack).
  expect(b.y).toBeGreaterThan(a.y);
  expect(cc.y).toBeGreaterThan(b.y);
});

test("the label associates with a composite control (DatePicker) as its accessible name", async ({
  mount,
}) => {
  const c = await mount(
    <FieldLayout>
      <FieldLayout.Section>
        <FieldLayout.Field label="Valid from" kind="rigid" width={8}>
          <DatePicker defaultValue={new Date(2026, 6, 1)} />
        </FieldLayout.Field>
      </FieldLayout.Section>
    </FieldLayout>,
  );
  // Not the YYYY-MM-DD placeholder — the label.
  await expect(c.getByRole("combobox", { name: "Valid from" })).toBeVisible();
});

test("a resizable control defaults to a whole-unit height and snaps after a resize", async ({
  mount,
}) => {
  const c = await mount(
    <div style={{ width: 480 }}>
      <FieldLayout>
        <FieldLayout.Section>
          <FieldLayout.Field label="Notes" kind="prose">
            <TextEdit aria-label="Notes" rows={4} />
          </FieldLayout.Field>
        </FieldLayout.Section>
      </FieldLayout>
    </div>,
  );
  const ta = c.getByRole("textbox", { name: "Notes" });

  // rows=4 paints at 4.5u; the snap lifts it onto the grid on mount.
  await expect
    .poll(async () => {
      const h = (await ta.boundingBox())?.height ?? 0;
      return Math.round(h) % U;
    })
    .toBe(0);

  // Simulate a drag-resize to an off-grid height; it snaps to the nearest unit.
  await ta.evaluate(
    (el, px) => {
      (el as HTMLElement).style.height = `${px}px`;
    },
    4 * U + 4,
  );
  // A few px over 4u → the nearest unit is 4u.
  await expect.poll(async () => Math.round((await ta.boundingBox())?.height ?? 0)).toBe(4 * U);
});

test("a resizable control mounted hidden takes its whole-unit height when shown, and keeps it while hidden", async ({
  mount,
  page,
}) => {
  const frames = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  // Hidden, as in a tab panel: the control measures 0 and must not snap to it.
  const host = await mount(
    <div style={{ width: 480, display: "none" }}>
      <FieldLayout>
        <FieldLayout.Section>
          <FieldLayout.Field label="Notes" kind="prose">
            <TextEdit aria-label="Notes" rows={4} />
          </FieldLayout.Field>
        </FieldLayout.Section>
      </FieldLayout>
    </div>,
  );
  const display = (value: "none" | "") =>
    host.evaluate((el, v) => {
      (el as HTMLElement).style.display = v;
    }, value);
  const ta = host.getByRole("textbox", { name: "Notes" });
  await frames();
  await display("");
  // rows=4 paints at 4.5u; shown, it snaps to a whole unit of at least 4u.
  await expect
    .poll(async () => Math.round((await ta.boundingBox())?.height ?? 0))
    .toBeGreaterThanOrEqual(4 * U);
  await expect.poll(async () => Math.round((await ta.boundingBox())?.height ?? 0) % U).toBe(0);
  const height = Math.round((await ta.boundingBox())?.height ?? 0);

  // Hidden again past the snap's settle time, then shown: the height holds.
  await display("none");
  await frames();
  await page.waitForTimeout(250);
  await display("");
  await frames();
  await page.waitForTimeout(250);
  expect(Math.round((await ta.boundingBox())?.height ?? 0)).toBe(height);
});

test("a rigid control keeps its width when narrow; the hint wraps beneath (issue #33)", async ({
  mount,
}) => {
  const c = await mount(
    <div style={{ width: 300 }}>
      <FieldLayout>
        <FieldLayout.Section>
          <FieldLayout.Field label="Valid from" kind="rigid" width={8} hint="Effective date.">
            <DatePicker data-testid="dp" defaultValue={new Date(2026, 6, 1)} />
          </FieldLayout.Field>
        </FieldLayout.Section>
      </FieldLayout>
    </div>,
  );
  // The rigid DatePicker's outer box still holds 8u even though 8u + gap +
  // hint(10u) can't fit the 300px field — the hint wraps below instead of
  // squishing it. (The inner combobox is narrower — field padding + clear.)
  const dpBox = await c.getByTestId("dp").boundingBox();
  if (!dpBox) throw new Error("no datepicker box");
  expect(dpBox.width).toBeCloseTo(8 * U, 0);
});

test("the Field label wins over a control's own aria-label as the accessible name", async ({
  mount,
}) => {
  const c = await mount(
    <FieldLayout>
      <FieldLayout.Section>
        <FieldLayout.Field label="Correct name">
          <Input aria-label="Wrong name" />
        </FieldLayout.Field>
      </FieldLayout.Section>
    </FieldLayout>,
  );
  await expect(c.getByRole("textbox", { name: "Correct name" })).toBeVisible();
  await expect(c.getByRole("textbox", { name: "Wrong name" })).toHaveCount(0);
});
