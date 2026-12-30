# Documentation decisions

[日本語](documentation.ja.md)

The current rules on the documents of this repository and of the extensions, beside those in `AGENTS.md`, "Layout" and "Conventions".

## `equivalents.md` has no Japanese version

- `tools/mutation/equivalents.md`, each repository's record of the mutants its tests let through, is kept in English alone, here and in every extension. `sweep.mjs --verify` holds the entries of that record to the code.
- The pairs of an English document and its Japanese counterpart are for prose: the README and the documents under `docs/`. `equivalents.md` without a Japanese counterpart is as intended.

## The shared parts are documented here, and an extension documents what it gives them

- What the shared code and the shared tools do is written once, in `docs/shared-files.md` and `docs/shared-files.ja.md`, part by part, each part under a fixed `<a id>`.
- An extension's `AGENTS.md`, its `docs/architecture.md` pair and its `docs/gain-change-and-save.md` pair say what that extension hands those parts and how it uses them, and link here for the rest.
- `test/docs.test.cjs` holds the document to every top-level name of `core/common.js` and holds the two languages to the same anchors.

## The Japanese counterpart of a decision record keeps the English headings

- A decision record's Japanese counterpart, `docs/decisions/<subject>.ja.md`, has the headings of its English file, the same strings in the same order, here and in every extension. Only the body is Japanese.
- A reference to a section names it by that one string, whatever the language of the file it is written in or points into.
- `README.ja.md` and `docs/shared-files.ja.md` are not decision records; their headings are Japanese.
