# Error-list decisions

[English](page-errors.md)

Chrome が拡張機能ごとに持つエラー一覧に、拡張機能が何を載せず、何を載せたままにするかについて、今の規則を書く。これに従うコードは、各拡張機能の `docs/design.md` の「A page fetch nothing handles」と、[shared-files.ja.md](../shared-files.ja.md#gain) の「ゲイン」の `createUnaskedWriteReporter` に書いてある。

## A page request's failure is kept out of the error list by its stack

- 拡張機能が扱うページでページが出すリクエストは、ブリッジの名前付きの関数 (yt-channel-volume は `requestMadeOnWatchPage`、twitch-channel-volume は `requestMadeOnContentPage`) を通す。
- ブリッジの `unhandledrejection` の受け手は、`Failed to fetch` という `TypeError` のうち、stack にその関数の `chrome-extension://` のフレームがあるものだけ、既定の動作を止める。どの promise にもハンドラーを付けない。同じ文言の `TypeError` でも、そのフレームが無いもの (ページ自身の promise や、拡張機能が扱わないページで出たリクエスト) は一覧に載ったままにする。そのリクエストの中断や、ほかのエラーも同じ。
- コードは、失敗した fetch の `TypeError` の stack が、`fetch` を呼んだ関数の名前を持つことを前提にしている。ページがその promise を await しても、そこから then でつないでも、何もしなくても同じ。ページが `Error.stackTraceLimit` を 0 にしていると、stack にフレームが無い。そのときは止めずに、一覧に載るままにする。
- この経路を確かめるときは、止める失敗と止めない失敗を、1 回の実行の中で両方起こす。

## Each unasked write keeps a stretch of its own

- 操作に頼まれたのではなく、同じ種類の次の書き込みがやり直す書き込みは、最初の失敗を info、次の失敗を error で記録する。失敗の一続きは書き込みの種類ごとに数え、ある種類の書き込みが成功しても、ほかの種類の一続きは終わらない。
- yt-channel-volume では、ブリッジからの 1 つのメッセージが、ハンドルの採用を Auto の保存より先に送る。チャンネルの行が既にあるとき、採用は何も書かずに ok と答える。一続きのテストはブリッジのメッセージを通すので、この順もテストが通る。
