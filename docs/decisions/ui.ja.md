# Interface decisions

[English](ui.md)

popup と設定ページについて、どの拡張機能にも当たる今の規則を書く。これらのページのうち拡張機能が共有する部分は、[shared-files.ja.md](../shared-files.ja.md#popup) の「popup」「設定ページ」「スライダーの操作」にある。

## The extensions share one look

- 拡張機能は 1 つのシリーズで、popup と設定ページは次の点をそろえる:
  - 配色: 背景 `#1a1a2e`、より深い `#0f0f23`、パネル `#16213e`、アクセントは青緑 `#4ecdc4`・黄 `#f9ca24`・ピンク `#ff6b9d`。
  - popup: ヘッダー (題名と、設定を開く歯車)、情報の区画 (チャンネルの名前、種類のバッジ、1 行に並ぶ 3 枚のカード: Integrated・Suggested・Current)、適用の区画、手動の区画 (スライダーと 6 つのプリセット: 0・50・100・200・400・MAX)。
  - 設定ページ: 見出しの下に区画のカード (`#1a1a2e`、角の丸み 10px) を並べ、Target LUFS、表示単位の切り替えボタン、保存したチャンネルの表を置く。
  - どちらも持つメッセージの名前 (`targetLufs`・`displayUnit`・`savedChannels`・`applyToChannel`・`clearAll`・`manualVolume` など)。
- 1 つの拡張機能の画面を変えるときは、ほかの拡張機能の同じ画面と見比べて、名前・配色・並びをそろえる。1 つのプラットフォームにしか無いもの (広告、ライブか VOD かの種類) を popup に出すときも、カードの並びは崩さない。

## A value only one platform has does not get a popup card

- ほかの拡張機能に無いカード・行・数値は、popup に足さない。要ると思ったときは、足す前に問いとして挙げる。
- 補助の値は拡張機能の状態にとどめる。読む場所は、設定ページか開発のときのログ。

## Polling may write a control the viewer cannot operate

- 規則は `AGENTS.md` の「Conventions」にある。決め手は、その瞬間に視聴者がそのコントロールを操作できるかどうか。1 つの要素を書くのは 1 つの経路だけにする。
- popup は、Auto がゲインを握っている間、手動のスライダーとプリセットのボタンに `disabled` を付ける (各拡張機能の `popup.js` の `manualDisabled`)。`disabled` のコントロールはドラッグを受け付けない。ポーリングのたびに今かかっているゲインへ合わせるので、スライダーは鳴っているゲインを示す。
- Current のカードは 1 つの経路から書く。

## Muted text is `#999`

- popup と設定ページの淡い色の文字は `#999`。この色はシリーズの色で、どの拡張機能にも当たる。
