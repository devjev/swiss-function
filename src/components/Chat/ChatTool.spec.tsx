import { expect, test } from "@playwright/experimental-ct-react";
import { ChatTool, ChatToolGroup } from "./ChatTool";

const LONG = JSON.stringify({
  changes: Array.from({ length: 20 }, (_, i) => ({ id: `b${i}`, op: "add", text: "x".repeat(30) })),
});

test("a long argument list is cut to one line and a press shows it whole", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 400 }}>
      <ChatTool name="viewpoint_change" args={LONG} note="Took 0.0 s" />
    </div>,
  );
  const line = c.getByRole("button", { name: /viewpoint_change/ });
  await expect(line).toHaveAttribute("aria-expanded", "false");
  const height = async () => (await line.boundingBox())?.height ?? 0;
  const folded = await height();
  expect(folded).toBeLessThan(40);
  await line.click();
  await expect(line).toHaveAttribute("aria-expanded", "true");
  expect(await height()).toBeGreaterThan(folded * 3);
});

test("a short call line is plain text, not a button", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 400 }}>
      <ChatTool name="$" args="npm test" />
    </div>,
  );
  await expect(c.getByText("npm test")).toBeVisible();
  await expect(c.getByRole("button")).toHaveCount(0);
});

test("compact collapses a single tool call to one line and expands on click", async ({ mount }) => {
  const c = await mount(
    <div style={{ inlineSize: 400 }}>
      <ChatTool
        compact
        name="notes_list"
        args='{"pages":"all"}'
        output="10 pages, 28 blocks"
        note="Took 0.1 s"
      />
    </div>,
  );
  const toggle = c.getByRole("button", { name: /notes_list/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(c.getByText("10 pages, 28 blocks")).toHaveCount(0);
  await expect(c.getByText('{"pages":"all"}')).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(c.getByText("10 pages, 28 blocks")).toBeVisible();
  await expect(c.getByText('{"pages":"all"}')).toBeVisible();
});

test("compact collapses a tool group to one line without rendering the latest call until expanded", async ({
  mount,
}) => {
  const c = await mount(
    <div style={{ inlineSize: 520 }}>
      <ChatToolGroup
        compact
        calls={[
          { key: "1", name: "notes_list", args: '{"pages":"all"}', output: "10 pages" },
          {
            key: "2",
            name: "notes_delete",
            args: '{"id":"b1"}',
            status: "error",
            error: "locked",
          },
          { key: "3", name: "notes_restore", args: '{"id":"b1"}', output: "Restored" },
        ]}
      />
    </div>,
  );
  const toggle = c.getByRole("button", { name: "Expand 3 tool calls" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(c.getByText("Restored")).toHaveCount(0);
  await expect(c.getByText("1 failed")).toBeVisible();
  await toggle.click();
  await expect(c.getByRole("button", { name: "Collapse tool calls" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(c.getByText("Restored")).toBeVisible();
  await expect(c.getByText("10 pages")).toBeVisible();
});
