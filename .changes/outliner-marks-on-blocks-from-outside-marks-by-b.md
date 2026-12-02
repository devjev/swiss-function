---
bump: minor
---
Outliner: marks on blocks from outside. marks (by block id, each { label, tone, source }) puts a sign at the end of a row in the colour of the block's strongest mark, always shown, with every mark as its name; the block menu reads the marks at its head, and blockMenuItems receives them as target.marks. The row carries data-mark for the application's styles and for a Minimap. The outline makes no marks of its own: they are the findings of the application's check, search or engine.
