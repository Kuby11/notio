# ADR 0014. Autosaving the document with a 1000 ms debounce

- **Status:** accepted
- **Date:** 2026-10-23

## Context

The editor keeps the whole page document in Tiptap, while the database stores blocks as separate
`blocks` rows with fractional indexing. While the user types, changes live only in ProseMirror:
without autosave they are lost on reload. Saving on every keystroke is not an option — that is
dozens of requests per second.

API constraints:

- there is no "replace the whole document" endpoint — only per-block operations;
- `POST /blocks` ignores `afterBlockId` and appends the block to the end of the page;
- `POST /blocks/:id/move` places a block **after** a neighbour, and there is no single operation
  that makes a block the first one;
- Block updates, deletes, and moves accept an expected `updatedAt` revision.

## Decision

- `useDocumentAutosave` queues the latest document JSON for 1,000 ms. The page title uses the same
  queue with an 800 ms delay. Both flush pending writes when the route unmounts.
- The document diff uses the blocks originally shown in the editor and advances that baseline as
  writes succeed. A refetch can update the Query cache without changing what the editor treats as
  known. Consequently, an unseen server block never becomes a deletion in the local diff.
- Before writing, the hook reloads the current blocks and checks the local changes for conflicts.
  Each subsequent block update, move, or deletion includes the revision it read. Title saves
  include the previously displayed or acknowledged title.
- **Order is restored with moves**: creations run in document order, then `planMoves` returns the
  minimal set of `move` operations relative to the neighbour above. The first block is not moved —
  to put it at the start, the others move behind it. That is how the API limitation is worked
  around.
- **The client assigns ids to new blocks**: the `BlockIdGuard` plugin in `editor-extensions` gives
  `blockId` to nodes without one and separates ids that ProseMirror copies when a block is split.
  The hook keeps a map "temporary id → id from the service response", so a repeated save updates the
  block instead of creating a duplicate.
- The Query cache is refreshed with current server blocks and acknowledged writes. Operations run
  sequentially. On a partial failure, the local baseline keeps acknowledged operations so a retry
  can resume from them.
- Save status is visible in the interface. An error keeps the draft available across route changes
  and exposes retry and discard actions.

## Alternatives

- **Saving on every change.** Simple, but turns typing into a stream of requests and hits the
  gateway rate limit.
- **A new "replace all blocks" endpoint.** Cleaner for the client, but requires a transaction and
  versioning on the service; postponed until the realtime stage.
- **Yjs/CRDT.** Would support simultaneous collaborative editing. The current editor detects
  overlapping changes on save and leaves the user's draft open for recovery.

## Consequences

- Drafts stay in memory for the lifetime of the app. While any draft is dirty, the application
  requests the browser's standard confirmation for closing or reloading the tab.
- Revision guards apply to individual writes. A document save can still partially succeed because
  multiple block operations run separately.
