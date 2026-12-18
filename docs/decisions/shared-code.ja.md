# Shared-code decisions

[English](shared-code.md)

拡張機能が共有するコードについて、今の規則を書く。何を共有するか、それが拡張機能へどう届くか、共有する各部分がどの形を取るか、を持つ。共通ファイルが何をするかは [shared-files.ja.md](../shared-files.ja.md) と [README](../../README.ja.md) にある。

## What is shared, and what stays in each extension

- 道具 (`pack.py`、`tools/mutation/`、CI とリリースのワークフロー、`.github/tests/`、`gen_icons.py`) を共有する。あわせて、popup と設定ページの処理、設定の保存と同期、ゲインの換算も共有する。
- 拡張機能の `content.js` と `page-bridge.js` がサイトとやりとりする部分は、各拡張機能に残す。

## The shared files live in a public repository of their own

- 共通ファイルは、公開のこのリポジトリに置く。共有する部分の変更は、ここでプルリクエストと CI を通してから、拡張機能へ写す。

## The extensions pull the shared files

- 共有するものは、各拡張機能が取りに行く。共有の `sync-core.yaml` が、拡張機能の側で 1 日 1 回と手動で動く。このリポジトリの `main` が、拡張機能の記録しているコミットより先へ進んでいれば、`sync/channel-volume-core` からプルリクエストを開く。ワークフローは、このリポジトリの `sync-core.sh` を、このリポジトリの clone から動かす (このスクリプトは共通ファイルに入っていない)。動くのは 1 回に 1 つ。拡張機能が auto-merge を許していれば、プルリクエストは必須のチェックが通った後にマージされる。
- push とプルリクエストは、GitHub App のトークンで行う (変数 `SYNC_APP_CLIENT_ID` と secret `SYNC_APP_PRIVATE_KEY`。変数が無ければジョブを飛ばす)。ワークフロー自身の `GITHUB_TOKEN` は使わない。コードは、`GITHUB_TOKEN` で作ったプルリクエストがワークフローを起動しないことを前提にしている。それでは、写した内容に拡張機能の CI がかからない。

## A sync pull request with nothing left to take loses its branch first

- 拡張機能が既に `main` を記録していて、`sync/channel-volume-core` からのプルリクエストがまだ開いているとき、同期は、読んだコミットに lease を掛けてブランチを消し、その後で、プルリクエストを番号で、コメントを付けて閉じる。ただし、最後のコミットをほかの人が作った・コミットしたプルリクエストは開いたままにする。消す前にブランチが動いたとき・ブランチを消せなかったときは、プルリクエストを開いたままにして走行を失敗にする。fork から出たプルリクエストは、ブランチの名前が同じでも、更新も閉じることもしない (`README.ja.md` の「共通ファイルを変えるとき」)。
- ヘッドのブランチが消えるのは、マージしたときだけ。マージせずに閉じたプルリクエストのブランチは、同期が消さなければ残る。

## A sync looks for a file left behind among the groups the lock gave

- `sync.mjs` は、渡した組を、記録するコミットと一緒に拡張機能の `core.json` に `core.given` として書く。次の同期は、記録したコミットでのそれらの組のファイルの中だけから、残ったファイルを探す。
- `core.given` が無いとき、または `core.commit` と違うコミットを書いているときは、記録したコミットのすべての組を読む。`core.given` を書かない `sync.mjs` のコミットから手で同期すると、`core.commit` だけが動いて `core.given` は元のまま残り、そこに書かれた組は記録したコミットが渡した組ではなくなる。

## Dependabot runs here alone

- 共有のワークフローが使う Action の版は、ここで上げる。このリポジトリの `dependabot.yml` が、自分のワークフローと `shared/.github/workflows` を見る。拡張機能は `dependabot.yml` を持たず、上がった版は、共有するほかの変更と同じ道で拡張機能へ届く。
- auto-merge のワークフローは、必須のチェック `auto-merge` を出すので、それを受け取る拡張機能に残す。

## The shared code is tested and covered here alone

- 共通コードのテストはここに置き、`node:test` で書く。テストが通してしまう変異の記録も、拡張機能の記録ではなく、ここに置く。
- `core/common.js` の変異は、理由つきで記録したものを除いて、ここのテストだけで全部落とす。共有の `ci.yaml` は拡張機能のカバレッジの報告から `core/` を外し、拡張機能は、共通コードの行を通すためだけのテストを持たない。

## Differences between the extensions are unified

- 拡張機能が同じことをする所は、1 つの形でする。修正は、どの拡張機能にも入れる。サイトに固有のものは、そろえない。
- どの形へそろえるかは、下の節で決まっている。下の節に無い、利用者に見える動きの判断が出たら、問いとして挙げる。

## The settings list shows `Auto (—)` where Auto is on and no gain is stored

- 設定ページの一覧で、Auto がオンで、保存したゲインが無い行は、`Auto (—)` と出す。

## A type with no field of its own has no stored gain

