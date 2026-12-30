# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/guo3658/spear-duel?display_name=tag&sort=semver)](https://github.com/guo3658/spear-duel/releases/latest)
[![GitHub stars](https://img.shields.io/github/stars/guo3658/spear-duel?style=flat)](https://github.com/guo3658/spear-duel/stargazers)

[简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Español](README.es.md)

[Project home](https://github.com/guo3658/spear-duel) · [Latest release](https://github.com/guo3658/spear-duel/releases/latest) · [Issues](https://github.com/guo3658/spear-duel/issues) · [Contributing](CONTRIBUTING.md)

![长矛对决游戏画面](public/art/cover.jpg)

---

Spear Duel is a browser-based 3D combat game built around ranged throws, melee attacks, guards, counters, movement, and terrain. Switch between four weapons, learn each character's timing, and create openings through positioning and defense.

> Current version 3.0.0 · Requires Node.js 20 or newer · Supports desktop browsers and mobile controls

## Documentation navigation

[Quick Start](#quick-start) · [Game Modes](#game-modes) · [Controls](#controls) · [Development Commands](#development-commands) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Releases](https://github.com/guo3658/spear-duel/releases)

## Highlights

- Four switchable weapons with different ranges, moves, and defensive options
- Ten characters and five arenas with cover, vaulting, destruction, and terrain interactions
- Story chapters, endless challenge, AI matches, friend matches, Temple Capture, and Practice
- Charged throws, melee chains, guards, parries, rolls, launches, and character techniques
- Shared combat rules for keyboard and mouse controls and touch controls
- Built-in workshop and editor tools for inspecting characters, motions, weapons, and scenes

## Game Modes

| Mode              | Description                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Story Chapters    | Five chapters. Standard stages are single-round fights, while boss stages use best-of-three matches. Completing the chapters unlocks Endless Challenge. |
| Endless Challenge | Keep winning consecutive matches and recover health after each victory.                                                                                 |
| AI Match          | A free five-round match against a computer opponent.                                                                                                    |
| Friend Match      | Play with friends through the same LAN or a reachable game service.                                                                                     |
| Temple Capture    | Hold the golden ring for a total of 4 seconds or defeat the opponent in a timed match.                                                                  |
| Practice          | Learn weapons, combos, maps, and defensive timing without affecting campaign progress.                                                                  |

## Combat System

- **Ranged and melee switching**　Aim and throw with the spear, bow, and knife, then use close-range attacks to maintain pressure.
- **Chains and variations**　Combine `J` and `K` with movement, jumps, and repeated inputs to access different moves.
- **Defense and counters**　Guards, parries, rolls, and perfect evades create opportunities to turn a fight around.
- **Protection and escape windows**　Repeated hits trigger damage reduction and escape protection, rewarding changes in tempo.
- **Interactive arenas**　Break cover such as stone lanterns, vault obstacles, and use the arena to get around a defender.
- **Reports and replays**　Review hits, damage, defense, and replay data after a match.

## Quick Start

## Requirements

- Node.js 20 or newer
- npm
- A modern browser with WebGL support

## Install and run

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

## Friend matches

Connect all players to the same reachable service and use the same project version. For LAN testing, set `HOST` to the computer's LAN address. Each player has one 10-second reconnect opportunity per match.

## Controls

## Desktop

| Action                         | Input                                                        |
| ------------------------------ | ------------------------------------------------------------ |
| Move                           | `A` / `D`                                                    |
| Jump                           | `Space`                                                      |
| Roll                           | `Shift`                                                      |
| Aim and throw                  | Hold the left mouse button to charge, then release to attack |
| Thrust, shove, or short strike | Right mouse button or `E`                                    |
| Guard                          | Hold the right mouse button while using the saber            |
| Switch weapon                  | `Q`                                                          |
| Special technique              | `F`                                                          |
| Directional move               | `J` / `K` combined with movement, jumping, or retreating     |

Repeated taps can trigger move variations. After a successful guard, press `F` early to counter.

## Mobile

Use the left area for movement and jumping and the right area for aiming and attacks. On-screen buttons support rolls, melee attacks, weapon switching, and special techniques. The in-game move list and rules guide show the complete move set.

## Development Commands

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

## Project Structure

| Path                     | Description                                                       |
| ------------------------ | ----------------------------------------------------------------- |
| `src/`                   | Game logic, combat systems, characters, arenas, and server source |
| `public/`                | Game pages, styles, audio, character models, and scene assets     |
| `scripts/`               | Build scripts, asset tools, and test entry points                 |
| `editor/`                | Editor frontend assets                                            |
| `studio/`                | Workshop UI and tool assets                                       |
| `test/`                  | Standalone and networking tests                                   |
| `LICENSES/`              | Licenses for third-party components and assets                    |
| `THIRD_PARTY_NOTICES.md` | Source notices for third-party code, models, and assets           |

## Contributing

Issues and improvement proposals are welcome. Include your operating system, browser, Node.js version, reproduction steps, and expected result when reporting a problem.

For a Pull Request, describe the purpose of the change, the commands you ran, and the game modes it may affect. Include source and license information for third-party code, models, audio, or images.

## Community

- [Contributing](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Changelog](CHANGELOG.md)

## License

Original project code is released under the [MIT License](LICENSE). Third-party code, models, audio, and assets retain their own licenses and attribution requirements. Read [Third-Party Notices](THIRD_PARTY_NOTICES.md) and the files in [`LICENSES/`](LICENSES/) before using or redistributing them.
