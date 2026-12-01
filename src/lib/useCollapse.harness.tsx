import { useCollapse } from "./useCollapse";

/** Probe for the CT spec: an element `width` px wide that shows in
 *  `data-collapsed` whether `useCollapse` has it collapsed. (Outside the .spec
 *  file: Playwright CT compiles mounted components from the harness bundle.) */
export function CollapseProbe({
  width,
  collapseAt,
}: {
  width: number;
  collapseAt: number | string;
}) {
  const { ref, collapsed } = useCollapse<HTMLDivElement>({ collapseAt });
  return (
    <div
      ref={ref}
      data-testid="probe"
      data-collapsed={String(collapsed)}
      style={{ inlineSize: width, blockSize: 10 }}
    />
  );
}
