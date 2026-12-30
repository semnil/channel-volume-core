# Documentation decisions

[English](documentation.md)

このリポジトリと各拡張機能の文書について、`AGENTS.md` の「Layout」と「Conventions」にあるもののほかに、今の規則を書く。

## `equivalents.md` has no Japanese version

- `tools/mutation/equivalents.md` (テストが通してしまう変異を、リポジトリごとに記録した文書) は、ここでもどの拡張機能でも、英語だけで持つ。`sweep.mjs --verify` は、この記録の項目をコードと照合する。
- 英語の文書と日本語の文書を対で持つのは、文章の文書 (README と `docs/` の下の文書)。`equivalents.md` に日本語版が無いのは、この規則どおり。

## The shared parts are documented here, and an extension documents what it gives them

- 共通コードと共通の道具が何をするかは、`docs/shared-files.md` と `docs/shared-files.ja.md` に 1 回だけ書く。部分ごとに分け、部分ごとに固定の `<a id>` を付ける。
- 各拡張機能の `AGENTS.md`、`docs/architecture.md` の対、`docs/gain-change-and-save.md` の対は、その拡張機能が共通部分に何を渡し、どう使うかを書き、ほかはここへリンクする。
- `test/docs.test.cjs` が、この文書に `core/common.js` のトップレベルの名前が全部あることと、2 つの言語の `<a id>` が同じであることを見張る。

## The Japanese counterpart of a decision record keeps the English headings

- 決定の記録の日本語版 (`docs/decisions/<subject>.ja.md`) の見出しは、英語のファイルの見出しと同じ文字列を、同じ順で使う。ここでもどの拡張機能でも同じ。日本語にするのは本文だけ。
- 節を指すときは、その 1 つの文字列で指す。書く側のファイルの言語でも、指す先のファイルの言語でも変わらない。
- `README.ja.md` と `docs/shared-files.ja.md` は決定の記録ではない。この 2 つの見出しは日本語。
