# Interface decisions

[日本語](ui.ja.md)

The current rules on the popup and the settings page that hold for every extension. The parts of those pages the extensions share are in [shared-files.md](../shared-files.md#popup) ("The popup", "The settings page", "Slider gestures").

## The extensions share one look

- The extensions are one series, and their popup and settings page are kept alike in these:
  - Colours: background `#1a1a2e`, the deeper `#0f0f23`, panels `#16213e`, and the accents teal `#4ecdc4`, yellow `#f9ca24` and pink `#ff6b9d`.
  - The popup: a header (the title and the gear that opens the settings), the information section (the channel's name, the type badge, and one row of three cards: Integrated, Suggested, Current), the apply section, and the manual section (the slider and six presets: 0, 50, 100, 200, 400 and MAX).
  - The settings page: a heading over section cards (`#1a1a2e`, 10px radius) for the Target LUFS, the display unit's toggle group and the table of saved channels.
  - The names of the messages both carry, such as `targetLufs`, `displayUnit`, `savedChannels`, `applyToChannel`, `clearAll` and `manualVolume`.
- A change to one extension's interface is compared with the same screen of the others, for naming, colours and layout. What only one platform has — an ad break, a live or VOD kind — keeps the row of cards as it is when it is shown in the popup.

## A value only one platform has does not get a popup card

- A card, a row or a figure the other extensions do not have is not added to the popup. Where one seems needed, the question is asked before it is added.
- A supplementary value stays in the extension's state; the settings page or a development log is where it can be read.

## Polling may write a control the viewer cannot operate

- The rule is in `AGENTS.md`, "Conventions": what decides is whether the viewer can operate the control at that moment, and one element is written by one path.
- The popup sets `disabled` on the manual slider and the preset buttons while Auto holds the gain (`manualDisabled` in each extension's `popup.js`). A disabled control takes no drag, and each poll brings it to the gain in effect, so the slider shows the gain that plays.
- The Current card is written from one path.

## Muted text is `#999`

- The muted text of the popup and the settings page is `#999`. The colour is the series', and holds for every extension.
