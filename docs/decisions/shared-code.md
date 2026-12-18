# Shared-code decisions

[日本語](shared-code.ja.md)

The current rules on the code the extensions share: what is shared, how it reaches an extension, and the form each shared part takes. What the shared files do is in [shared-files.md](../shared-files.md) and the [README](../../README.md).

## What is shared, and what stays in each extension

- The tools are shared (`pack.py`, `tools/mutation/`, the CI and release workflows, `.github/tests/`, `gen_icons.py`), and so are the handling of the popup and the settings page, the saving and syncing of the settings, and the conversion of a gain.
- What an extension's `content.js` and `page-bridge.js` exchange with their site stays in the extension.

## The shared files live in a public repository of their own

- The shared files are kept in this repository, which is public. A change to a shared part passes a pull request and CI here before it is copied to an extension.

## The extensions pull the shared files

- Each extension fetches what it shares. The shared `sync-core.yaml` runs in the extension once a day and by hand; where this repository's `main` has moved past the commit the extension locks, it opens a pull request from `sync/channel-volume-core`. The workflow runs this repository's `sync-core.sh` from a clone of this repository — the script is not among the shared files — and one run at a time. Where the extension allows auto-merge, the pull request merges once its required checks pass.
- The push and the pull request are made with a GitHub App's token (the variable `SYNC_APP_CLIENT_ID` and the secret `SYNC_APP_PRIVATE_KEY`; the job is skipped where the variable is not set). The workflow's own `GITHUB_TOKEN` is not used: the code assumes a pull request made with it starts no workflow, so the extension's CI would not run on the copy.

## A sync pull request with nothing left to take loses its branch first

- Where an extension already locks `main` and a pull request from `sync/channel-volume-core` is still open, the run deletes the branch under a lease on the commit it read, and only then closes the pull request, by number, with a comment. A pull request whose last commit someone else made or committed is left open. A branch that moves before it is deleted, or that cannot be deleted, fails the run with the pull request left open. A pull request from a fork is neither updated nor closed, whatever its branch is named (`README.md`, "Changing a shared file").
- A head branch is deleted on merge only; a pull request closed unmerged keeps its branch unless the run removes it.

## A sync looks for a file left behind among the groups the lock gave

- `sync.mjs` records the groups it gave in the extension's `core.json` as `core.given`, with the commit it locks. The next sync takes a file for one left behind only among the files of those groups at the locked commit.
- Where `core.given` is missing, or names another commit than `core.commit`, every group of the locked commit is read in its place. A sync by hand from a commit whose `sync.mjs` does not write `core.given` moves `core.commit` and leaves `core.given` as it was, and the groups it records are then not the ones the locked commit gave.

## Dependabot runs here alone

- The versions of the Actions the shared workflows use are raised here. This repository's `dependabot.yml` covers its own workflows and `shared/.github/workflows`; the extensions carry no `dependabot.yml`, and a raised version reaches them as any other shared change does.
- The auto-merge workflow stays in the extensions that take it, since it reports the required check `auto-merge`.

## The shared code is tested and covered here alone

- The tests of the shared code are here, written with `node:test`, and the mutants they let through are recorded here, not in an extension's record.
- The tests here alone have to kill every mutant of `core/common.js`, bar those recorded with a reason. The shared `ci.yaml` leaves `core/` out of an extension's coverage report, and an extension carries no test only to run a shared line.

## Differences between the extensions are unified

- Where the extensions do the same thing, they do it in one form, and a fix reaches every extension. What belongs to a site is not unified.
- Which form each difference takes is settled by the sections below. A behaviour the user sees that none of them covers is put as a question.

## The settings list shows `Auto (—)` where Auto is on and no gain is stored

- A row of the settings page's list whose Auto is on and that has no stored gain reads `Auto (—)`.

## A type with no field of its own has no stored gain

- In a row that holds both the single `gain` of the older row format and per-type fields, a type whose field is missing is treated as having no stored value. The single `gain` is read only where no typed field is a key.

## A stored gain is 0 to 600%

- A write stores only a finite gain from 0 to 6. yt-channel-volume clamps the gain it is about to save to that range before it sends it, and the worker accepts nothing outside it.

## A refused or failed popup action raises one notice

- Whatever the failure — the action refused, or the save failed — the popup shows `gainSaveFailed` and reads the state again.

## A drag on the popup's slider is heard as it moves

- While the popup's slider is dragged, the value is played as a preview, and while the button stays down the preview is sent again every second.

## A gesture saves only where it moved the value

- A key let go, or a focus lost, with an unsaved preview still out saves only where the value moved. A preview left out goes back to the stored value two seconds after the input stops.
- The settings page's Target LUFS follows the same rule: where the value came back to where it began during a key hold, a write is made if a key moved the value, and a write of the value already stored is left out by the writer, not by the page comparing values.

## A press of the pointer leaves a key hold to the key

- Where the slider is pressed with the pointer while an arrow key is held on it, the hold goes on, and the value the key moved is saved where the key is let go — in the popup and on the settings page alike.

## A value key pressed again stays in the hold it is in

- A value key that is down and is pressed again, not as a repeat, continues the hold. `createSliderKeys().press` answers that a hold begins only where no value key is down.

## A drag's release is taken on the slider

- The `pointerup` of a drag let go outside the slider is listened for on the slider, in the popup and on the settings page. The code assumes a pressed range input holds the pointer it was pressed with, so the release and the `change` reach it wherever the pointer is let go.

## A popup that cannot read the settings shows the reload screen

- Where the popup's read of the settings fails, it shows the screen it shows when its tab cannot be reached (`#reloadNeeded`).

## The button of the display unit in use writes nothing

- On the settings page, pressing the button of the unit already chosen makes no write, since a write that changes nothing is left out. An error line raised by a failed save therefore stays when that button is pressed.

## A message the catalog lacks shows its key

- In the popup and on the settings page, a `data-i18n` element whose message the catalog lacks shows the key, and `<html lang>` is set from the catalog. The text each such element carries in the HTML is the key itself.

## A failed delete on the settings page is told with an alert

- Where deleting a row, or all of them, fails, the settings page says so with an `alert`.

## The name a write carries

- How a write names a row is shared. A name that is not text is dropped and the write goes on; a name that is the id itself does not replace a stored name; a new row with no name takes its id as its name.

## An earlier all-types Auto flag fills only the types without one

- Before a write, a flag of the older row format that stands for every type fills only the types that have no flag of their own, and is then removed.

## The worker's listener is shared, and the message types are not

- The service worker's listener for the writes other contexts ask for is shared (`createWriteListener`): it finds the write a message names, and answers a refusal or a failed save with a `reason`. Each extension keeps its message types and hands the listener its table of writes.
- A message of a type the listener does not know is logged with `console.warn` and left unanswered, but for the types an extension names to be ignored.
- The reasons are one set of words in every extension: `invalid-mutation`, `stored-state-invalid`, `storage-update-failed`, `settings-update-failed`.

## The popup asks for the state every second

- While it is open, the popup asks its tab for the state every second (`pollTabState`). The content script sends no state of its own accord.

## The gain overlay is on by default

- Where the settings hold no choice, the gain is shown beside the player's volume, in every extension.
- The default is one constant here, `DEFAULT_SHOW_GAIN_OVERLAY`, read by each extension's content script and settings page. The `checked` of the settings page's HTML stays in the extension, and its tests hold it to the constant.

## The popup's presets are shared

- The preset buttons are bound by the shared `bindPresets`, and each names its percent in `data-vol`.
