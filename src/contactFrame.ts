import { type Vector3 } from '@babylonjs/core'
import { type model, V } from './models'
import { type Frame, type Match, dmg } from './game'
import { smooth } from './replay'
import { clash } from './clash'

// Shared by live playback and the independent triangle sweep.
export function fitContact(
  actors: ReturnType<typeof model>[],
  frame: Frame,
  s: Match,
  movie = false,
  finishWeight = 0,
  point?: Vector3
) {
  if (Math.abs(frame.p[0].x - frame.p[1].x) < 2.51) {
    const hull = actors.map((actor, i) => actor.collisionHull(frame.p[i].guard))
    for (const i of [0, 1]) {
      const hit = movie
        ? s.last
        : s.events.find((e) => e.move && e.shot === frame.p[i].action && (e.k in dmg || e.k === 'block'))
      const block = hit?.k === 'block' ? hull[1 - i].find((h, j) => h.kind === 'guard' && j === 5) : undefined
      // Live hits are swept in the side-view plane. Reaching for the
      // opponent's depth in a single tick turns the point back toward
      // the fist on screen. Reserve the full 3D reach for the movie,
      // which has time to blend into the measured surface.
      const gripZ = actors[i].root.position.z + actors[i].sockets.hands[0].position.z
      const marker =
        hit?.move && (hit.i === i || block) && frame.p[i].action
          ? {
              part: hit.k,
              tip: !!(
                movie &&
                hit.weapon === 'saber' &&
                hit.k === 'head' &&
                actors[1 - i].sockets.skin.length
              ),
              point: movie
                ? (block?.center ?? point ?? V(hit.x, hit.y, actors[1 - i].root.position.z))
                : V(block?.center.x ?? hit.x, block?.center.y ?? hit.y, gripZ),
              weight: movie ? finishWeight : 0.15 * (1 - smooth((s.t - hit.t) / 6)),
            }
          : undefined
      actors[i].constrain(frame.p[i], hull[1 - i], marker)
    }
    return clash(
      actors.map((a, i) => a.binding(frame.p[i])),
      hull
    )
  }
}
