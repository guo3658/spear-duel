# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/guo3658/spear-duel?display_name=tag&sort=semver)](https://github.com/guo3658/spear-duel/releases/latest)
[![GitHub stars](https://img.shields.io/github/stars/guo3658/spear-duel?style=flat)](https://github.com/guo3658/spear-duel/stargazers)

[简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Español](README.es.md)

[Page du projet](https://github.com/guo3658/spear-duel) · [Dernière version](https://github.com/guo3658/spear-duel/releases/latest) · [Issues](https://github.com/guo3658/spear-duel/issues) · [Contribuer](CONTRIBUTING.md)

![长矛对决游戏画面](public/art/cover.jpg)

---

Spear Duel est un jeu de combat en 3D jouable dans le navigateur. Combinez visée, lancer, attaques au corps à corps, garde, contres, déplacements et interactions avec le terrain pour créer des ouvertures.

> Version actuelle 3.0.0 · Node.js 20 ou version ultérieure requis · Compatible avec les navigateurs de bureau et les commandes tactiles

## Navigation de la documentation

[Démarrage rapide](#démarrage-rapide) · [Modes de jeu](#modes-de-jeu) · [Commandes](#commandes) · [Commandes de développement](#commandes-de-développement) · [Ressources communautaires](#ressources-communautaires) · [Sécurité](SECURITY.md) · [Changelog](CHANGELOG.md) · [Releases](https://github.com/guo3658/spear-duel/releases)

## Points forts

- Quatre armes interchangeables avec des portées, techniques et options défensives différentes
- Dix personnages et cinq arènes avec obstacles, franchissement, destruction et interactions de terrain
- Chapitres, défi sans fin, combats contre l'IA, combats entre amis, conquête du temple et entraînement
- Lancers chargés, enchaînements au corps à corps, gardes, parades, roulades, projections et techniques spéciales
- Les mêmes règles de combat avec clavier et souris ou avec les commandes tactiles
- Atelier et éditeur intégrés pour inspecter les personnages, animations, armes et scènes

## Modes de jeu

| Mode               | Description                                                                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chapitres          | Cinq chapitres. Les stages classiques se jouent en une manche et les boss en trois manches gagnantes. Le défi sans fin est débloqué après les chapitres. |
| Défi sans fin      | Enchaînez les victoires et récupérez de la vie après chaque victoire.                                                                                    |
| Combat contre l'IA | Combat libre au meilleur des cinq manches contre un adversaire contrôlé par l'ordinateur.                                                                |
| Combat entre amis  | Jouez avec vos amis sur le même réseau local ou via un service de jeu accessible.                                                                        |
| Conquête du temple | Contrôlez l'anneau doré pendant 4 secondes au total ou battez votre adversaire dans le temps imparti.                                                    |
| Entraînement       | Apprenez les armes, les combos, les arènes et les timings défensifs sans modifier la progression.                                                        |

## Système de combat

- **Distance et corps à corps**　Visez et lancez avec la lance, l'arc ou les couteaux, puis maintenez la pression au corps à corps.
- **Enchaînements et variantes**　Combinez les déplacements, les sauts, les entrées répétées et `J`, `K` pour accéder à différentes techniques.
- **Défense et contre-attaque**　La garde, la parade, la roulade et l'esquive parfaite créent des occasions de riposter.
- **Protection et échappée**　Les coups répétés déclenchent une réduction des dégâts et une protection d'échappée, ce qui impose de changer de rythme.
- **Arènes interactives**　Détruisez les abris comme les lanternes de pierre, franchissez les obstacles et contournez votre adversaire.
- **Rapports et replays**　Consultez les touches, les dégâts, la défense et le replay après chaque match.

## Démarrage rapide

## Prérequis

- Node.js 20 ou version ultérieure
- npm
- Un navigateur moderne compatible WebGL

## Installation et lancement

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

## Commandes

| Action                           | Touche                                                              |
| -------------------------------- | ------------------------------------------------------------------- |
| Déplacement                      | `A` / `D`                                                           |
| Saut                             | `Space`                                                             |
| Roulade                          | `Shift`                                                             |
| Viser et lancer                  | Maintenir le bouton gauche de la souris pour charger, puis relâcher |
| Estoc, poussée ou attaque courte | Bouton droit de la souris ou `E`                                    |
| Garde                            | Maintenir le bouton droit avec le sabre                             |
| Changer d'arme                   | `Q`                                                                 |
| Technique spéciale               | `F`                                                                 |
| Technique directionnelle         | Combiner `J` / `K` avec le déplacement, le saut ou le recul         |

Les entrées répétées déclenchent des variantes. Après une garde réussie, appuyez tôt sur `F` pour contre-attaquer. Sur mobile, utilisez la zone gauche pour le déplacement et la zone droite pour viser et attaquer.

## Commandes de développement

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

## Ressources communautaires

- [Guide de contribution](CONTRIBUTING.md)
- [Politique de sécurité](SECURITY.md)
- [Code de conduite](CODE_OF_CONDUCT.md)
- [Journal des modifications](CHANGELOG.md)

## Licence

Le code original du projet est distribué sous [MIT License](LICENSE). Les codes, modèles, sons et ressources tiers conservent leurs licences et leurs obligations d'attribution. Consultez [les notices tierces](THIRD_PARTY_NOTICES.md) et les fichiers de [`LICENSES/`](LICENSES/) avant toute utilisation ou redistribution.
