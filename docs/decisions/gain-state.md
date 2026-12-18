# Gain-state decisions

[日本語](gain-state.ja.md)

The current rules on the paths by which a gain or a setting changes and is saved. What those paths do is in each extension's `docs/gain-change-and-save.md` and in [shared-files.md](../shared-files.md).

## The design document changes in the commit that changes the behaviour

- Each extension keeps `docs/gain-change-and-save.md` and its Japanese counterpart. A fix that changes what a path does corrects the document in the same commit.

## A failed apply is reported

- In yt-channel-volume, every chain in `content.js` that applies a gain sends its failure to `reportFailure`, as the first apply after a navigation does.
- `commitGain` changes `currentGain` only once the audio path is connected, and an exception on Auto's path is caught and reported the same way.

## A settings save that fails puts the control back and says so

- On the settings page, a change of the Target LUFS, the gain overlay or the display unit waits for its save. Where the save fails, the control goes back to the stored value and `settingsSaveFailed` is shown.
- Where the save fails and the read that follows fails as well, every extension shows `settingsLoadFailed` and not the notice that the stored value was put back, which in that case it was not.

## A preview holds off every other gain

- In yt-channel-volume and twitch-channel-volume, while a preview from the popup is playing, a gain that arrives for any other cause is not applied. In twitch-channel-volume that covers a change in storage, its own tab's periodic save (`saveMeasurement`) included, and Auto's gain from the Integrated value.
- At the end of the gesture — its `change` or save arriving, or the previews stopping — the content script compares with the newest stored value. After an action that was refused it applies the newest stored value and says so.
- The gesture is not ended while the button or a key is held: the popup sends the preview again every second, and the content script ends the preview two seconds after the last one reached it.

## A change the settings start is made again once where it was overtaken

- In yt-channel-volume, an apply started by a settings change and dropped because storage moved under it (`storageRevision`) is made once more after the reads settle. A save is not added to each channel notice to cover it.
- twitch-channel-volume marks that the reset seeded with the stored LUFS is still owed (`seededResetPending`) at start-up, at a navigation, and where an owner event changes the channel the Integrated value is taken for (`currentMeasurementTarget`). While the mark stands, whichever re-read wins sends that reset.
- In twitch-channel-volume, a re-read started by a settings change that was overtaken is made again once, with its save of Auto's gain, after things settle.

## The settings are written by the service worker, a field at a time

- yt-channel-volume and twitch-channel-volume write their settings through the service worker's queue, one field at a time.
- The worker checks what it is asked to write and refuses a Target LUFS out of range, a unit other than `%` or `dB`, and a toggle that is not a boolean.

## A key hold saves once

- While a key is held on the popup's slider, only previews are sent, and the gain is saved once, at `keyup`. The settings page's Target LUFS likewise changes only its display while a key is held, and writes once at `keyup`. A `blur` with the key still down ends the hold there and saves.
- Only the keys that move a range input's value — the arrow keys, PageUp and PageDown, Home and End — begin a hold and continue it.
- The value keys that are down are counted, and the save is made once, where the last of them is let go.
- The slider of twitch-channel-volume's gain during an ad follows the form of the Target LUFS slider.
- A press of the pointer during a hold does not end it ([shared-code.md](shared-code.md), "A press of the pointer leaves a key hold to the key").

## A blur ends the gesture

- A drag on the popup's slider ends where the popup loses focus. The value at the `blur` is saved, and `input` and `change` are ignored until the next press. In twitch-channel-volume this also ends a drag that a navigation interrupts.
- The `change` that is ignored puts the thumb back to the value saved at the `blur`, in every extension. The next press is a `pointerdown`, or a `keydown` that is not a repeat.
- The sliders of the settings pages take the same form: a `blur` while the thumb is held ends the gesture with one write, `input` after it is ignored, and the `change` puts the thumb back to what was written.
- A `blur` of the thumb itself — a Tab pressed in the middle of a drag — ends the drag too, on every slider of the popup and the settings page: one save, with the value at the Tab, and the rest of the drag dropped.

## A write that changes nothing is left out

