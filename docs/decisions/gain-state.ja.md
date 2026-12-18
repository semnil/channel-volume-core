# Gain-state decisions

[English](gain-state.md)

ゲインや設定が変わり、保存されるまでの経路について、今の規則を書く。これらの経路が何をするかは、各拡張機能の `docs/gain-change-and-save.md` と [shared-files.ja.md](../shared-files.ja.md) にある。

## The design document changes in the commit that changes the behaviour

- 各拡張機能は `docs/gain-change-and-save.md` とその日本語版を持つ。経路の動きを変える修正は、同じコミットで文書も直す。

## A failed apply is reported

- yt-channel-volume の `content.js` で、ゲインをかけるつながりは、どれも失敗を `reportFailure` に回す。移動の後の最初の適用と同じ。
- `commitGain` は、音声の経路がつながってから `currentGain` を変える。Auto の経路の例外も捕まえて、同じように報告する。

## A settings save that fails puts the control back and says so

- 設定ページで、Target LUFS・ゲインの表示・表示単位の変更は、保存が終わるのを待つ。保存に失敗したら、操作部品を保存値に戻し、`settingsSaveFailed` を出す。
- 保存に失敗し、続く読み直しにも失敗したときは、どの拡張機能も `settingsLoadFailed` を出す。「保存済みの値へ戻した」というお知らせは出さない (そのときは戻っていない)。

## A preview holds off every other gain

- yt-channel-volume と twitch-channel-volume では、popup からのプレビューが鳴っている間、ほかのきっかけで届いたゲインをかけない。twitch-channel-volume では、ストレージの変更 (そのタブ自身の定期の保存 `saveMeasurement` を含む) と、Integrated の値から来る Auto のゲインが、これに当たる。
- 操作の終わり (その `change` か保存が届いたとき、またはプレビューが止まったとき) に、content script が最新の保存値と比べる。断られた操作の後は、最新の保存値をかけて知らせる。
- ボタンやキーを押している間は、操作を終えない。popup は 1 秒ごとにプレビューを送り直し、content script は、最後のプレビューが届いてから 2 秒でプレビューを終える。

## A change the settings start is made again once where it was overtaken

- yt-channel-volume では、設定の変更が始めた適用が、途中でストレージが動いて捨てられたとき (`storageRevision`)、読み取りが落ち着いた後で 1 回だけやり直す。これを補うために、チャンネルの通知のたびに保存を足すことはしない。
- twitch-channel-volume は、起動のとき、移動のとき、持ち主のイベントで Integrated の値を取るチャンネル (`currentMeasurementTarget`) が変わったときに、「保存した LUFS をシードにしたリセットがまだ」の印 (`seededResetPending`) を立てる。印が立っている間は、勝った側の読み直しがそのリセットを送る。
- twitch-channel-volume では、設定の変更が始めた読み直しが追い越されたときは、落ち着いた後で、読み直しと Auto のゲインの保存を 1 回やり直す。

## The settings are written by the service worker, a field at a time

- yt-channel-volume と twitch-channel-volume は、設定を service worker の列を通して項目ごとに書く。
- worker は、書くように頼まれた値を確かめ、範囲の外の Target LUFS、`%` と `dB` 以外の単位、真偽値でないトグルを断る。

## A key hold saves once

- popup のスライダーでキーを押している間は、プレビューだけを送り、ゲインは `keyup` で 1 回保存する。設定ページの Target LUFS も、キーを押している間は表示だけを変え、`keyup` で 1 回書く。キーを押したまま `blur` したら、そこで押し続けを終えて保存する。
- 押し続けを始め、続けるのは、range の入力欄の値を動かすキー (矢印キー、PageUp と PageDown、Home と End) だけ。
- 押している値のキーを数え、最後の 1 つを離したところで 1 回保存する。
- twitch-channel-volume の、広告中のゲインのスライダーも、Target LUFS のスライダーと同じ形にする。
- 押し続けの最中にポインターで押しても、押し続けは終わらない ([shared-code.ja.md](shared-code.ja.md) の「A press of the pointer leaves a key hold to the key」)。

## A blur ends the gesture

- popup のスライダーのドラッグは、popup がフォーカスを失ったところで終える。`blur` の時点の値を保存し、次に押すまで `input` と `change` を無視する。twitch-channel-volume では、移動で途切れたドラッグも、これで終わる。
- 無視した `change` では、どの拡張機能でも、つまみを `blur` のときに保存した値へ戻す。「次に押す」は、`pointerdown` か、繰り返しでない `keydown`。
- 設定ページのスライダーも同じ形にする。つまみを押している間の `blur` で操作を終えて 1 回書き、その後の `input` は無視し、`change` ではつまみを書いた値へ戻す。
- つまみそのものの `blur` (ドラッグの途中で Tab を押したとき) でも、popup と設定ページのどのスライダーも、ドラッグを終える。Tab の時点の値で 1 回保存し、その後のドラッグは捨てる。

## A write that changes nothing is left out

- 中身が変わらない書き込みはしない。twitch-channel-volume では、同じ持ち主についての持ち主のイベントの繰り返し、既に整っている状態への `normalizeChannels`、今と同じ値の設定の保存。どの拡張機能でも、既に選ばれている表示単位のボタン。
- twitch-channel-volume の、今と同じ値のゲインの保存と、変わらない LUFS の定期の保存 (`saveMeasurement`) は、省かない。それらが進める版・通し番号・`lastMeasuredAt` に意味がある。

