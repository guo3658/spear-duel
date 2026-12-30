# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

[简体中文](#简体中文) · [繁體中文](#繁體中文) · [English](#english) · [日本語](#日本語) · [한국어](#한국어) · [Français](#français) · [Español](#español)

![长矛对决游戏画面](public/art/cover.jpg)

---

## 简体中文

一款基于浏览器的 3D 长矛对战游戏。玩家需要在瞄准、投掷、近战、格挡和反击之间快速决策，在不同地形中寻找胜机。

> 当前版本 3.0.0　·　需要 Node.js 20 或更高版本　·　支持桌面浏览器与移动端操作

### 项目亮点

- 四种兵器可切换，分别拥有不同的攻击距离、招式和防守方式
- 十名角色、五张地图，包含掩体、翻越、破坏和地形互动
- 章节闯关、无尽挑战、人机对战、好友对战、神殿夺阵和练习场
- 蓄力投掷、近战连招、格挡、弹反、翻滚、挑空和专属招式
- 桌面键鼠与移动端触控操作共用同一套战斗规则
- 内置创作工坊和编辑器，便于检查角色、动作、兵器和场景素材

### 游戏模式

| 模式 | 玩法 |
| --- | --- |
| 章节闯关 | 五章挑战。普通关一局定胜负，首领战三局两胜，通关后解锁无尽挑战。 |
| 无尽挑战 | 在连续对局中争取更高连胜，每场胜利后恢复生命。 |
| 人机对战 | 与电脑角色进行五局三胜的自由对战。 |
| 好友对战 | 通过同一局域网或可访问的游戏服务与好友对战。 |
| 神殿夺阵 | 在限时对局中争夺金圈，独占累计 4 秒或击倒对手即可获胜。 |
| 练习场 | 熟悉兵器、连招、地图和防守时机，不影响闯关进度。 |

### 战斗系统

- **远程与近战切换**　长矛、弓和飞刀可以瞄准投掷，大刀和近战招式适合贴身压制。
- **连招与变招**　J、K 结合移动方向、跳跃和连续输入，可以打出不同招式。
- **防守与反制**　格挡、弹反、翻滚和极限闪避都能创造反击窗口。
- **护体与脱身**　连续受击会触发减伤和脱身保护，逼迫双方改变攻击节奏。
- **地图互动**　石灯等掩体可以被破坏，部分场景支持跳过、翻越和绕后。
- **战报与回放**　对局结束后可以查看命中、伤害、防守和回放信息。

### 快速开始

#### 环境要求

- Node.js 20 或更高版本
- npm
- 支持 WebGL 的现代浏览器

#### 安装与启动

```bash
git clone https://github.com/guo3658/spear-duel.git
cd spear-duel
npm ci
npm run build
npm start
```

服务默认监听 `http://127.0.0.1:4189/`。需要更换监听地址或端口时，可以设置 `HOST` 和 `PORT`：

```bash
HOST=127.0.0.1 PORT=4189 npm start
```

macOS 用户也可以直接双击仓库里的 `启动长矛对决.command`。

#### 好友对战

让所有玩家连接到同一个可访问的服务，并使用相同版本的项目。局域网测试时可以将 `HOST` 设置为本机局域网地址。每名玩家每局拥有一次 10 秒重连机会。

### 操作

#### 桌面端

| 操作 | 按键 |
| --- | --- |
| 移动 | `A` / `D` |
| 跳跃 | `Space` |
| 翻滚 | `Shift` |
| 瞄准与投掷 | 按住鼠标左键蓄力，松开发招 |
| 突刺、推击或短刺 | 鼠标右键或 `E` |
| 格挡 | 持刀时按住鼠标右键 |
| 切换武器 | `Q` |
| 专属招式 | `F` |
| 方向招式 | `J` / `K`，结合移动、跳跃或后退 |

连续点按可以触发变招。格挡成功后可以提前按 `F` 反击。

#### 移动端

左侧区域用于移动和跳跃，右侧区域用于瞄准和攻击。屏幕按钮支持翻滚、近战、切换武器和专属招式。具体招式可以在游戏内「招式表」和「玩法说明」中查看。

### 开发命令

```bash
npm run build          # 构建客户端、服务端和编辑器资源
npm start              # 启动游戏服务
npm run check          # TypeScript 类型检查
npm test               # 运行完整回归测试
npm run test:contact   # 运行动作、接触和碰撞专项测试
npm run test:library   # 运行素材库测试
npm run test:network   # 运行联机测试
npm run editor         # 启动创作工坊编辑器
```

完整测试会运行角色、动作、兵器、地图、战斗、回放和联机相关的检查，执行时间可能较长。

### 项目结构

| 路径 | 说明 |
| --- | --- |
| `src/` | 游戏逻辑、战斗系统、角色、地图和服务端源码 |
| `public/` | 游戏页面、样式、音频、角色模型和场景资源 |
| `scripts/` | 构建脚本、素材处理脚本和测试入口 |
| `editor/` | 编辑器前端资源 |
| `studio/` | 创作工坊界面与工具资源 |
| `test/` | 独立测试与联机测试 |
| `LICENSES/` | 第三方组件和素材的许可证文件 |
| `THIRD_PARTY_NOTICES.md` | 第三方代码、模型和素材的来源说明 |

### 参与贡献

欢迎通过 Issue 报告问题或提出改进建议。提交问题时请附上操作系统、浏览器、Node.js 版本、复现步骤和预期结果。

提交 Pull Request 时，请说明改动目的、测试命令和可能影响的游戏模式。涉及第三方代码、模型、音频或图片时，请同时补充来源和许可证信息。

### 许可证

项目原创代码采用 [MIT License](LICENSE)。第三方代码、模型、音频和素材保留各自的许可证与署名要求，使用或再分发前请阅读 [第三方通知](THIRD_PARTY_NOTICES.md) 和 [`LICENSES/`](LICENSES/) 中的文件。

---

## 繁體中文

《長矛對決》是一款以瀏覽器執行的 3D 長矛對戰遊戲。玩家需要在瞄準、投擲、近戰、格擋與反擊之間快速決策，並利用不同地形尋找勝機。

> 目前版本 3.0.0　·　需要 Node.js 20 或更新版本　·　支援桌面瀏覽器與行動裝置操作

### 專案亮點

- 可切換四種兵器，每種兵器都有不同的攻擊距離、招式與防守方式
- 十名角色、五張地圖，包含掩體、翻越、破壞與地形互動
- 章節闖關、無盡挑戰、人機對戰、好友對戰、神殿奪陣與練習場
- 蓄力投擲、近戰連招、格擋、彈反、翻滾、挑空與專屬招式
- 桌面鍵鼠與行動裝置觸控操作使用同一套戰鬥規則
- 內建創作工坊與編輯器，方便檢查角色、動作、兵器與場景素材

### 遊戲模式

| 模式 | 玩法 |
| --- | --- |
| 章節闖關 | 五章挑戰。普通關一局定勝負，首領戰三局兩勝，通關後解鎖無盡挑戰。 |
| 無盡挑戰 | 在連續對局中爭取更高連勝，每場勝利後恢復生命。 |
| 人機對戰 | 與電腦角色進行五局三勝的自由對戰。 |
| 好友對戰 | 透過同一區域網路或可存取的遊戲服務與好友對戰。 |
| 神殿奪陣 | 在限時對局中爭奪金圈，獨佔累計 4 秒或擊倒對手即可獲勝。 |
| 練習場 | 熟悉兵器、連招、地圖與防守時機，不影響闖關進度。 |

### 戰鬥系統

- **遠程與近戰切換**　長矛、弓與飛刀可以瞄準投擲，大刀與近戰招式適合貼身壓制。
- **連招與變招**　J、K 結合移動方向、跳躍與連續輸入，可以打出不同招式。
- **防守與反制**　格擋、彈反、翻滾與極限閃避都能創造反擊窗口。
- **護體與脫身**　連續受擊會觸發減傷與脫身保護，迫使雙方改變攻擊節奏。
- **地圖互動**　石燈等掩體可以被破壞，部分場景支援跳過、翻越與繞後。
- **戰報與回放**　對局結束後可以查看命中、傷害、防守與回放資訊。

### 快速開始

#### 環境需求

- Node.js 20 或更新版本
- npm
- 支援 WebGL 的現代瀏覽器

#### 安裝與啟動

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

#### 好友對戰

請讓所有玩家連線到同一個可存取的服務，並使用相同版本的專案。進行區域網路測試時，可以將 `HOST` 設定為本機區域網路位址。每位玩家每局擁有一次 10 秒重新連線機會。

### 操作

#### 桌面版

| 操作 | 按鍵 |
| --- | --- |
| 移動 | `A` / `D` |
| 跳躍 | `Space` |
| 翻滾 | `Shift` |
| 瞄準與投擲 | 按住滑鼠左鍵蓄力，放開後出招 |
| 突刺、推擊或短刺 | 滑鼠右鍵或 `E` |
| 格擋 | 持刀時按住滑鼠右鍵 |
| 切換兵器 | `Q` |
| 專屬招式 | `F` |
| 方向招式 | `J` / `K`，結合移動、跳躍或後退 |

連續點按可以觸發變招。成功格擋後可以提前按 `F` 反擊。

#### 行動版

左側區域用於移動與跳躍，右側區域用於瞄準與攻擊。畫面按鈕支援翻滾、近戰、切換兵器與專屬招式。具體招式可以在遊戲內「招式表」與「玩法說明」中查看。

### 開發命令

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

### 專案結構

| 路徑 | 說明 |
| --- | --- |
| `src/` | 遊戲邏輯、戰鬥系統、角色、地圖與服務端原始碼 |
| `public/` | 遊戲頁面、樣式、音訊、角色模型與場景資源 |
| `scripts/` | 建置腳本、素材處理腳本與測試入口 |
| `editor/` | 編輯器前端資源 |
| `studio/` | 創作工坊介面與工具資源 |
| `test/` | 獨立測試與連線測試 |
| `LICENSES/` | 第三方元件與素材的授權檔案 |
| `THIRD_PARTY_NOTICES.md` | 第三方程式碼、模型與素材的來源說明 |

### 參與貢獻

歡迎透過 Issue 回報問題或提出改進建議。提交問題時請附上作業系統、瀏覽器、Node.js 版本、重現步驟與預期結果。

提交 Pull Request 時，請說明修改目的、測試命令以及可能影響的遊戲模式。涉及第三方程式碼、模型、音訊或圖片時，也請補充來源與授權資訊。

### 授權條款

專案原創程式碼採用 [MIT License](LICENSE)。第三方程式碼、模型、音訊與素材保留各自的授權與署名要求，使用或再次散布前請閱讀 [第三方通知](THIRD_PARTY_NOTICES.md) 與 [`LICENSES/`](LICENSES/) 中的檔案。

---

## English

Spear Duel is a browser-based 3D combat game built around ranged throws, melee attacks, guards, counters, movement, and terrain. Switch between four weapons, learn each character's timing, and create openings through positioning and defense.

> Current version 3.0.0 · Requires Node.js 20 or newer · Supports desktop browsers and mobile controls

### Highlights

- Four switchable weapons with different ranges, moves, and defensive options
- Ten characters and five arenas with cover, vaulting, destruction, and terrain interactions
- Story chapters, endless challenge, AI matches, friend matches, Temple Capture, and Practice
- Charged throws, melee chains, guards, parries, rolls, launches, and character techniques
- Shared combat rules for keyboard and mouse controls and touch controls
- Built-in workshop and editor tools for inspecting characters, motions, weapons, and scenes

### Game Modes

| Mode | Description |
| --- | --- |
| Story Chapters | Five chapters. Standard stages are single-round fights, while boss stages use best-of-three matches. Completing the chapters unlocks Endless Challenge. |
| Endless Challenge | Keep winning consecutive matches and recover health after each victory. |
| AI Match | A free five-round match against a computer opponent. |
| Friend Match | Play with friends through the same LAN or a reachable game service. |
| Temple Capture | Hold the golden ring for a total of 4 seconds or defeat the opponent in a timed match. |
| Practice | Learn weapons, combos, maps, and defensive timing without affecting campaign progress. |

### Combat System

- **Ranged and melee switching**　Aim and throw with the spear, bow, and knife, then use close-range attacks to maintain pressure.
- **Chains and variations**　Combine `J` and `K` with movement, jumps, and repeated inputs to access different moves.
- **Defense and counters**　Guards, parries, rolls, and perfect evades create opportunities to turn a fight around.
- **Protection and escape windows**　Repeated hits trigger damage reduction and escape protection, rewarding changes in tempo.
- **Interactive arenas**　Break cover such as stone lanterns, vault obstacles, and use the arena to get around a defender.
- **Reports and replays**　Review hits, damage, defense, and replay data after a match.

### Quick Start

#### Requirements

- Node.js 20 or newer
- npm
- A modern browser with WebGL support

#### Install and run

```bash
git clone https://github.com/guo3658/spear-duel.git
cd spear-duel
npm ci
npm run build
npm start
```

The server listens on `http://127.0.0.1:4189/` by default. Set `HOST` and `PORT` to use another address or port:

```bash
HOST=127.0.0.1 PORT=4189 npm start
```

On macOS, you can also double-click `启动长矛对决.command`.

#### Friend matches

Connect all players to the same reachable service and use the same project version. For LAN testing, set `HOST` to the computer's LAN address. Each player has one 10-second reconnect opportunity per match.

### Controls

#### Desktop

| Action | Input |
| --- | --- |
| Move | `A` / `D` |
| Jump | `Space` |
| Roll | `Shift` |
| Aim and throw | Hold the left mouse button to charge, then release to attack |
| Thrust, shove, or short strike | Right mouse button or `E` |
| Guard | Hold the right mouse button while using the saber |
| Switch weapon | `Q` |
| Special technique | `F` |
| Directional move | `J` / `K` combined with movement, jumping, or retreating |

Repeated taps can trigger move variations. After a successful guard, press `F` early to counter.

#### Mobile

Use the left area for movement and jumping and the right area for aiming and attacks. On-screen buttons support rolls, melee attacks, weapon switching, and special techniques. The in-game move list and rules guide show the complete move set.

### Development Commands

```bash
npm run build          # Build client, server, and editor assets
npm start              # Start the game server
npm run check          # Run the TypeScript check
npm test               # Run the full regression suite
npm run test:contact   # Run motion, contact, and collision tests
npm run test:library   # Run asset library tests
npm run test:network   # Run networking tests
npm run editor         # Start the workshop editor
```

The full suite checks characters, motions, weapons, arenas, combat, replays, and networking. It can take several minutes to complete.

### Project Structure

| Path | Description |
| --- | --- |
| `src/` | Game logic, combat systems, characters, arenas, and server source |
| `public/` | Game pages, styles, audio, character models, and scene assets |
| `scripts/` | Build scripts, asset tools, and test entry points |
| `editor/` | Editor frontend assets |
| `studio/` | Workshop UI and tool assets |
| `test/` | Standalone and networking tests |
| `LICENSES/` | Licenses for third-party components and assets |
| `THIRD_PARTY_NOTICES.md` | Source notices for third-party code, models, and assets |

### Contributing

Issues and improvement proposals are welcome. Include your operating system, browser, Node.js version, reproduction steps, and expected result when reporting a problem.

For a Pull Request, describe the purpose of the change, the commands you ran, and the game modes it may affect. Include source and license information for third-party code, models, audio, or images.

### License

Original project code is released under the [MIT License](LICENSE). Third-party code, models, audio, and assets retain their own licenses and attribution requirements. Read [Third-Party Notices](THIRD_PARTY_NOTICES.md) and the files in [`LICENSES/`](LICENSES/) before using or redistributing them.


---

## 日本語

Spear Duel は、ブラウザで遊べる 3D の槍対戦ゲームです。照準、投擲、近接攻撃、ガード、カウンター、移動、地形を組み合わせて勝機を作ります。

> 現在のバージョン 3.0.0　·　Node.js 20 以降が必要　·　デスクトップブラウザとモバイル操作に対応

### 特徴

- 攻撃距離、技、守り方が異なる 4 種類の武器を切り替え可能
- 10 人のキャラクターと 5 つのマップ。遮蔽物、乗り越え、破壊、地形ギミックに対応
- ストーリーチャプター、エンドレス、AI 対戦、フレンド対戦、神殿争奪、練習場
- 溜め投げ、近接コンボ、ガード、パリィ、ローリング、打ち上げ、固有技
- キーボードとマウス、タッチ操作で同じ戦闘ルールを利用可能
- キャラクター、モーション、武器、シーン素材を確認できるワークショップとエディター

### ゲームモード

| モード | 内容 |
| --- | --- |
| ストーリーチャプター | 5 章の挑戦。通常ステージは 1 ラウンド、ボスステージは 3 戦 2 勝。全章クリアでエンドレスが解放されます。 |
| エンドレス | 連勝を伸ばし、勝利するたびに体力を回復します。 |
| AI 対戦 | コンピューター相手の 5 戦 3 勝形式の対戦です。 |
| フレンド対戦 | 同じ LAN、または接続可能なゲームサービスで友達と対戦します。 |
| 神殿争奪 | 制限時間内に金のリングを合計 4 秒確保するか、相手を倒すと勝利です。 |
| 練習場 | 武器、コンボ、マップ、防御のタイミングを練習できます。進行状況には影響しません。 |

### 戦闘システム

- **遠距離と近距離の切り替え**　槍、弓、飛刀で狙って投げ、近距離攻撃でプレッシャーを維持します。
- **コンボと派生技**　移動、ジャンプ、連続入力と `J`、`K` を組み合わせて技を変化させます。
- **防御と反撃**　ガード、パリィ、ローリング、ジャスト回避で反撃の隙を作ります。
- **防護と離脱**　連続被弾でダメージ軽減と離脱保護が発生し、攻撃のテンポを変える必要があります。
- **マップの相互作用**　石灯籠などの遮蔽物を壊し、障害物を越えて相手の背後を狙えます。
- **戦闘レポートとリプレイ**　試合後に命中、ダメージ、防御、リプレイを確認できます。

### クイックスタート

#### 必要な環境

- Node.js 20 以降
- npm
- WebGL に対応した最新ブラウザ

#### インストールと起動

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

### 操作

| 操作 | 入力 |
| --- | --- |
| 移動 | `A` / `D` |
| ジャンプ | `Space` |
| ローリング | `Shift` |
| 照準と投擲 | マウス左ボタンを押して溜め、離して攻撃 |
| 突き、押し、短攻撃 | マウス右ボタンまたは `E` |
| ガード | 刀を持ってマウス右ボタンを押し続ける |
| 武器切り替え | `Q` |
| 固有技 | `F` |
| 方向技 | 移動、ジャンプ、後退と `J` / `K` を組み合わせる |

連続入力で派生技が発生します。ガード成功後は早めに `F` を押して反撃できます。モバイルでは画面左で移動、右で照準と攻撃を行います。

### 開発コマンド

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

### ライセンス

オリジナルのプロジェクトコードは [MIT License](LICENSE) で公開しています。第三者のコード、モデル、音声、素材にはそれぞれのライセンスとクレジット要件があります。利用や再配布の前に [第三者通知](THIRD_PARTY_NOTICES.md) と [`LICENSES/`](LICENSES/) を確認してください。

---

## 한국어

Spear Duel은 브라우저에서 실행되는 3D 창 대결 게임입니다. 조준, 투척, 근접 공격, 방어, 반격, 이동과 지형을 활용해 승리할 기회를 만듭니다.

> 현재 버전 3.0.0　·　Node.js 20 이상 필요　·　데스크톱 브라우저와 모바일 조작 지원

### 주요 특징

- 공격 거리, 기술, 방어 방식이 서로 다른 4종 무기를 전환
- 10명의 캐릭터와 5개의 맵. 엄폐물, 넘기, 파괴, 지형 상호작용 지원
- 스토리 챕터, 무한 도전, AI 대전, 친구 대전, 신전 쟁탈, 연습장
- 차지 투척, 근접 콤보, 가드, 패리, 구르기, 띄우기, 고유 기술
- 키보드와 마우스, 터치 조작에서 같은 전투 규칙 사용
- 캐릭터, 모션, 무기, 장면 소재를 확인할 수 있는 워크숍과 에디터

### 게임 모드

| 모드 | 설명 |
| --- | --- |
| 스토리 챕터 | 5개 챕터로 구성됩니다. 일반 스테이지는 1라운드, 보스 스테이지는 3전 2선승이며 모든 챕터를 완료하면 무한 도전이 열립니다. |
| 무한 도전 | 연승을 이어가며 승리할 때마다 체력을 회복합니다. |
| AI 대전 | 컴퓨터 상대와 5전 3선승 자유 대전을 진행합니다. |
| 친구 대전 | 같은 LAN 또는 접근 가능한 게임 서비스에서 친구와 대전합니다. |
| 신전 쟁탈 | 제한 시간 안에 금색 링을 총 4초 점유하거나 상대를 쓰러뜨리면 승리합니다. |
| 연습장 | 무기, 콤보, 맵과 방어 타이밍을 연습합니다. 진행 상황에는 영향을 주지 않습니다. |

### 전투 시스템

- **원거리와 근접 전환**　창, 활, 비도로 조준 투척을 하고 근접 공격으로 압박을 이어갑니다.
- **콤보와 파생 기술**　이동, 점프, 연속 입력과 `J`, `K`를 조합해 기술을 바꿉니다.
- **방어와 반격**　가드, 패리, 구르기, 퍼펙트 회피로 반격 기회를 만듭니다.
- **보호와 이탈**　연속 피격 시 피해 감소와 이탈 보호가 발생해 공격 템포를 바꿔야 합니다.
- **맵 상호작용**　석등 같은 엄폐물을 파괴하고 장애물을 넘어 상대의 뒤를 노릴 수 있습니다.
- **전투 리포트와 리플레이**　경기 후 명중, 피해, 방어와 리플레이를 확인할 수 있습니다.

### 빠른 시작

#### 요구 사항

- Node.js 20 이상
- npm
- WebGL을 지원하는 최신 브라우저

#### 설치 및 실행

```bash
git clone https://github.com/guo3658/spear-duel.git
cd spear-duel
npm ci
npm run build
npm start
```

서버는 기본적으로 `http://127.0.0.1:4189/`에서 실행됩니다. 다른 주소나 포트를 사용하려면 `HOST`와 `PORT`를 설정하세요.

```bash
HOST=127.0.0.1 PORT=4189 npm start
```

macOS에서는 `启动长矛对决.command`를 더블클릭해 실행할 수도 있습니다.

친구 대전에서는 모든 플레이어가 같은 접근 가능한 서비스에 연결하고 같은 버전을 사용해야 합니다. 플레이어마다 경기당 한 번, 10초 동안 재접속할 수 있습니다.

### 조작

| 동작 | 입력 |
| --- | --- |
| 이동 | `A` / `D` |
| 점프 | `Space` |
| 구르기 | `Shift` |
| 조준과 투척 | 마우스 왼쪽 버튼을 누른 채 충전하고 놓아서 공격 |
| 찌르기, 밀치기, 짧은 공격 | 마우스 오른쪽 버튼 또는 `E` |
| 가드 | 검을 들고 마우스 오른쪽 버튼을 누른 채 유지 |
| 무기 전환 | `Q` |
| 고유 기술 | `F` |
| 방향 기술 | 이동, 점프, 후퇴와 `J` / `K` 조합 |

연속 입력으로 파생 기술을 사용할 수 있습니다. 가드에 성공한 뒤 `F`를 일찍 누르면 반격합니다. 모바일에서는 왼쪽 영역으로 이동하고 오른쪽 영역으로 조준과 공격을 수행합니다.

### 개발 명령

```bash
npm run build          # 클라이언트, 서버, 에디터 빌드
npm start              # 게임 서버 실행
npm run check          # TypeScript 타입 검사
npm test               # 전체 회귀 테스트 실행
npm run test:contact   # 모션, 접촉, 충돌 테스트 실행
npm run test:library   # 소재 라이브러리 테스트 실행
npm run test:network   # 네트워크 테스트 실행
npm run editor         # 워크숍 에디터 실행
```

### 라이선스

프로젝트의 원본 코드는 [MIT License](LICENSE)로 공개됩니다. 타사 코드, 모델, 음성, 소재에는 각자의 라이선스와 출처 표기 조건이 적용됩니다. 사용하거나 재배포하기 전에 [타사 고지](THIRD_PARTY_NOTICES.md)와 [`LICENSES/`](LICENSES/)의 파일을 확인하세요.


---

## Français

Spear Duel est un jeu de combat en 3D jouable dans le navigateur. Combinez visée, lancer, attaques au corps à corps, garde, contres, déplacements et interactions avec le terrain pour créer des ouvertures.

> Version actuelle 3.0.0 · Node.js 20 ou version ultérieure requis · Compatible avec les navigateurs de bureau et les commandes tactiles

### Points forts

- Quatre armes interchangeables avec des portées, techniques et options défensives différentes
- Dix personnages et cinq arènes avec obstacles, franchissement, destruction et interactions de terrain
- Chapitres, défi sans fin, combats contre l'IA, combats entre amis, conquête du temple et entraînement
- Lancers chargés, enchaînements au corps à corps, gardes, parades, roulades, projections et techniques spéciales
- Les mêmes règles de combat avec clavier et souris ou avec les commandes tactiles
- Atelier et éditeur intégrés pour inspecter les personnages, animations, armes et scènes

### Modes de jeu

| Mode | Description |
| --- | --- |
| Chapitres | Cinq chapitres. Les stages classiques se jouent en une manche et les boss en trois manches gagnantes. Le défi sans fin est débloqué après les chapitres. |
| Défi sans fin | Enchaînez les victoires et récupérez de la vie après chaque victoire. |
| Combat contre l'IA | Combat libre au meilleur des cinq manches contre un adversaire contrôlé par l'ordinateur. |
| Combat entre amis | Jouez avec vos amis sur le même réseau local ou via un service de jeu accessible. |
| Conquête du temple | Contrôlez l'anneau doré pendant 4 secondes au total ou battez votre adversaire dans le temps imparti. |
| Entraînement | Apprenez les armes, les combos, les arènes et les timings défensifs sans modifier la progression. |

### Système de combat

- **Distance et corps à corps**　Visez et lancez avec la lance, l'arc ou les couteaux, puis maintenez la pression au corps à corps.
- **Enchaînements et variantes**　Combinez les déplacements, les sauts, les entrées répétées et `J`, `K` pour accéder à différentes techniques.
- **Défense et contre-attaque**　La garde, la parade, la roulade et l'esquive parfaite créent des occasions de riposter.
- **Protection et échappée**　Les coups répétés déclenchent une réduction des dégâts et une protection d'échappée, ce qui impose de changer de rythme.
- **Arènes interactives**　Détruisez les abris comme les lanternes de pierre, franchissez les obstacles et contournez votre adversaire.
- **Rapports et replays**　Consultez les touches, les dégâts, la défense et le replay après chaque match.

### Démarrage rapide

#### Prérequis

- Node.js 20 ou version ultérieure
- npm
- Un navigateur moderne compatible WebGL

#### Installation et lancement

```bash
git clone https://github.com/guo3658/spear-duel.git
cd spear-duel
npm ci
npm run build
npm start
```

Le serveur écoute par défaut sur `http://127.0.0.1:4189/`. Définissez `HOST` et `PORT` pour utiliser une autre adresse ou un autre port.

```bash
HOST=127.0.0.1 PORT=4189 npm start
```

Sur macOS, vous pouvez aussi double-cliquer sur `启动长矛对决.command`.

Pour les combats entre amis, connectez tous les joueurs au même service accessible et utilisez la même version du projet. Chaque joueur dispose d'une reconnexion de 10 secondes une fois par match.

### Commandes

| Action | Touche |
| --- | --- |
| Déplacement | `A` / `D` |
| Saut | `Space` |
| Roulade | `Shift` |
| Viser et lancer | Maintenir le bouton gauche de la souris pour charger, puis relâcher |
| Estoc, poussée ou attaque courte | Bouton droit de la souris ou `E` |
| Garde | Maintenir le bouton droit avec le sabre |
| Changer d'arme | `Q` |
| Technique spéciale | `F` |
| Technique directionnelle | Combiner `J` / `K` avec le déplacement, le saut ou le recul |

Les entrées répétées déclenchent des variantes. Après une garde réussie, appuyez tôt sur `F` pour contre-attaquer. Sur mobile, utilisez la zone gauche pour le déplacement et la zone droite pour viser et attaquer.

### Commandes de développement

```bash
npm run build          # Construire le client, le serveur et l'éditeur
npm start              # Démarrer le serveur du jeu
npm run check          # Vérifier les types TypeScript
npm test               # Lancer la suite complète de régression
npm run test:contact   # Tester les animations, contacts et collisions
npm run test:library   # Tester la bibliothèque de ressources
npm run test:network   # Tester le réseau
npm run editor         # Démarrer l'éditeur de l'atelier
```

### Licence

Le code original du projet est distribué sous [MIT License](LICENSE). Les codes, modèles, sons et ressources tiers conservent leurs licences et leurs obligations d'attribution. Consultez [les notices tierces](THIRD_PARTY_NOTICES.md) et les fichiers de [`LICENSES/`](LICENSES/) avant toute utilisation ou redistribution.

---

## Español

Spear Duel es un juego de combate 3D que funciona en el navegador. Combina apuntado, lanzamientos, ataques cuerpo a cuerpo, defensa, contraataques, movimiento e interacción con el terreno para crear oportunidades.

> Versión actual 3.0.0 · Requiere Node.js 20 o posterior · Compatible con navegadores de escritorio y controles táctiles

### Características

- Cuatro armas intercambiables con diferentes alcances, técnicas y opciones defensivas
- Diez personajes y cinco arenas con coberturas, saltos, destrucción e interacciones del terreno
- Capítulos, desafío sin fin, combates contra la IA, combates con amigos, conquista del templo y entrenamiento
- Lanzamientos cargados, combos cuerpo a cuerpo, guardias, paradas, rodadas, lanzamientos al aire y técnicas especiales
- Las mismas reglas de combate con teclado y ratón o con controles táctiles
- Taller y editor integrados para revisar personajes, animaciones, armas y escenas

### Modos de juego

| Modo | Descripción |
| --- | --- |
| Capítulos | Cinco capítulos. Las fases normales se juegan a una ronda y las fases de jefe al mejor de tres. Completar los capítulos desbloquea el desafío sin fin. |
| Desafío sin fin | Mantén la racha de victorias y recupera vida después de cada victoria. |
| Combate contra la IA | Combate libre al mejor de cinco rondas contra un oponente controlado por el ordenador. |
| Combate con amigos | Juega con tus amigos en la misma LAN o mediante un servicio de juego accesible. |
| Conquista del templo | Controla el anillo dorado durante 4 segundos en total o derrota al rival dentro del tiempo límite. |
| Entrenamiento | Practica armas, combos, arenas y tiempos defensivos sin afectar el progreso. |

### Sistema de combate

- **Distancia y cuerpo a cuerpo**　Apunta y lanza con la lanza, el arco o los cuchillos, y mantén la presión con ataques cercanos.
- **Combos y variantes**　Combina movimiento, saltos, entradas repetidas y `J`, `K` para acceder a distintas técnicas.
- **Defensa y contraataques**　La guardia, la parada, la rodada y la esquiva perfecta crean oportunidades para responder.
- **Protección y escape**　Los golpes consecutivos activan reducción de daño y protección de escape, por lo que debes cambiar el ritmo.
- **Arenas interactivas**　Destruye coberturas como los faroles de piedra, supera obstáculos y busca la espalda del rival.
- **Informes y repeticiones**　Revisa golpes, daño, defensa y repeticiones después de cada combate.

### Inicio rápido

#### Requisitos

- Node.js 20 o posterior
- npm
- Un navegador moderno con soporte para WebGL

#### Instalación y ejecución

```bash
git clone https://github.com/guo3658/spear-duel.git
cd spear-duel
npm ci
npm run build
npm start
```

El servidor escucha por defecto en `http://127.0.0.1:4189/`. Define `HOST` y `PORT` para usar otra dirección o puerto.

```bash
HOST=127.0.0.1 PORT=4189 npm start
```

En macOS también puedes hacer doble clic en `启动长矛对决.command`.

Para jugar con amigos, conecta a todos los jugadores al mismo servicio accesible y usa la misma versión del proyecto. Cada jugador tiene una oportunidad de reconexión de 10 segundos por partida.

### Controles

| Acción | Entrada |
| --- | --- |
| Moverse | `A` / `D` |
| Saltar | `Space` |
| Rodar | `Shift` |
| Apuntar y lanzar | Mantén el botón izquierdo del ratón para cargar y suéltalo para atacar |
| Estocada, empuje o ataque corto | Botón derecho del ratón o `E` |
| Guardar | Mantén el botón derecho mientras usas el sable |
| Cambiar de arma | `Q` |
| Técnica especial | `F` |
| Técnica direccional | Combina `J` / `K` con movimiento, salto o retroceso |

Las pulsaciones repetidas activan variantes. Después de una defensa exitosa, pulsa `F` antes para contraatacar. En móvil, usa la zona izquierda para moverte y la zona derecha para apuntar y atacar.

### Comandos de desarrollo

```bash
npm run build          # Construir cliente, servidor y editor
npm start              # Iniciar el servidor del juego
npm run check          # Comprobar los tipos de TypeScript
npm test               # Ejecutar la suite completa de regresión
npm run test:contact   # Probar movimiento, contactos y colisiones
npm run test:library   # Probar la biblioteca de recursos
npm run test:network   # Probar la red
npm run editor         # Iniciar el editor del taller
```

### Licencia

El código original del proyecto se distribuye bajo la [MIT License](LICENSE). El código, los modelos, el audio y los recursos de terceros conservan sus propias licencias y requisitos de atribución. Consulta [las notas de terceros](THIRD_PARTY_NOTICES.md) y los archivos de [`LICENSES/`](LICENSES/) antes de usar o redistribuirlos.
