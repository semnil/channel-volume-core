# Auto decisions

[English](auto.md)

Auto がレベルからゲインを決めるやり方について、今の規則を書く。共通コードが何をするかは [shared-files.ja.md](../shared-files.ja.md#gain) の「ゲイン」と「`core/loudness.js`」に、各拡張機能がそれをどう使うかはその拡張機能の `docs/design.md` にある。

## Auto follows the level directly

- yt-channel-volume と twitch-channel-volume の Auto は、レベルが求めるゲインを、上げるときも下げるときも同じようにかける。かけ直すのは `AUTO_FOLLOW_INTERVAL_MS` (1000 ms) に 1 回まで。追従を遅らせたり制限したりする仕組みは無い。上げるときも、下げるときと同じく、レベルが求めたらすぐにかける。
- twitch-channel-volume は `applyAutoGain` をこの間隔に間引く。yt-channel-volume は配信のレベルをこの間隔のタイマー (`syncLiveFollow`) で読み直し、配信のレベルが分かるまでは、保存したゲインをかける。

## A level at or below -45.6 LUFS is no level

- -45.6 LUFS 以下のレベルは、レベル無しとして扱う。表示せず、Auto は追従せず、保存したゲインをかける。-45.6 は、最大のゲイン (+15.56 dB) をかけても最低の Target LUFS (-30) に届かなくなる境目。
- 床は、Integrated のレベルとシード (`core/loudness.js` の `LEVEL_FLOOR_LUFS`) と、拡張機能がほかから受け取るレベル (`core/common.js` の `LEVEL_FLOOR_LKFS` と `levelAboveFloor`) に掛ける。2 つの数が同じであることはテストが見張る。床は窓ごとには掛けない。窓ごとの絶対ゲートは -70 LUFS。
- 床以下のレベルの隣に保存された Auto のゲインは、そのバージョンにかかわらず、またレベルから出したものかどうかにかかわらず、床より上の測定値が保存されるまで使わない。`gainTookNoLevel` は保存した測定値だけを見る。
- yt-channel-volume は、無音を読み取ったら、手元のレベルと Auto が使うレベルの両方を消す。
- 音源は、無音を、どのゲインでも届かないほど低いレベルとして知らせることがある (yt-channel-volume の `docs/design.md` の「A live stream's own level」)。
