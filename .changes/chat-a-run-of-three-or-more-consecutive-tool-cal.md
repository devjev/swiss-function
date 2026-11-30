---
bump: minor
---
Chat: three or more consecutive calls to the same tool fold into one line with a count (`notes_delete ×28`) and the run's status, with the latest call under it; a press on the count or Ctrl+O lists every call. `groupTools` (`"name"` by default, `"any"`, `false`) sets what makes a run. `ChatToolGroup` is exported for a host's own parts. In the log view a blank line now separates a reply's text from its tool calls. Each new exchange starts further down: two units in the terminal view, one blank line in the log view.
