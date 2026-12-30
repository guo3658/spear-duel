# 长矛对决 · Spear Duel

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/guo3658/spear-duel/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/guo3658/spear-duel?display_name=tag&sort=semver)](https://github.com/guo3658/spear-duel/releases/latest)
[![GitHub stars](https://img.shields.io/github/stars/guo3658/spear-duel?style=flat)](https://github.com/guo3658/spear-duel/stargazers)

[简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Español](README.es.md)

[Página del proyecto](https://github.com/guo3658/spear-duel) · [Última versión](https://github.com/guo3658/spear-duel/releases/latest) · [Issues](https://github.com/guo3658/spear-duel/issues) · [Contribuir](CONTRIBUTING.md)

![长矛对决游戏画面](public/art/cover.jpg)

---

Spear Duel es un juego de combate 3D que funciona en el navegador. Combina apuntado, lanzamientos, ataques cuerpo a cuerpo, defensa, contraataques, movimiento e interacción con el terreno para crear oportunidades.

> Versión actual 3.0.0 · Requiere Node.js 20 o posterior · Compatible con navegadores de escritorio y controles táctiles

## Navegación de la documentación

[Inicio rápido](#inicio-rápido) · [Modos de juego](#modos-de-juego) · [Controles](#controles) · [Comandos de desarrollo](#comandos-de-desarrollo) · [Recursos de la comunidad](#recursos-de-la-comunidad) · [Seguridad](SECURITY.md) · [Registro de cambios](CHANGELOG.md) · [Releases](https://github.com/guo3658/spear-duel/releases)

## Características

- Cuatro armas intercambiables con diferentes alcances, técnicas y opciones defensivas
- Diez personajes y cinco arenas con coberturas, saltos, destrucción e interacciones del terreno
- Capítulos, desafío sin fin, combates contra la IA, combates con amigos, conquista del templo y entrenamiento
- Lanzamientos cargados, combos cuerpo a cuerpo, guardias, paradas, rodadas, lanzamientos al aire y técnicas especiales
- Las mismas reglas de combate con teclado y ratón o con controles táctiles
- Taller y editor integrados para revisar personajes, animaciones, armas y escenas

## Modos de juego

| Modo                 | Descripción                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Capítulos            | Cinco capítulos. Las fases normales se juegan a una ronda y las fases de jefe al mejor de tres. Completar los capítulos desbloquea el desafío sin fin. |
| Desafío sin fin      | Mantén la racha de victorias y recupera vida después de cada victoria.                                                                                 |
| Combate contra la IA | Combate libre al mejor de cinco rondas contra un oponente controlado por el ordenador.                                                                 |
| Combate con amigos   | Juega con tus amigos en la misma LAN o mediante un servicio de juego accesible.                                                                        |
| Conquista del templo | Controla el anillo dorado durante 4 segundos en total o derrota al rival dentro del tiempo límite.                                                     |
| Entrenamiento        | Practica armas, combos, arenas y tiempos defensivos sin afectar el progreso.                                                                           |

## Sistema de combate

- **Distancia y cuerpo a cuerpo**　Apunta y lanza con la lanza, el arco o los cuchillos, y mantén la presión con ataques cercanos.
- **Combos y variantes**　Combina movimiento, saltos, entradas repetidas y `J`, `K` para acceder a distintas técnicas.
- **Defensa y contraataques**　La guardia, la parada, la rodada y la esquiva perfecta crean oportunidades para responder.
- **Protección y escape**　Los golpes consecutivos activan reducción de daño y protección de escape, por lo que debes cambiar el ritmo.
- **Arenas interactivas**　Destruye coberturas como los faroles de piedra, supera obstáculos y busca la espalda del rival.
- **Informes y repeticiones**　Revisa golpes, daño, defensa y repeticiones después de cada combate.

## Inicio rápido

## Requisitos

- Node.js 20 o posterior
- npm
- Un navegador moderno con soporte para WebGL

## Instalación y ejecución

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

## Controles

| Acción                          | Entrada                                                                |
| ------------------------------- | ---------------------------------------------------------------------- |
| Moverse                         | `A` / `D`                                                              |
| Saltar                          | `Space`                                                                |
| Rodar                           | `Shift`                                                                |
| Apuntar y lanzar                | Mantén el botón izquierdo del ratón para cargar y suéltalo para atacar |
| Estocada, empuje o ataque corto | Botón derecho del ratón o `E`                                          |
| Guardar                         | Mantén el botón derecho mientras usas el sable                         |
| Cambiar de arma                 | `Q`                                                                    |
| Técnica especial                | `F`                                                                    |
| Técnica direccional             | Combina `J` / `K` con movimiento, salto o retroceso                    |

Las pulsaciones repetidas activan variantes. Después de una defensa exitosa, pulsa `F` antes para contraatacar. En móvil, usa la zona izquierda para moverte y la zona derecha para apuntar y atacar.

## Comandos de desarrollo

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

## Recursos de la comunidad

- [Guía de contribución](CONTRIBUTING.md)
- [Política de seguridad](SECURITY.md)
- [Código de conducta](CODE_OF_CONDUCT.md)
- [Registro de cambios](CHANGELOG.md)

## Licencia

El código original del proyecto se distribuye bajo la [MIT License](LICENSE). El código, los modelos, el audio y los recursos de terceros conservan sus propias licencias y requisitos de atribución. Consulta [las notas de terceros](THIRD_PARTY_NOTICES.md) y los archivos de [`LICENSES/`](LICENSES/) antes de usar o redistribuirlos.
