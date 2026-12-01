---
bump: patch
---
SplitPane: a closed panel is `inert`. It was 0px wide but stayed in the tab order and the accessibility tree, so the field of a closed ChatDrawer took the focus by Tab. Its content stays mounted and keeps its state. The panel turns inert as it starts to close and stops as it starts to open, so its content can take the focus while the panel grows; an overlaid panel (`overlayAt`) behaves the same. ChatDrawer: Close in full screen leaves full screen too (through `onExpandedChange`), and a closed drawer no longer shows full screen when `expanded` stays on. Before, the closed panel stayed over the page.
