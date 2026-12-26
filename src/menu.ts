import { family, equipment, arms, Kit, Weapon, weapons } from './arsenal'
import { levels, unlocked, Progress } from './campaign'

// The large menu illustrations are silhouettes of the same four weapon profiles.
export function insignia(id: Weapon) {
  const brass = '#ddaf66',
    silver = '#eef5f8',
    base = '#778995'
  const art = {
    spear: `<path stroke="#ae8057" stroke-width="4" d="M12 52h140"/><path stroke="${brass}" d="M15 50h138"/><path fill="#e2522b" d="M131 52q-13 14-42 17l24-12-14 1z"/><path fill="${silver}" d="M136 52l18-8 39 8-39 8z"/><path fill="${base}" d="M136 52h57l-39 8z"/><path stroke="${brass}" stroke-width="7" d="M67 52h27m33 0h15M10 52h8"/>`,
    bow: `<path stroke="${brass}" stroke-width="5" fill="none" d="M26 31C45 35 57 85 100 77S154 45 174 31"/><path stroke="${silver}" fill="none" d="M26 31l74-20 74 20M100 11v78"/><path fill="${silver}" d="M94 82l6 16 6-16z"/><path stroke="#d56139" stroke-width="7" d="M88 78l25-4"/><path stroke="${brass}" stroke-width="3" d="M100 15l-5-7m5 7 5-7"/>`,
    knife: [-1, 0, 1]
      .map(
        (i) =>
          `<g transform="translate(${i * -9} ${i * 16}) rotate(${i * 7} 100 50)"><path fill="${silver}" d="M80 45l23-5 49 10-49 10-23-5z"/><path fill="${base}" d="M80 50h72l-49 10-23-5z"/><path stroke="${brass}" stroke-width="5" d="M53 50h28m-2-8v16"/><circle stroke="#ff6335" stroke-width="3" fill="none" cx="48" cy="50" r="5"/></g>`
      )
      .join(''),
    saber: `<path fill="${silver}" d="M64 44Q154 55 187 32Q168 72 64 65Z"/><path fill="${base}" d="M64 44Q154 55 187 32Q150 62 64 57Z"/><path fill="#d05334" d="M20 50l-12 9 16-2-8 12 24-15z"/><path stroke="${brass}" stroke-width="8" d="M22 53h45m-5-19v39"/><path stroke="#41302b" stroke-dasharray="3 2" stroke-width="8" d="M27 53h32"/>`,
  }
  return `<svg viewBox="0 0 200 105" class="insignia" aria-hidden="true"><g transform="rotate(${id === 'bow' ? 0 : -18} 100 53)">${art[id]}</g></svg>`
}
export function loadout(kit: Kit, slot: number, name: string) {
  return `<section class="outfit"><div class="row between"><h2><i>03</i>${name}的武器</h2><div class="equipSlots">${kit.map((k, i) => `<button data-slot="${i}" aria-pressed="${i === slot}"><span>${i ? '备用' : '开场'}</span> ${equipment[k].name}</button>`).join('')}</div></div>
    <div class="racks">${Object.keys(equipment)
      .map(
        (k) =>
          `<button data-arm="${k}" title="${arms[family(k)].hint}" aria-pressed="${kit[slot] === k}">${insignia(family(k))}<b>${equipment[k].name}</b></button>`
      )
      .join('')}</div>
    <div class="loadNote">${arms[family(kit[slot])].main}　·　${arms[family(kit[slot])].sub}　 /　${kit[0] === kit[1] ? '同类武器共享冷却' : arms[family(kit[slot])].hint}</div></section>`
}
export function chaptersUI(progress: Progress, idx: number) {
  const item = levels[idx],
    done = progress.done.length
  return `<section class="chapters">
 <div class="chapterNav">${levels
   .filter((_, i) => i % 4 === 0)
   .map(
     (l, i) => `<button data-chapter="${i}" aria-pressed="${i === Math.floor(idx / 4)}">
 <span>第 ${'一二三四五六七八九十'[i] || i + 1} 章</span>${l.title} <small>${levels.slice(i * 4, i * 4 + 4).filter((l) => progress.done.includes(l.id)).length}/${Math.min(4, levels.length - i * 4)}</small></button>`
   )
   .join('')}</div>
 <div class="chapterFeature"><div class="kicker">${item.map.en}</div><h2 class="display">${item.map.name}</h2>
 <p>${item.hint}</p></div>
 <div class="challengeRow">${levels
   .map((l, i) =>
     Math.floor(i / 4) !== Math.floor(idx / 4)
       ? ''
       : `<button aria-pressed="${i === idx}" data-level="${i}">
 <span>${String(i + 1).padStart(2, '0')}　${l.boss ? '首领战' : '普通关'}</span><b>${l.name}</b>
 <small>${progress.done.includes(l.id) ? '✓ 已通过' : unlocked(progress, l) ? '可挑战' : '尚未解锁'}</small></button>`
   )
   .join('')}</div></section>`
}
