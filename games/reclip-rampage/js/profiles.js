// Three save profiles, kept in the browser's local storage. Each profile holds one game:
// missions done, money, guns and ammo, outfit, time of day, where Alex stood and the job in hand.
const KEY = (i) => 'reclip.profile.' + i;
export const SLOTS = 3;
export const STORY_COUNT = 16;

export function readSlot(i) { try { return JSON.parse(localStorage.getItem(KEY(i))); } catch (e) { return null; } }
export function writeSlot(i, data) { try { localStorage.setItem(KEY(i), JSON.stringify(data)); return true; } catch (e) { return false; } }
export function clearSlot(i) { localStorage.removeItem(KEY(i)); }

// what to write for the game as it stands. Inside a mission room, Alex is saved at the door outside
// with the job still in hand, so loading puts him back on the street in front of it.
export function snapshot(g) {
  const p = g.player; if (!p) return null;
  let x = p.x, z = p.z;
  if (g.interior && g.interiors?.back) { x = g.interiors.back.x; z = g.interiors.back.z + 3; }
  if (x > 1000 || p.dead) { const s = g.city.landmarks.spawn; x = s.x; z = s.z; }
  return {
    v: 1, savedAt: Date.now(), playT: Math.round(g.playT || 0),
    done: { ...g.done }, money: g.money, inv: JSON.parse(JSON.stringify(g.inv)), weapon: p.weapon,
    outfit: g.outfitName || 'DEFAULT', clock: g.clock, x, z, hp: Math.max(60, Math.round(p.hp)),
    mission: g.activeMission?.id || null, freeRoam: !!g.freeRoam, eddieFree: g.eddieFree,
    side: g.side ? { ...JSON.parse(JSON.stringify(g.side)), busy: null } : null,
  };
}

// one line for the profile card
export function describe(d) {
  if (!d) return { title: 'EMPTY', sub: 'Start a new game' };
  const n = Object.keys(d.done || {}).filter((k) => d.done[k]).length;
  const h = Math.floor((d.playT || 0) / 3600), m = Math.floor(((d.playT || 0) % 3600) / 60);
  const when = new Date(d.savedAt || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return {
    title: d.freeRoam ? 'FREE ROAM' : n >= STORY_COUNT ? 'STORY COMPLETE' : `STORY ${n}/${STORY_COUNT}`,
    sub: `$${(d.money || 0).toLocaleString()} · ${h ? h + ' h ' : ''}${m} min played · ${when}`,
  };
}
