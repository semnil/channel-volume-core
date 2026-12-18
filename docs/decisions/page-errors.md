# Error-list decisions

[日本語](page-errors.ja.md)

The current rules on what an extension keeps out of Chrome's error list for it, and what it lets through. The code that follows them is described in each extension's `docs/design.md` ("A page fetch nothing handles") and in [shared-files.md](../shared-files.md#gain) (`createUnaskedWriteReporter`, under "Gain").

## A page request's failure is kept out of the error list by its stack

- A request the page makes on a page the extension works on goes through a named function of the bridge (`requestMadeOnWatchPage` in yt-channel-volume, `requestMadeOnContentPage` in twitch-channel-volume).
- The bridge's `unhandledrejection` listener prevents the default only for a `TypeError` reading `Failed to fetch` whose stack holds that function's `chrome-extension://` frame, and attaches nothing to any promise. A `TypeError` of the same message without that frame — the page's own promise, or a request made on a page the extension does not work on — stays in the list, and so do an abort of the request and any other error from it.
- The code assumes that the stack of a failed fetch's `TypeError` names the function that called `fetch`, whether the page awaits the promise, chains from it or leaves it alone. A page that sets `Error.stackTraceLimit` to 0 gets stacks with no frame; there the failure is left in the list rather than stopped.
- A check of this path raises, in one run, the failures that are to be stopped and the ones that are not.

## Each unasked write keeps a stretch of its own

- A write no gesture asked for, which the next one of its kind repeats, is logged at info the first time it fails and at error the next. Each kind keeps its own stretch of failures, and a write of one kind that succeeds does not end another kind's stretch.
- In yt-channel-volume one message from the bridge sends the adoption of a handle ahead of Auto's save; where the channel's row is already there, the adoption writes nothing and is answered ok. The tests of the stretch go through a bridge message, so that order is covered.
