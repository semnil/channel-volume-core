# Auto decisions

[日本語](auto.ja.md)

The current rules on how Auto sets the gain from a level. What the shared code does is in [shared-files.md](../shared-files.md#gain) ("Gain" and "`core/loudness.js`"); what an extension does with it is in that extension's `docs/design.md`.

## Auto follows the level directly

- In yt-channel-volume and twitch-channel-volume, Auto plays the gain the level asks for, up and down alike, and sets it at most once every `AUTO_FOLLOW_INTERVAL_MS` (1000 ms). Nothing slows or limits the follow: a rise is played as soon as the level asks for it, as a fall is.
- twitch-channel-volume thins `applyAutoGain` to that interval. yt-channel-volume reads a live stream's level again on a timer of that interval (`syncLiveFollow`), and plays the stored gain until the stream's level is known.

## A level at or below -45.6 LUFS is no level

- A level at or below -45.6 LUFS is held to be no level. It is not shown, Auto does not follow it, and the stored gain plays. -45.6 is where the largest gain (+15.56 dB) no longer takes a level to the lowest Target LUFS (-30).
- The floor is held on the Integrated level and on a seed (`LEVEL_FLOOR_LUFS` in `core/loudness.js`), and on a level an extension takes from elsewhere (`LEVEL_FLOOR_LKFS` and `levelAboveFloor` in `core/common.js`); a test holds the two numbers equal. The floor is not held on each window: each window's absolute gate is -70 LUFS.
- An Auto gain stored beside a level at or below the floor is not used, whatever its version and whether or not it was worked out from a level, until a measurement above the floor is stored: `gainTookNoLevel` reads the stored measurement alone.
- Where yt-channel-volume reads silence, it drops both the level it holds and the level Auto uses.
- A source can name silence as a level far below what any gain reaches (yt-channel-volume's `docs/design.md`, "A live stream's own level").
