import { bench, describe } from "vitest";
import { BENCH, seededRandom } from "../../../perf/benchOptions";
import { updateContent } from "../Outliner/tree";
import type { Bullet, OutlinerValue } from "../Outliner/types";
import { changedRows, readOutline } from "./rows";

const TEXTS = [
  "A plain note of a few words",
  "revenue:: 1'200'000",
  "country:: [[Switzerland]]",
  "since:: @2019-03-01",
  "[ ] call ((b17)) about the terms #todo",
  "see [[Project Alpha]] and ((b3))",
  "# A heading",
];

/** `n` blocks, ten children to a block, with a share of properties, tasks
 *  and references. */
function makeTree(n: number, rand: () => number): OutlinerValue {
  const nodes: Bullet[] = Array.from({ length: n }, (_, i) => ({
    id: `b${i}`,
    content: TEXTS[Math.floor(rand() * TEXTS.length)] as string,
  }));
  for (let i = n - 1; i >= 1; i--) {
    const parent = nodes[Math.floor((i - 1) / 10)] as Bullet;
    parent.children = [nodes[i] as Bullet, ...(parent.children ?? [])];
  }
  return [nodes[0] as Bullet];
}

const tree10k = makeTree(10_000, seededRandom(115));
// One keystroke deep in the tree: the path to the block is new, the rest shared.
const typed = updateContent(tree10k, "b9876", "revenue:: 1'300'000");

describe("OutlinerSchema rows", () => {
  bench("readOutline, 10k blocks", () => void readOutline(tree10k), BENCH);
  bench(
    "changedRows after one keystroke, 10k blocks",
    () => void changedRows(tree10k, typed),
    BENCH,
  );
  bench(
    "changedRows of the same tree, 10k blocks",
    () => void changedRows(tree10k, tree10k),
    BENCH,
  );
});
