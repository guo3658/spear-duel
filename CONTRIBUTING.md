# Contributing to Spear Duel

Thank you for helping improve Spear Duel. Contributions to the game, server, editor, tests, assets, and documentation are welcome.

## Before you start

- Search existing Issues and Pull Requests before opening a new one.
- For security vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
- Read the [Code of Conduct](CODE_OF_CONDUCT.md) before participating.
- Check the applicable third-party license before submitting models, audio, images, fonts, or code.

## Local development

Requirements include Node.js 20 or newer, npm, and a modern WebGL browser.

```bash
git clone https://github.com/guo3658/spear-duel.git
cd spear-duel
npm ci
npm run build
npm start
```

The default local address is `http://127.0.0.1:4189/`. Use `npm run editor` to start the workshop editor.

## Before opening a Pull Request

Run the checks that match your change:

```bash
npm run check
npm run build
npm test
```

The full regression suite covers characters, motions, weapons, arenas, combat, replays, and networking. It can take several minutes. If you cannot run it, explain which checks you ran and why the full suite was unavailable.

For focused changes, the repository also provides `npm run test:contact`, `npm run test:library`, and `npm run test:network`.

## Pull Request guidelines

- Keep one Pull Request focused on one problem or a closely related group of changes.
- Describe the player or contributor problem, the solution, and the affected game modes.
- Include reproduction steps, screenshots, or a short recording for visible changes.
- Keep generated output, local archives, private materials, and unrelated files out of the change.
- Update the relevant README, changelog, or developer documentation when behavior changes.
- Include the origin and license for every new third-party asset or dependency.

The Pull Request template includes the minimum verification checklist. Maintainers may ask for additional tests on gameplay, networking, or asset changes.

## Commit messages

Use a short, descriptive subject. Keep each commit focused and avoid mixing code, unrelated cleanup, and local delivery artifacts.

## 中文说明

欢迎提交游戏、服务端、编辑器、测试、素材和文档方面的改进。提交前请运行适用的检查命令，说明影响的模式和验证结果。安全漏洞请按照 [SECURITY.md](SECURITY.md) 私下报告，不要直接公开 Issue。
