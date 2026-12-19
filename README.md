# liquid-glass.js

タグを1行貼って属性を付けるだけで、Apple Liquid Glass風の**屈折するガラス**を自分のサイトに入れられる、依存ゼロ・1ファイルのライブラリです。

- ぼかしや透明ではなく、実際に背景のピクセルを曲げる屈折(縁ほど強く、中心はほぼ歪まない凸レンズ形)
- 色収差(R/G/Bで曲がり方が違う)つき
- 動的に追加した要素やサイズ変更にも自動で追従
- 屈折が使えないブラウザでは、自動でぼかしのガラスに切り替わる

## 導入

```html
<script src="https://cdn.jsdelivr.net/gh/sansyokudango1212-commits/Liquid-Glass-For-HTML/liquid-glass.min.js" defer></script>

<div data-liquid-glass>ここがガラスになる</div>
```

そのあとhttps://sansyokudango1212-commits.github.io/Liquid-Glass-For-HTML/でコマンドを取得してください。
これだけです。CSSの追加や初期化コードは要りません。URLにバージョンを書いていないので、**常に最新版**が読み込まれます(固定したい場合は下の「配布のしかた」を見てください)。ガラスの後ろに画像・文字・線など、**背景になるもの**があるほど屈折が分かりやすくなります。

`demo.html` を開くと、スライダーで調整しながら貼るコードをコピーできます。

## AIに渡す用のコピペ文

ChatGPTやClaudeなどのAIに、自分のHTMLをリキッドグラス化してもらうときは、次の文と先程のhttps://sansyokudango1212-commits.github.io/Liquid-Glass-For-HTML/で取得したコマンドと一緒にHTMLを渡してください。

````text
次のHTMLの、ガラスにしたい部分(カード、ヘッダー、ボタン、モーダルなどのパネル)を、liquid-glass.js でリキッドグラス(屈折するガラス)にしてください。

【やること】
1. </body> の直前に、次の1行を追加する。
   <script src="https://cdn.jsdelivr.net/gh/sansyokudango1212-commits/Liquid-Glass-For-HTML/liquid-glass.min.js" defer></script>
2. ガラスにしたい要素に、属性 data-liquid-glass を付ける。
   例: <div class="card" data-liquid-glass>…</div>
3. ページの下のほうのクレジットに「Liquid Glass: OSAYU®」を1行追加する。

【やってはいけないこと】
- 自分でCSSやJavaScriptを書いて、ガラス効果を作らない(ライブラリがすべて自動でやる)。
- backdrop-filter や filter を、ガラスの要素に自分で書かない。
- ガラスの親要素に filter、opacity(1未満)、mask、clip-path、mix-blend-mode を付けない(付けると屈折しない)。
- 背景色・枠・角丸などの見た目は、ふつうのCSS(background, border, border-radius)で上書きしてよい。

【調整したいとき(任意)】
- 屈折の強さ: data-lg-strength="1.4"(既定 1、0で屈折なし)
- 縁の幅: data-lg-bezel="56"
- ぼかし: data-lg-blur="3"
- 色収差: data-lg-aberration="1"(0でなし)
- 角の丸みは、その要素の border-radius がそのまま使われる。

【注意】
- ガラスの後ろに、画像・文字・線などの背景がないと、屈折は見えない。
- Chrome / Edge などでは屈折し、Safari / Firefox では自動でぼかしのガラスになる(正常な動作)。

変更したHTML全体を出力してください。
````

ガラスの後ろに背景がある場所を選んでもらうと、屈折がよく見えます。

## 属性

要素に付ける属性です。すべて省略できます。

| 属性 | 既定値 | 説明 |
|---|---|---|
| `data-liquid-glass` | — | これを付けた要素がガラスになる |
| `data-lg-strength` | `1` | 屈折の強さ。`0` で屈折なし(ぼかしだけ) |
| `data-lg-bezel` | `56` | 屈折する縁の幅(px) |
| `data-lg-blur` | `3` | 屈折が有効なときのぼかし(px)。屈折を見せるため弱めが基本 |
| `data-lg-saturate` | `1.8` | 彩度 |
| `data-lg-aberration` | `1` | 色収差の量。`0` でなし |
| `data-lg-fallback-blur` | `14` | 屈折が使えないブラウザでのぼかし(px) |
| `data-lg-unstyled` | — | 背景・枠・影の既定スタイルを付けない |

形は、要素の `border-radius` から自動で読み取ります(円・ピル・角丸すべて可)。四隅は左上の値で揃えます。

