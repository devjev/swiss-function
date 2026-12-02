---
bump: minor
---
Outliner: a schema for the records of an outline, and its checks, in outliner-schema. OutlineSchema says which fields the records of a tag have (text, number, date, boolean, choice, reference; required; many); readSchema reads one written in the outline, under blocks tagged #schema; checkOutline gives the marks for a missing required field, a value of the wrong type, a reference to a block of another tag and a reference to a block that is gone; keepMarks keeps the marks of unchanged blocks stable. The properties table gains a flag column, a truth value read from yes, no, true and false.
