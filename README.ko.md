# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/guo3658/spear-duel?display_name=tag&sort=semver)](https://github.com/guo3658/spear-duel/releases/latest)
[![GitHub stars](https://img.shields.io/github/stars/guo3658/spear-duel?style=flat)](https://github.com/guo3658/spear-duel/stargazers)

[简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Español](README.es.md)

[프로젝트 홈](https://github.com/guo3658/spear-duel) · [최신 릴리스](https://github.com/guo3658/spear-duel/releases/latest) · [이슈](https://github.com/guo3658/spear-duel/issues) · [기여하기](CONTRIBUTING.md)

![长矛对决游戏画面](public/art/cover.jpg)

---

Spear Duel은 브라우저에서 실행되는 3D 창 대결 게임입니다. 조준, 투척, 근접 공격, 방어, 반격, 이동과 지형을 활용해 승리할 기회를 만듭니다.

> 현재 버전 3.0.0　·　Node.js 20 이상 필요　·　데스크톱 브라우저와 모바일 조작 지원

## 문서 안내

[빠른 시작](#빠른-시작) · [게임 모드](#게임-모드) · [조작](#조작) · [개발 명령](#개발-명령) · [커뮤니티 문서](#커뮤니티-문서) · [보안 정책](SECURITY.md) · [변경 기록](CHANGELOG.md) · [Releases](https://github.com/guo3658/spear-duel/releases)

## 주요 특징

- 공격 거리, 기술, 방어 방식이 서로 다른 4종 무기를 전환
- 10명의 캐릭터와 5개의 맵. 엄폐물, 넘기, 파괴, 지형 상호작용 지원
- 스토리 챕터, 무한 도전, AI 대전, 친구 대전, 신전 쟁탈, 연습장
- 차지 투척, 근접 콤보, 가드, 패리, 구르기, 띄우기, 고유 기술
- 키보드와 마우스, 터치 조작에서 같은 전투 규칙 사용
- 캐릭터, 모션, 무기, 장면 소재를 확인할 수 있는 워크숍과 에디터

## 게임 모드

| 모드        | 설명                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| 스토리 챕터 | 5개 챕터로 구성됩니다. 일반 스테이지는 1라운드, 보스 스테이지는 3전 2선승이며 모든 챕터를 완료하면 무한 도전이 열립니다. |
| 무한 도전   | 연승을 이어가며 승리할 때마다 체력을 회복합니다.                                                                         |
| AI 대전     | 컴퓨터 상대와 5전 3선승 자유 대전을 진행합니다.                                                                          |
| 친구 대전   | 같은 LAN 또는 접근 가능한 게임 서비스에서 친구와 대전합니다.                                                             |
| 신전 쟁탈   | 제한 시간 안에 금색 링을 총 4초 점유하거나 상대를 쓰러뜨리면 승리합니다.                                                 |
| 연습장      | 무기, 콤보, 맵과 방어 타이밍을 연습합니다. 진행 상황에는 영향을 주지 않습니다.                                           |

## 전투 시스템

- **원거리와 근접 전환**　창, 활, 비도로 조준 투척을 하고 근접 공격으로 압박을 이어갑니다.
- **콤보와 파생 기술**　이동, 점프, 연속 입력과 `J`, `K`를 조합해 기술을 바꿉니다.
- **방어와 반격**　가드, 패리, 구르기, 퍼펙트 회피로 반격 기회를 만듭니다.
- **보호와 이탈**　연속 피격 시 피해 감소와 이탈 보호가 발생해 공격 템포를 바꿔야 합니다.
- **맵 상호작용**　석등 같은 엄폐물을 파괴하고 장애물을 넘어 상대의 뒤를 노릴 수 있습니다.
- **전투 리포트와 리플레이**　경기 후 명중, 피해, 방어와 리플레이를 확인할 수 있습니다.

## 빠른 시작

## 요구 사항

- Node.js 20 이상
- npm
- WebGL을 지원하는 최신 브라우저

## 설치 및 실행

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

## 조작

| 동작                      | 입력                                            |
| ------------------------- | ----------------------------------------------- |
| 이동                      | `A` / `D`                                       |
| 점프                      | `Space`                                         |
| 구르기                    | `Shift`                                         |
| 조준과 투척               | 마우스 왼쪽 버튼을 누른 채 충전하고 놓아서 공격 |
| 찌르기, 밀치기, 짧은 공격 | 마우스 오른쪽 버튼 또는 `E`                     |
| 가드                      | 검을 들고 마우스 오른쪽 버튼을 누른 채 유지     |
| 무기 전환                 | `Q`                                             |
| 고유 기술                 | `F`                                             |
| 방향 기술                 | 이동, 점프, 후퇴와 `J` / `K` 조합               |

연속 입력으로 파생 기술을 사용할 수 있습니다. 가드에 성공한 뒤 `F`를 일찍 누르면 반격합니다. 모바일에서는 왼쪽 영역으로 이동하고 오른쪽 영역으로 조준과 공격을 수행합니다.

## 개발 명령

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

## 커뮤니티 문서

- [기여 가이드](CONTRIBUTING.md)
- [보안 정책](SECURITY.md)
- [행동 강령](CODE_OF_CONDUCT.md)
- [변경 기록](CHANGELOG.md)

## 라이선스

프로젝트의 원본 코드는 [MIT License](LICENSE)로 공개됩니다. 타사 코드, 모델, 음성, 소재에는 각자의 라이선스와 출처 표기 조건이 적용됩니다. 사용하거나 재배포하기 전에 [타사 고지](THIRD_PARTY_NOTICES.md)와 [`LICENSES/`](LICENSES/)의 파일을 확인하세요.
