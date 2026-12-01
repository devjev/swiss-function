---
bump: patch
---
ChatTable (the chat's `table` part): every row is one unit and what follows the table stays on the baseline grid. A cell was a line 1px short of a unit with a 1px collapsed border, so the table was a pixel taller than its rows and the text after it sat a pixel off the grid. The browser also rounds a border to whole device pixels: at a scale where a CSS pixel is not a whole number of them (105%, for one) the border was thinner than 1px, and at a 20px unit the rows were 19.955px apart. The rules across the table are now inset shadows, which take no height; the rules down it stay borders, and the table looks as before. An app that drew the rules as inset shadows itself can drop that override.
