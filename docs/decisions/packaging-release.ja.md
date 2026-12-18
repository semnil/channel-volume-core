# Packaging and release decisions

[English](packaging-release.md)

`pack.py` が作るパッケージと、リリースのワークフローについて、今の規則を書く。これらのファイルが何をするかは、[shared-files.ja.md](../shared-files.ja.md#package) の「パッケージとアイコン」と「リリース」にある。

## The `_locales` contract is the store's locale list

- `pack.py` は、`_locales/` の下のディレクトリの名前を、Chrome ウェブストアが公開しているロケールの一覧と、ストアの綴りで照合する。Chrome のローダーが受け付けるかどうかでは照合しない。
- コードは、ローダーがストアの一覧に無いディレクトリ名も受け付けることを前提にしている。だから、ローダーが受け付けるかどうかからは、ストアが掲載するかどうかは分からない。ローダーは別の向きで効く。それが次の節。

## The locales are the names that hold a `messages.json`

- `_locales/` をたどる検査は、ディレクトリに並ぶ名前の全部ではなく、`messages.json` を持つ名前をロケールとして扱う。macOS の作業ツリーには `_locales/.DS_Store` がありうる。
- `pack.py` は、ロケールのディレクトリごとに `messages.json` を求める。コードは、Chrome がロケールとして読むディレクトリに `messages.json` が無い拡張機能を、Chrome が読み込まないことを前提にしている。

## The archive is the same bytes on every host

- `pack.py` は、どの項目も 1 つの時刻・1 つのモード・1 つのホストで書く。そのため、ツリーの更新時刻やモードがどう違っても、同じファイルからは同じ zip ができる。
- zip が同じであることは、CI のランナーが作った成果物と、同じコミットを手元で作ったものを、バイト単位で比べて確かめる。
- zip のダイジェストの値は、どの文書にも書かない。ダイジェストは、パッケージに入るファイルが変わるたびに動く。

## A four-part version is not supported

- リリースは `vN.N.N` か、それに `-beta`・`-rc`・`-alpha` を付けたもの。
- `release.yaml` が動くタグのパターンは、4 つの数字のタグに一致しない。そのため、そういうタグを push しても、ワークフローは 1 回も動かない。`tools/check-tag.sh` が断るところまで届くのは、`vN.N.N-<ほかの接尾辞>` の形のタグだけ。

## Choosing the version

- `feat:` のコミットを含むリリースはマイナーの版、修正だけのリリースはパッチの版にする。ただし、利用者に見える・聞こえるもの (表示する Loudness や、Auto がかけるゲインなど) を変える修正は、マイナーの版にする。