- 古い行の形の 1 つだけの `gain` と、種類ごとの欄の両方を持つ行で、ある種類の欄が無いとき、その種類は保存値なしとして扱う。1 つだけの `gain` を読むのは、種類ごとの欄が 1 つも無い行だけ。

## A stored gain is 0 to 600%

- 書き込みが保存するのは、0 以上 6 以下の有限のゲインだけ。yt-channel-volume は、保存するゲインを送る前にこの範囲へ収め、worker は範囲の外の値を受け付けない。

## A refused or failed popup action raises one notice

- 操作が断られたときも、保存に失敗したときも、popup は `gainSaveFailed` を出して状態を読み直す。

## A drag on the popup's slider is heard as it moves

- popup のスライダーをドラッグしている間、値をプレビューとして音に出す。ボタンを押したままの間は、プレビューを 1 秒ごとに送り直す。

## A gesture saves only where it moved the value

- 保存していないプレビューが残ったままキーを離したとき、またはフォーカスが外れたときは、値が動いていたときだけ保存する。残ったプレビューは、入力が止まって 2 秒で保存値に戻る。
- 設定ページの Target LUFS も同じ規則にする。キーを押し続けている間に値が始めの値へ戻ったときも、キーが値を動かしていれば書き込む。保存済みと同じ値の書き込みは、ページが値を比べて止めるのではなく、書き手の側で省く。

## A press of the pointer leaves a key hold to the key

- スライダーで矢印キーを押し続けている最中に、同じスライダーをポインターで押しても、押し続けは続ける。キーが動かした値は、キーを離したところで保存する。popup でも設定ページでも同じ。

## A value key pressed again stays in the hold it is in

- 値を動かすキーを押している最中に、そのキーが繰り返しでなくもう一度押されたら、押し続けの続きとして扱う。`createSliderKeys().press` が押し続けの始まりと答えるのは、値を動かすキーが 1 つも押されていないときだけ。

## A drag's release is taken on the slider

- スライダーの外で離したドラッグの `pointerup` は、popup でも設定ページでも、スライダーで受ける。コードは、押された range の入力欄が、押したポインターを捕まえることを前提にしている。だから、ポインターをどこで離しても、離したことと `change` はスライダーに届く。

## A popup that cannot read the settings shows the reload screen

- popup が設定を読むのに失敗したときは、タブに届かないときと同じ画面 (`#reloadNeeded`) を出す。

## The button of the display unit in use writes nothing

- 設定ページで、既に選ばれている単位のボタンを押しても、書き込みは起きない (何も変えない書き込みは省くため)。そのため、保存の失敗で出たエラーの行は、そのボタンを押しても消えない。

## A message the catalog lacks shows its key

- popup と設定ページで、`data-i18n` の要素のメッセージがカタログに無いときは、キーをそのまま出す。`<html lang>` はカタログから設定する。HTML の中でその要素が持つ文字は、キーそのものにする。

## A failed delete on the settings page is told with an alert

- 行の削除、または全部の削除が失敗したとき、設定ページは `alert` で知らせる。

## The name a write carries

- 書き込みが行に名前を付けるやり方を共有する。文字でない名前は捨てて、書き込みは続ける。ID そのものと同じ名前では、保存済みの名前を置き換えない。名前の無い新しい行は、ID を名前にする。

## An earlier all-types Auto flag fills only the types without one

- 書き込みの前に、古い行の形の、全種類に効くフラグで、自分のフラグを持たない種類だけを埋め、その後でそのフラグを消す。

## The worker's listener is shared, and the message types are not

- ほかの場所に頼まれた書き込みを受ける service worker の受け口を共有する (`createWriteListener`)。受け口は、メッセージが名指す書き込みを引き、断ったときと保存に失敗したときは `reason` を付けて答える。各拡張機能は自分のメッセージの型をそのまま使い、書き込みの表を受け口に渡す。
- 受け口が知らない型のメッセージは `console.warn` で記録し、答えない。ただし、拡張機能が無視すると名指した型は記録しない。
- `reason` の語は、どの拡張機能でも同じ 1 組にする: `invalid-mutation`・`stored-state-invalid`・`storage-update-failed`・`settings-update-failed`。

## The popup asks for the state every second

- popup は、開いている間、1 秒ごとにタブへ状態を聞く (`pollTabState`)。content script は自分からは状態を送らない。

## The gain overlay is on by default

- 設定に選択が無いとき、どの拡張機能でも、プレイヤーの音量の隣にゲインを表示する。
- 既定値は、ここの 1 つの定数 `DEFAULT_SHOW_GAIN_OVERLAY` にまとめ、各拡張機能の content script と設定ページがそれを読む。設定ページの HTML の `checked` は拡張機能に残し、拡張機能のテストが定数の値と合っていることを見張る。

## The popup's presets are shared

- プリセットのボタンは、共有の `bindPresets` がつなぐ。各ボタンは、自分のパーセントを `data-vol` に持つ。
