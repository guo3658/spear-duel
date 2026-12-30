# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

[简体中文](#简体中文) · [繁體中文](#繁體中文) · [English](#english)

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
