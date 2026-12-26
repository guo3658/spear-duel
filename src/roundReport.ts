import type { Fighter, Match } from './game'
import { protectionFrames, recovery } from './tempo'

export function shield(p: Fighter, ring: boolean) {
  const ticks = p.pressureTime - 1
  if (!p.hp || !p.pressure || ticks <= 0) return ''
  const percent = recovery[p.pressure]
  return `<strong class="guardMeter" style="--remaining:${ticks / protectionFrames(ring)}">护体 ${percent}% <b>${(Math.ceil(ticks / 6) / 10).toFixed(1)}s</b></strong>`
}

function rate(hits: number, attacks: number) {
  return attacks ? Math.round((100 * hits) / attacks) + '%' : '—'
}
export function report(s: Match, me: number) {
  const other = 1 - me
  const rows = [
    ['命中 / 出招', ...s.hits.map((h, i) => h + ' / ' + s.attacks[i])],
    ['命中率', ...s.hits.map((h, i) => rate(h, s.attacks[i]))],
    ['累计伤害', ...s.stats.map((r) => r.damage)],
    ['最高连招伤害', ...s.stats.map((r) => r.peak || '—')],
    ['护体减伤', ...s.stats.map((r) => r.saved)],
    ['弹反 / 极限闪避', ...s.stats.map((r) => r.parries + ' / ' + r.evades)],
  ]
  const r = s.ring
  if (r) rows.unshift(['独占时间', ...r.held.map((t) => (t / 60).toFixed(2) + ' 秒')])
  const hint =
    s.stats[other].parries >= 2
      ? '对手多次弹反。下次贴近后稍等半拍，等他撤防再出招。'
      : r && r.held[me] < r.held[other]
        ? '换阵预告出现时，试着用击退招式拉开距离，提前去下一处金圈。'
        : s.stats[other].saved >= 20
          ? '对手护体时，试试击退或调整站位，等护体消退再用绝技。'
          : s.stats[other].peak >= 24
            ? '注意对手的起手动作。被连击时，抓住脱身保护的时间翻滚拉开距离。'
            : '举矛或持刀迎击可弹反，时机合适还能趁对方失衡反击。'
  return `<div class="report"><div class="reportTop">有效交战 ${(s.fightTicks / 60).toFixed(1)} 秒 <span>${r ? '神殿夺阵' : '共 ' + s.round + ' 局'}</span></div>
 <table><thead><tr><th>整场统计</th><th>我方</th><th>对手</th></tr></thead>
 <tbody>${rows.map(([key, a, b]) => `<tr><th scope="row">${key}</th><td>${me ? b : a}</td><td>${me ? a : b}</td></tr>`).join('')}</tbody></table>
 <small>连招至少命中两次。多段攻击和齐射逐击统计。</small>
 <p>${hint}</p></div>`
}
