# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/guo3658/spear-duel?display_name=tag&sort=semver)](https://github.com/guo3658/spear-duel/releases/latest)
[![GitHub stars](https://img.shields.io/github/stars/guo3658/spear-duel?style=flat)](https://github.com/guo3658/spear-duel/stargazers)

[简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Español](README.es.md)

[專案首頁](https://github.com/guo3658/spear-duel) · [最新版本](https://github.com/guo3658/spear-duel/releases/latest) · [問題回報](https://github.com/guo3658/spear-duel/issues) · [參與貢獻](CONTRIBUTING.md)

![长矛对决游戏画面](public/art/cover.jpg)

---

《長矛對決》是一款以瀏覽器執行的 3D 長矛對戰遊戲。玩家需要在瞄準、投擲、近戰、格擋與反擊之間快速決策，並利用不同地形尋找勝機。

> 目前版本 3.0.0　·　需要 Node.js 20 或更新版本　·　支援桌面瀏覽器與行動裝置操作

## 文件導覽

[快速開始](#快速開始) · [遊戲模式](#遊戲模式) · [操作](#操作) · [開發命令](#開發命令) · [參與貢獻](#參與貢獻) · [安全政策](SECURITY.md) · [變更記錄](CHANGELOG.md) · [Releases](https://github.com/guo3658/spear-duel/releases)

## 專案亮點

- 可切換四種兵器，每種兵器都有不同的攻擊距離、招式與防守方式
- 十名角色、五張地圖，包含掩體、翻越、破壞與地形互動
- 章節闖關、無盡挑戰、人機對戰、好友對戰、神殿奪陣與練習場
- 蓄力投擲、近戰連招、格擋、彈反、翻滾、挑空與專屬招式
- 桌面鍵鼠與行動裝置觸控操作使用同一套戰鬥規則
- 內建創作工坊與編輯器，方便檢查角色、動作、兵器與場景素材

## 遊戲模式

| 模式     | 玩法                                                             |
| -------- | ---------------------------------------------------------------- |
| 章節闖關 | 五章挑戰。普通關一局定勝負，首領戰三局兩勝，通關後解鎖無盡挑戰。 |
| 無盡挑戰 | 在連續對局中爭取更高連勝，每場勝利後恢復生命。                   |
| 人機對戰 | 與電腦角色進行五局三勝的自由對戰。                               |
| 好友對戰 | 透過同一區域網路或可存取的遊戲服務與好友對戰。                   |
| 神殿奪陣 | 在限時對局中爭奪金圈，獨佔累計 4 秒或擊倒對手即可獲勝。          |
| 練習場   | 熟悉兵器、連招、地圖與防守時機，不影響闖關進度。                 |

## 戰鬥系統

- **遠程與近戰切換**　長矛、弓與飛刀可以瞄準投擲，大刀與近戰招式適合貼身壓制。
- **連招與變招**　J、K 結合移動方向、跳躍與連續輸入，可以打出不同招式。
- **防守與反制**　格擋、彈反、翻滾與極限閃避都能創造反擊窗口。
- **護體與脫身**　連續受擊會觸發減傷與脫身保護，迫使雙方改變攻擊節奏。
- **地圖互動**　石燈等掩體可以被破壞，部分場景支援跳過、翻越與繞後。
- **戰報與回放**　對局結束後可以查看命中、傷害、防守與回放資訊。

## 快速開始

## 環境需求

- Node.js 20 或更新版本
- npm
- 支援 WebGL 的現代瀏覽器

## 安裝與啟動

```bash
git clone https://github.com/guo3658/spear-duel.git
cd spear-duel
npm ci
npm run build
npm start
```

服務預設監聽 `http://127.0.0.1:4189/`。需要更換監聽位址或連接埠時，可以設定 `HOST` 與 `PORT`：

```bash
HOST=127.0.0.1 PORT=4189 npm start
```

macOS 使用者也可以直接雙擊倉庫中的 `啟動長矛對決.command`。

## 好友對戰

請讓所有玩家連線到同一個可存取的服務，並使用相同版本的專案。進行區域網路測試時，可以將 `HOST` 設定為本機區域網路位址。每位玩家每局擁有一次 10 秒重新連線機會。

## 操作

## 桌面版

| 操作             | 按鍵                            |
| ---------------- | ------------------------------- |
| 移動             | `A` / `D`                       |
| 跳躍             | `Space`                         |
| 翻滾             | `Shift`                         |
| 瞄準與投擲       | 按住滑鼠左鍵蓄力，放開後出招    |
| 突刺、推擊或短刺 | 滑鼠右鍵或 `E`                  |
| 格擋             | 持刀時按住滑鼠右鍵              |
| 切換兵器         | `Q`                             |
| 專屬招式         | `F`                             |
| 方向招式         | `J` / `K`，結合移動、跳躍或後退 |

連續點按可以觸發變招。成功格擋後可以提前按 `F` 反擊。

## 行動版

左側區域用於移動與跳躍，右側區域用於瞄準與攻擊。畫面按鈕支援翻滾、近戰、切換兵器與專屬招式。具體招式可以在遊戲內「招式表」與「玩法說明」中查看。

## 開發命令

```bash
npm run build          # 建置客戶端、服務端與編輯器資源
npm start              # 啟動遊戲服務
npm run check          # TypeScript 型別檢查
npm test               # 執行完整回歸測試
npm run test:contact   # 執行動作、接觸與碰撞專項測試
npm run test:library   # 執行素材庫測試
npm run test:network   # 執行連線測試
npm run editor         # 啟動創作工坊編輯器
```

完整測試會執行角色、動作、兵器、地圖、戰鬥、回放與連線相關檢查，執行時間可能較長。

## 專案結構

| 路徑                     | 說明                                         |
| ------------------------ | -------------------------------------------- |
| `src/`                   | 遊戲邏輯、戰鬥系統、角色、地圖與服務端原始碼 |
| `public/`                | 遊戲頁面、樣式、音訊、角色模型與場景資源     |
| `scripts/`               | 建置腳本、素材處理腳本與測試入口             |
| `editor/`                | 編輯器前端資源                               |
| `studio/`                | 創作工坊介面與工具資源                       |
| `test/`                  | 獨立測試與連線測試                           |
| `LICENSES/`              | 第三方元件與素材的授權檔案                   |
| `THIRD_PARTY_NOTICES.md` | 第三方程式碼、模型與素材的來源說明           |

## 參與貢獻

歡迎透過 Issue 回報問題或提出改進建議。提交問題時請附上作業系統、瀏覽器、Node.js 版本、重現步驟與預期結果。

提交 Pull Request 時，請說明修改目的、測試命令以及可能影響的遊戲模式。涉及第三方程式碼、模型、音訊或圖片時，也請補充來源與授權資訊。

## 社群文件

- [貢獻指南](CONTRIBUTING.md)
- [安全政策](SECURITY.md)
- [行為準則](CODE_OF_CONDUCT.md)
- [變更記錄](CHANGELOG.md)

## 授權條款

專案原創程式碼採用 [MIT License](LICENSE)。第三方程式碼、模型、音訊與素材保留各自的授權與署名要求，使用或再次散布前請閱讀 [第三方通知](THIRD_PARTY_NOTICES.md) 與 [`LICENSES/`](LICENSES/) 中的檔案。