- A write whose content does not change is not made: in twitch-channel-volume the repeat of an owner event for the same owner, `normalizeChannels` over a state already in order, and a setting saved at the value it has; in every extension the button of the display unit already chosen.
- twitch-channel-volume's save of a gain at the value it has and its periodic save (`saveMeasurement`) of a stored LUFS that has not changed are still made: the version, the sequence number and `lastMeasuredAt` they move carry meaning.

## A settings change saves Auto's gain only where the target or Auto's default changed

- In yt-channel-volume and twitch-channel-volume, a settings change saves Auto's gain only where the Target LUFS or Auto's default changed. The limit is on the save alone, not on applying the gain again.
- A change of the display unit, of the gain overlay, or of twitch-channel-volume's gain during an ad saves nothing.

## Only a tab that is playing writes

- Where one channel is open in two tabs, only a tab whose media is neither paused nor muted makes Auto's own save (yt-channel-volume) and the periodic save `saveMeasurement` (twitch-channel-volume). A volume of 0 — the element's, or the extension's gain at 0% — still counts as playing.
- In yt-channel-volume, a tab that begins to play after its last apply makes Auto's own save at the `play` event, not at the next apply.
- In twitch-channel-volume, the save of Auto's gain that a settings change starts is likewise sent by a playing tab alone.

## Nothing is saved for a new URL from a message until its first apply is done

- In yt-channel-volume, until the first apply for a new URL has finished, a message that arrives saves nothing, neither the live save nor Auto's. An answer of "not yet" whose `isLiveContent` is false is read as not known.
- Only the saves a message starts are stopped. A save started by a settings change, by the popup opening or by `play` is not.

## A popup action is refused until the channel of the URL's video is known

- In yt-channel-volume, until the channel is settled for the video the new URL names, an action from the popup is refused with `state moved`, and the popup reads the state again as it does after any refusal.

## The fetch hook takes only the player response of the URL's video

- yt-channel-volume's fetch hook takes a `/youtubei/v1/player` response only where it holds the `videoDetails` of the URL's video, and drops any other. The code assumes a live page also receives player responses of other kinds.

## The DOM's channel is not used after a navigation until the bridge names the video's channel

- In yt-channel-volume, after a navigation the channel the DOM shows is not used until the bridge has named the channel of that video. The code assumes the DOM can go on showing the channel of the page before.

## A channel's live URL takes the video of the canonical link

- yt-channel-volume reads the video of a channel's live URL from the page's canonical link, with no guard that waits for the player's response to name the same video. The code assumes that entering such a URL loads the page anew, so the link is the new page's.

## An owner response with no video id is not taken

- twitch-channel-volume's bridge does not take an owner response that names no video as the owner of the VOD on screen.

## A player swapped in during a preview is connected at once

- In yt-channel-volume, a `<video>` the player swaps in while a preview is playing is connected to the audio path then, not at the next preview message.
- twitch-channel-volume connects each new element to the bridge's one `GainNode`.

## A change notice during a press leaves the thumb alone

- On a settings page, while a slider's thumb is held, the change notice of an earlier save takes in the target value alone and touches neither the thumb nor its label.
- Where the pointer is let go on the value it was pressed at — so that no `change` comes — the page draws the target value; a press that a `blur` ended draws it too.

## What the documents say about sync follows Chrome's documentation

- That settings reach the user's other computers is stated on the conditions Chrome's documentation of `chrome.storage` gives — sync turned on, and a Chrome signed in to the same account — with a link to that page.
- The same wording is used in what is written for developers (`AGENTS.md`, comments in the code) and for users (the README and the privacy policy, in both languages).

## A pull request is swept on the lines it changes

- A pull request runs the mutation sweep over the lines it changed. A sweep of the whole of a source is run apart from any pull request, from time to time.

## Coverage is reported to Codecov

- The tests run under `NODE_V8_COVERAGE`, `tools/coverage/v8-to-lcov.mjs` turns what V8 leaves into an lcov report of the JS files the package ships, bar `core/` and `audio-worklet.js`, and `codecov/codecov-action` uploads it. A public repository uploads without a token.
- Codecov's checks keep their defaults: the project check fails where coverage falls below the base, the patch check where the change's coverage is below the base's overall figure.
- A failed upload fails the test job on a pull request and leaves a push to `main` green ([shared-files.md](../shared-files.md#workflows), "The other workflows").