## 見た目のカスタマイズ(CSS変数)

背景・枠・影・角丸の既定値は詳細度0で入っているので、普通のCSSで上書きできます。CSS変数でも変えられます。

```css
:root {
  --lg-bg: rgba(255, 255, 255, .08);
  --lg-border: rgba(255, 255, 255, .35);
  --lg-radius: 32px;
  --lg-blur: 2px;
}
```

| 変数 | 既定値 |
|---|---|
| `--lg-bg` | `rgba(255,255,255,.10)` |
| `--lg-border` | `rgba(255,255,255,.28)` |
| `--lg-radius` | `24px` |
| `--lg-shadow` | 影 + 上端のハイライト |
| `--lg-blur` / `--lg-saturate` / `--lg-fallback-blur` | 属性と同じ |

## JavaScript API

```js
LiquidGlass.apply(el, { strength: 1.4, blur: 2 }); // JSから適用
LiquidGlass.remove(el);                             // 外す
LiquidGlass.refresh();                              // 見た目をJSで変えたあとに作り直す
LiquidGlass.configure({ strength: 1.2, bezel: 48 }); // 全体の既定値を変更
LiquidGlass.setMode('auto' | 'on' | 'off', persist); // persist=true でlocalStorageに保存

LiquidGlass.supported; // この環境で屈折が使えるか
LiquidGlass.active;    // いま屈折が有効か
```

`<script>` タグに `data-selector=".card, .modal"` を付けると、属性を書かなくてもそのセレクタの要素を自動でガラスにできます。

## 対応ブラウザ

| ブラウザ | 表示 |
|---|---|
| Chrome / Edge / Opera / Brave など(Chromium系) | 屈折 + 色収差 |
| Safari / Firefox | ぼかしのガラス(自動で切り替わる) |

`backdrop-filter` にSVGフィルタを渡せるのが現状Chromium系だけのためです。Safari / Firefoxで屈折している「ふり」はしません。OSの「透明度を下げる」設定がONの場合も、屈折は使わずぼかしになります。

## 注意点

- **祖先要素に注意**: ガラスの祖先に `filter`、`opacity` が1未満、`mask`、`clip-path`、`backdrop-filter`、`mix-blend-mode` があると、背景を取得できず屈折しません(CSSの仕様上の制約です)。
- **サイズ**: 40px未満、または面積が約150万px²を超える要素には屈折をかけません(マップ生成が重くなるため)。
- **スマホ(タッチ端末)**: 軽量モードで動きます(色収差なし、マップ解像度を下げる、スクロール中だけ屈折を外す)。`LiquidGlass.setMode('on')` でフル品質にできます。
- **大量の要素**: 屈折は要素ごとにフィルタを作ります。同じサイズの要素はフィルタを共有しますが、数十個以上を同時に出すのは避けてください。

## 配布のしかた(GitHub + jsDelivr)

1. GitHubのリポジトリに `liquid-glass.js` と `liquid-glass.min.js`、`demo.html`、`README.md` を置く
2. 更新したら、`v1.0.1` のように**新しいリリース(タグ)を作る**
3. 次のURLで、常に最新のリリースが配信される

```
https://cdn.jsdelivr.net/gh/sansyokudango1212-commits/Liquid-Glass-For-HTML/liquid-glass.min.js
```

| URLの書き方 | 配信されるもの |
|---|---|
| バージョンなし(上記) | 最新のリリース |
| `@1` | v1系の最新(互換性が保たれる) |
| `@1.0.1` | その版に固定 |
| `@main` | mainブランチの最新(リリース不要) |

- jsDelivrはキャッシュするため、更新が全員に届くまで数時間かかることがあります。すぐ反映したいときは、次のURLを一度開くとキャッシュが消えます。
  `https://purge.jsdelivr.net/gh/sansyokudango1212-commits/Liquid-Glass-For-HTML/liquid-glass.min.js`
- 「常に最新」は、仕様を変えた(属性名を変えた、など)ときに、使っているすべてのサイトへ即座に影響します。既存の属性は消さずに互換を保ち、互換が壊れる変更をするときは別ファイル名(例: `liquid-glass-v2.min.js`)で出すのが安全です。

## クレジット

このライブラリを自分のサイトで使うときは、サイトのクレジット(フッターや「About」など)に **OSAYU®** と記載してください。

```
Liquid Glass: OSAYU®
```

## ライセンス

MIT License。ソースコードをコピーして配布する場合は、ファイル先頭の著作権表示(`liquid-glass.js` のヘッダーコメント)を残してください。
