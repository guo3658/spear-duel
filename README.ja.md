# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/guo3658/spear-duel?display_name=tag&sort=semver)](https://github.com/guo3658/spear-duel/releases/latest)
[![GitHub stars](https://img.shields.io/github/stars/guo3658/spear-duel?style=flat)](https://github.com/guo3658/spear-duel/stargazers)

[简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Español](README.es.md)

[プロジェクトホーム](https://github.com/guo3658/spear-duel) · [最新リリース](https://github.com/guo3658/spear-duel/releases/latest) · [Issue](https://github.com/guo3658/spear-duel/issues) · [コントリビューション](CONTRIBUTING.md)

![长矛对决游戏画面](public/art/cover.jpg)

---

Spear Duel は、ブラウザで遊べる 3D の槍対戦ゲームです。照準、投擲、近接攻撃、ガード、カウンター、移動、地形を組み合わせて勝機を作ります。

> 現在のバージョン 3.0.0　·　Node.js 20 以降が必要　·　デスクトップブラウザとモバイル操作に対応

## ドキュメント案内

[クイックスタート](#クイックスタート) · [ゲームモード](#ゲームモード) · [操作](#操作) · [開発コマンド](#開発コマンド) · [コミュニティ資料](#コミュニティ資料) · [セキュリティ](SECURITY.md) · [変更履歴](CHANGELOG.md) · [Releases](https://github.com/guo3658/spear-duel/releases)

## 特徴

- 攻撃距離、技、守り方が異なる 4 種類の武器を切り替え可能
- 10 人のキャラクターと 5 つのマップ。遮蔽物、乗り越え、破壊、地形ギミックに対応
- ストーリーチャプター、エンドレス、AI 対戦、フレンド対戦、神殿争奪、練習場
- 溜め投げ、近接コンボ、ガード、パリィ、ローリング、打ち上げ、固有技
- キーボードとマウス、タッチ操作で同じ戦闘ルールを利用可能
- キャラクター、モーション、武器、シーン素材を確認できるワークショップとエディター

## ゲームモード

| モード               | 内容                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| ストーリーチャプター | 5 章の挑戦。通常ステージは 1 ラウンド、ボスステージは 3 戦 2 勝。全章クリアでエンドレスが解放されます。 |
| エンドレス           | 連勝を伸ばし、勝利するたびに体力を回復します。                                                          |
| AI 対戦              | コンピューター相手の 5 戦 3 勝形式の対戦です。                                                          |
| フレンド対戦         | 同じ LAN、または接続可能なゲームサービスで友達と対戦します。                                            |
| 神殿争奪             | 制限時間内に金のリングを合計 4 秒確保するか、相手を倒すと勝利です。                                     |
| 練習場               | 武器、コンボ、マップ、防御のタイミングを練習できます。進行状況には影響しません。                        |

## 戦闘システム

- **遠距離と近距離の切り替え**　槍、弓、飛刀で狙って投げ、近距離攻撃でプレッシャーを維持します。
- **コンボと派生技**　移動、ジャンプ、連続入力と `J`、`K` を組み合わせて技を変化させます。
- **防御と反撃**　ガード、パリィ、ローリング、ジャスト回避で反撃の隙を作ります。
- **防護と離脱**　連続被弾でダメージ軽減と離脱保護が発生し、攻撃のテンポを変える必要があります。
- **マップの相互作用**　石灯籠などの遮蔽物を壊し、障害物を越えて相手の背後を狙えます。
- **戦闘レポートとリプレイ**　試合後に命中、ダメージ、防御、リプレイを確認できます。

## クイックスタート

## 必要な環境

- Node.js 20 以降
- npm
- WebGL に対応した最新ブラウザ

## インストールと起動

```bash
git clone https://github.com/guo3658/spear-duel.git
cd spear-duel
npm ci
npm run build
npm start
```

サーバーはデフォルトで `http://127.0.0.1:4189/` で起動します。別のアドレスやポートを使う場合は `HOST` と `PORT` を設定してください。

```bash
HOST=127.0.0.1 PORT=4189 npm start
```

macOS では `起動長矛对决.command` をダブルクリックして起動することもできます。

フレンド対戦では全員が同じアクセス可能なサービスに接続し、同じバージョンを使ってください。各プレイヤーは 1 試合につき 10 秒の再接続を 1 回利用できます。

## 操作

| 操作               | 入力                                            |
| ------------------ | ----------------------------------------------- |
| 移動               | `A` / `D`                                       |
| ジャンプ           | `Space`                                         |
| ローリング         | `Shift`                                         |
| 照準と投擲         | マウス左ボタンを押して溜め、離して攻撃          |
| 突き、押し、短攻撃 | マウス右ボタンまたは `E`                        |
| ガード             | 刀を持ってマウス右ボタンを押し続ける            |
| 武器切り替え       | `Q`                                             |
| 固有技             | `F`                                             |
| 方向技             | 移動、ジャンプ、後退と `J` / `K` を組み合わせる |

連続入力で派生技が発生します。ガード成功後は早めに `F` を押して反撃できます。モバイルでは画面左で移動、右で照準と攻撃を行います。

## 開発コマンド

```bash
npm run build          # クライアント、サーバー、エディターをビルド
npm start              # ゲームサーバーを起動
npm run check          # TypeScript の型チェック
npm test               # 完全回帰テストを実行
npm run test:contact   # モーション、接触、衝突テストを実行
npm run test:library   # 素材ライブラリテストを実行
npm run test:network   # ネットワークテストを実行
npm run editor         # ワークショップエディターを起動
```

## コミュニティ資料

- [貢献ガイド](CONTRIBUTING.md)
- [セキュリティポリシー](SECURITY.md)
- [行動規範](CODE_OF_CONDUCT.md)
- [変更履歴](CHANGELOG.md)

## ライセンス

オリジナルのプロジェクトコードは [MIT License](LICENSE) で公開しています。第三者のコード、モデル、音声、素材にはそれぞれのライセンスとクレジット要件があります。利用や再配布の前に [第三者通知](THIRD_PARTY_NOTICES.md) と [`LICENSES/`](LICENSES/) を確認してください。
