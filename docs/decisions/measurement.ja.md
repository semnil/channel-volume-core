# Measurement decisions

[English](measurement.md)

共通のメーターのシードに与える重みについて、今の規則を書く。メーターが何をするかは [shared-files.ja.md](../shared-files.ja.md#loudness) の「`core/loudness.js`」にある。シードから出た値を twitch-channel-volume がどう見せるかは、その拡張機能の記録にある。

## The seed's floor applies whatever window count the stored value carries

- シードは `max(MIN_SEED_WINDOWS, 保存した窓数)` 個の窓として入れる。下限の 300 窓 (30 秒) は、窓数を持たない保存値だけでなく、それより小さい窓数を持つ保存値にも当てる。
- 壊れた保存値にも下限の重みが付くので、その保存値は 1 分より長くゲインを押さえる。目標を -18 LUFS にし、保存値が 1 窓 (400 ms の -8 LUFS) のとき、ゲインは 60 秒のあいだ 32% のまま (正しい値は約 190%) で、最初に動くのは約 87 秒後、2 分後に 67%、10 分後に 116% になる。
- 下限と上限は、この動きの修正としては動かさない。どちらかを変えるときは、コードを変える前に、問いとして挙げる。

## The seed's cap is three minutes

- 上限は `MAX_SEED_WINDOWS` の 1800 窓 (3 分)。
