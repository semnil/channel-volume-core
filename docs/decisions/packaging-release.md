# Packaging and release decisions

[日本語](packaging-release.ja.md)

The current rules on the package `pack.py` builds and on the release workflows. What those files do is in [shared-files.md](../shared-files.md#package) ("The package and the icons", "Releases").

## The `_locales` contract is the store's locale list

- `pack.py` holds every directory under `_locales/` to the locale list the Chrome Web Store publishes, in the store's spelling, and not to what Chrome's loader accepts.
- The code assumes the loader takes directory names the store's list does not carry, so what the loader takes says nothing about what the store lists. The loader counts in another direction, which is the next section.

## The locales are the names that hold a `messages.json`

- A check that walks `_locales/` takes as locales the names that hold a `messages.json`, not every name the directory lists; a working tree on macOS can hold `_locales/.DS_Store`.
- `pack.py` requires a `messages.json` in each locale directory: the code assumes Chrome refuses to load an extension where a directory it reads as a locale has none.

## The archive is the same bytes on every host

- `pack.py` writes every entry under one time, one mode and one host, so the same files build the same zip however the modification times and modes of the tree differ.
- That the archive is the same is checked by comparing, byte for byte, the artifact a CI runner built with a local build of the same commit.
- No document carries a digest of the zip. The digest moves with every change to a file that ships.

## A four-part version is not supported

- A release is `vN.N.N`, or that with `-beta`, `-rc` or `-alpha`.
- The tag patterns `release.yaml` runs on match no tag of four parts, so a push of one starts no run at all; the refusal in `tools/check-tag.sh` is reached only by a tag of the form `vN.N.N-<another suffix>`.

## Choosing the version

- A release that holds a `feat:` commit is a minor version, and one that holds fixes alone is a patch — except that a fix which changes what the user sees or hears, such as the Loudness shown or the gain Auto sets, makes it a minor.