## A settings change saves Auto's gain only where the target or Auto's default changed

- yt-channel-volume と twitch-channel-volume で、設定の変更が Auto のゲインを保存するのは、Target LUFS か Auto の既定値が変わったときだけ。この制限は保存だけに掛かり、ゲインのかけ直しには掛からない。
- 表示単位、ゲインの表示、twitch-channel-volume の広告中のゲインの変更では、保存しない。

## Only a tab that is playing writes

- 同じチャンネルを 2 つのタブで開いているとき、Auto の自分の保存 (yt-channel-volume) と定期の保存 `saveMeasurement` (twitch-channel-volume) をするのは、メディアが止まっておらず、ミュートでもないタブだけ。音量が 0 (要素の音量が 0、または拡張機能のゲインが 0%) でも、再生中に数える。
- yt-channel-volume で、最後の適用の後に再生が始まったタブは、次の適用を待たずに、`play` のイベントで Auto の自分の保存をする。
- twitch-channel-volume で、設定の変更が始める Auto のゲインの保存も、再生中のタブだけが送る。

## Nothing is saved for a new URL from a message until its first apply is done

- yt-channel-volume では、新しい URL の最初の適用が終わるまで、届いたメッセージでは保存しない (ライブの保存も、Auto の保存も)。「まだ返事が無い」答えの `isLiveContent` が false のときは、「分からない」として扱う。
- 止めるのは、メッセージがきっかけの保存だけ。設定の変更、popup を開いたこと、`play` がきっかけの保存は止めない。

## A popup action is refused until the channel of the URL's video is known

- yt-channel-volume では、新しい URL が名指す動画についてチャンネルが決まるまで、popup からの操作を `state moved` で断る。popup は、ほかの断りの後と同じく状態を読み直す。

## The fetch hook takes only the player response of the URL's video

- yt-channel-volume の fetch のフックは、`/youtubei/v1/player` の応答のうち、URL の動画の `videoDetails` を持つものだけを受け取り、ほかは捨てる。コードは、ライブのページがほかの種類のプレイヤーの応答も受け取ることを前提にしている。

## The DOM's channel is not used after a navigation until the bridge names the video's channel

- yt-channel-volume では、移動の後、ブリッジがその動画のチャンネルを名乗るまで、DOM が示すチャンネルを使わない。コードは、DOM が前のページのチャンネルを示し続けることがあるのを前提にしている。

## A channel's live URL takes the video of the canonical link

- yt-channel-volume は、チャンネルのライブ URL の動画を、ページの canonical リンクから読む。プレイヤーの応答が同じ動画を名指すまで待つ守りは入れない。コードは、そういう URL へ入るとページが読み込み直されることを前提にしている。だから、そのリンクは新しいページのものになる。

## An owner response with no video id is not taken

- twitch-channel-volume のブリッジは、動画を名指さない持ち主の応答を、今の画面の VOD の持ち主として受け取らない。

## A player swapped in during a preview is connected at once

- yt-channel-volume では、プレビューが鳴っている最中にプレイヤーが入れ替えた `<video>` を、次のプレビューのメッセージを待たずに、その場で音声の経路につなぐ。
- twitch-channel-volume は、新しい要素をブリッジの 1 つの `GainNode` につなぐ。

## A change notice during a press leaves the thumb alone

- 設定ページで、スライダーのつまみを押している間に届いた、前の保存の変更通知からは、目標値だけを取り込む。つまみにも、そのラベルにも触れない。
- ポインターを、押したときと同じ値で離したとき (`change` が出ないとき) は、ページが目標値を描く。`blur` で終えた押下も、目標値を描く。

## What the documents say about sync follows Chrome's documentation

- 「設定が利用者のほかのコンピューターへ届く」という記述は、Chrome の `chrome.storage` のドキュメントが挙げる条件 (同期を有効にしていること、同じアカウントでログインしている Chrome であること) で書き、そのページへのリンクを添える。
- 開発者向けの文 (`AGENTS.md`、コードのコメント) と、利用者向けの文 (README とプライバシーポリシー。どちらの言語も) の両方を、同じ言い回しにする。

## A pull request is swept on the lines it changes

- プルリクエストでは、変えた行だけを変異テストに掛ける。ソースの全体に掛けるのは、プルリクエストとは切り離して、ときどき行う。

## Coverage is reported to Codecov

- テストを `NODE_V8_COVERAGE` を付けて動かし、`tools/coverage/v8-to-lcov.mjs` が、V8 の残した記録を、パッケージに入る JS ファイル (`core/` と `audio-worklet.js` を除く) の lcov の報告にする。それを `codecov/codecov-action` が送る。公開リポジトリは、トークン無しで送る。
- Codecov のチェックは既定のままにする。project のチェックは、カバレッジが base より下がると失敗する。patch のチェックは、変更のカバレッジが base の全体の値を下回ると失敗する。
- 送るのに失敗すると、プルリクエストではテストのジョブが失敗し、`main` への push では緑のままになる ([shared-files.ja.md](../shared-files.ja.md#workflows) の「ほかのワークフロー」)。
