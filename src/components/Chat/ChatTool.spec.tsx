import { expect, test } from "@playwright/experimental-ct-react";
import { ChatTool } from "./ChatTool";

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
