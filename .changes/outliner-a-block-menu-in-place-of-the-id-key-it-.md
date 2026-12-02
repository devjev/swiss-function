---
bump: minor
---
Outliner: a block menu in place of the id key. It opens from a key at the end of a row, a right click on a block at rest, a long press, and Shift+F10 or the Menu key, and it copies the block's reference, id, link, embed or markdown, edits, duplicates, moves, folds, zooms, lists the blocks that refer to it, and deletes. blockMenuItems lets an application add, reorder or drop items; blockHref gives the address that Copy link copies; blockMenu={false} takes the menu away; apiRef.openMenu(id) opens it. Copying a block's reference now takes the key and Enter, where the id key took one click.
