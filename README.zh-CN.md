# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/guo3658/spear-duel?display_name=tag&sort=semver)](https://github.com/guo3658/spear-duel/releases/latest)
[![GitHub stars](https://img.shields.io/github/stars/guo3658/spear-duel?style=flat)](https://github.com/guo3658/spear-duel/stargazers)

[简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Español](README.es.md)

[项目主页](https://github.com/guo3658/spear-duel) · [最新版本](https://github.com/guo3658/spear-duel/releases/latest) · [问题反馈](https://github.com/guo3658/spear-duel/issues) · [参与贡献](CONTRIBUTING.md)

![长矛对决游戏画面](public/art/cover.jpg)

---

一款基于浏览器的 3D 长矛对战游戏。玩家需要在瞄准、投掷、近战、格挡和反击之间快速决策，在不同地形中寻找胜机。

> 当前版本 3.0.0　·　需要 Node.js 20 或更高版本　·　支持桌面浏览器与移动端操作

## 文档导航

[快速开始](#快速开始) · [游戏模式](#游戏模式) · [操作](#操作) · [开发命令](#开发命令) · [参与贡献](#参与贡献) · [安全策略](SECURITY.md) · [变更记录](CHANGELOG.md) · [Releases](https://github.com/guo3658/spear-duel/releases)

## 项目亮点

- 四种兵器可切换，分别拥有不同的攻击距离、招式和防守方式
- 十名角色、五张地图，包含掩体、翻越、破坏和地形互动
- 章节闯关、无尽挑战、人机对战、好友对战、神殿夺阵和练习场
- 蓄力投掷、近战连招、格挡、弹反、翻滚、挑空和专属招式
- 桌面键鼠与移动端触控操作共用同一套战斗规则
- 内置创作工坊和编辑器，便于检查角色、动作、兵器和场景素材

## 游戏模式

| 模式     | 玩法                                                             |
| -------- | ---------------------------------------------------------------- |
| 章节闯关 | 五章挑战。普通关一局定胜负，首领战三局两胜，通关后解锁无尽挑战。 |
| 无尽挑战 | 在连续对局中争取更高连胜，每场胜利后恢复生命。                   |
| 人机对战 | 与电脑角色进行五局三胜的自由对战。                               |
| 好友对战 | 通过同一局域网或可访问的游戏服务与好友对战。                     |
| 神殿夺阵 | 在限时对局中争夺金圈，独占累计 4 秒或击倒对手即可获胜。          |
| 练习场   | 熟悉兵器、连招、地图和防守时机，不影响闯关进度。                 |

## 战斗系统

- **远程与近战切换**　长矛、弓和飞刀可以瞄准投掷，大刀和近战招式适合贴身压制。
- **连招与变招**　J、K 结合移动方向、跳跃和连续输入，可以打出不同招式。
- **防守与反制**　格挡、弹反、翻滚和极限闪避都能创造反击窗口。
- **护体与脱身**　连续受击会触发减伤和脱身保护，逼迫双方改变攻击节奏。
- **地图互动**　石灯等掩体可以被破坏，部分场景支持跳过、翻越和绕后。
- **战报与回放**　对局结束后可以查看命中、伤害、防守和回放信息。

## 快速开始

## 环境要求

- Node.js 20 或更高版本
- npm
- 支持 WebGL 的现代浏览器

## 安装与启动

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

## 好友对战

让所有玩家连接到同一个可访问的服务，并使用相同版本的项目。局域网测试时可以将 `HOST` 设置为本机局域网地址。每名玩家每局拥有一次 10 秒重连机会。

## 操作

## 桌面端

| 操作             | 按键                            |
| ---------------- | ------------------------------- |
| 移动             | `A` / `D`                       |
| 跳跃             | `Space`                         |
| 翻滚             | `Shift`                         |
| 瞄准与投掷       | 按住鼠标左键蓄力，松开发招      |
| 突刺、推击或短刺 | 鼠标右键或 `E`                  |
| 格挡             | 持刀时按住鼠标右键              |
| 切换武器         | `Q`                             |
| 专属招式         | `F`                             |
| 方向招式         | `J` / `K`，结合移动、跳跃或后退 |

连续点按可以触发变招。格挡成功后可以提前按 `F` 反击。

## 移动端

左侧区域用于移动和跳跃，右侧区域用于瞄准和攻击。屏幕按钮支持翻滚、近战、切换武器和专属招式。具体招式可以在游戏内「招式表」和「玩法说明」中查看。

## 开发命令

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

## 项目结构

| 路径                     | 说明                                       |
| ------------------------ | ------------------------------------------ |
| `src/`                   | 游戏逻辑、战斗系统、角色、地图和服务端源码 |
| `public/`                | 游戏页面、样式、音频、角色模型和场景资源   |
| `scripts/`               | 构建脚本、素材处理脚本和测试入口           |
| `editor/`                | 编辑器前端资源                             |
| `studio/`                | 创作工坊界面与工具资源                     |
| `test/`                  | 独立测试与联机测试                         |
| `LICENSES/`              | 第三方组件和素材的许可证文件               |
| `THIRD_PARTY_NOTICES.md` | 第三方代码、模型和素材的来源说明           |

## 参与贡献

欢迎通过 Issue 报告问题或提出改进建议。提交问题时请附上操作系统、浏览器、Node.js 版本、复现步骤和预期结果。

提交 Pull Request 时，请说明改动目的、测试命令和可能影响的游戏模式。涉及第三方代码、模型、音频或图片时，请同时补充来源和许可证信息。

## 社区文件

- [贡献指南](CONTRIBUTING.md)
- [安全政策](SECURITY.md)
- [行为准则](CODE_OF_CONDUCT.md)
- [变更记录](CHANGELOG.md)

## 许可证

项目原创代码采用 [MIT License](LICENSE)。第三方代码、模型、音频和素材保留各自的许可证与署名要求，使用或再分发前请阅读 [第三方通知](THIRD_PARTY_NOTICES.md) 和 [`LICENSES/`](LICENSES/) 中的文件。
