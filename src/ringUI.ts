import type { Match, Frame } from './game'
import { withinRing, limit, occupation, siteAt, target, type Ring } from './ring'

export function clock(r: Ring) {
  const seconds = Math.ceil((limit - r.elapsed) / 60)
  return `<span class="ringTime${seconds <= 5 ? ' urgent' : ''}">00:${String(seconds).padStart(2, '0')}</span><small>独占 ${target / 60} 秒</small>`
}

export function meter(ticks: number, active: boolean) {
  // Truncate so that a side at 239 ticks is never labelled the winner.
  return `<div class="ringMeter${active ? ' scoring' : ''}"><span>独占 ${(Math.floor(ticks / 6) / 10).toFixed(1)} 秒</span><i><b style="width:${(ticks / target) * 100}%"></b></i></div>`
}

export function ringHint(s: Match, r: Ring) {
  const { x, next, left } = siteAt(r.elapsed)
  const status = occupation(s.p, x)
  const toward = s.p[0].x < x ? '向右 → ' : '← 向左 '
  const above = withinRing(s.p[0].x, x)
  const hint =
    status === 'both'
      ? '双方争夺 · 逼退对手'
      : status === 0
        ? '<b>我方独占</b> · 守住金圈'
        : status === 1
          ? `对手独占 · ${above ? '落地争夺' : toward + '抢阵'}`
          : above
            ? '落地后占阵'
            : `${toward}进入金圈`
  return next !== undefined && left <= 120
    ? hint + `<strong>${Math.max(1, Math.ceil(left / 60))} 秒后换阵 ${next < x ? '← 左' : '右 →'}</strong>`
    : hint
}

export function result(r: Ring, winner: number) {
  const reason = { capture: '独占达标', timeout: '时间到', knockout: '击倒决胜', double: '同时倒地' }[
    r.reason!
  ]
  const [a, b] = r.held.map((t) => (t / 60).toFixed(2))
  return {
    reason,
    title: winner === -1 ? '平分秋色' : winner === 0 ? '夺阵成功' : '夺阵失利',
    score: `我方 ${a} 秒　对手 ${b} 秒`,
    detail:
      `用时 ${(r.elapsed / 60).toFixed(2)} 秒　` +
      (r.reason === 'knockout'
        ? '击倒优先'
        : winner === -1
          ? '独占时间相同'
          : winner === 0
            ? '我方独占更久'
            : '对手独占更久'),
  }
}

// A roll can carry one fighter directly behind the other. Keep the result
// readable with a recent frame of this same circle, without changing the score.
export function closingFrame(s: Match, tape: Frame[]) {
  if (!s.ring || s.last || Math.abs(s.p[0].x - s.p[1].x) >= 0.8) return s
  const site = siteAt(s.ring.elapsed).x
  for (let i = tape.length - 1; i >= 0; i--) {
    const f = tape[i]
    const elapsed = s.ring.elapsed - (s.t - f.t)
    if (s.t - f.t > 24 || siteAt(elapsed).x !== site) break
    if (Math.abs(f.p[0].x - f.p[1].x) >= 1.05) return { ...s, ...f }
  }
  return s
}
