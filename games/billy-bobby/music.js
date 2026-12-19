/* Billy Bobby music: a little arranged soundtrack. Everything is synthesized here and every tune is original.
   Every day has its own song. The songs start warm and cute, and each day something in them is a bit more wrong.
   Layout: theory helpers -> the songs -> the arranger (song text -> note events) -> instruments -> the engine
   (lookahead scheduler, channel strips, reverb, delay, and a "tape" that can skip, stop and sag). */
(() => {
'use strict';

/* ================= theory ================= */
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = s => s === '#' ? 1 : s === 'b' ? -1 : 0;
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pcOf = s => mod(NOTE[s[0]] + acc(s[1]), 12);
function midi(s) { const m = /^([A-G])([#b]?)(\d)$/.exec(s); if (!m) throw new Error('music: bad note ' + s); return 12 * (+m[3] + 1) + NOTE[m[1]] + acc(m[2]) }
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const place = (pc, lo) => lo + mod(pc - lo, 12);
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], add9: [0, 4, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], 'maj7#5': [0, 4, 8, 11], 9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14] };
function chord(sym) {
  const [main, sl] = sym.split('/'), m = /^([A-G][#b]?)(.*)$/.exec(main), iv = m && QUAL[m[2]];
  if (!iv) throw new Error('music: bad chord ' + sym);
  const root = pcOf(m[1]);
  return { sym, root, bass: sl ? pcOf(sl) : root, iv, pcs: iv.map(i => (root + i) % 12) };
}
function parseChords(str, meter) {
  const spb = meter * 4;
  return str.trim().split(/\s+/).map(bar => { const cs = bar.split(','), n = cs.length, at = n === 1 ? [0] : n === 2 ? [0, 8] : cs.map((_, i) => i * spb / n); return cs.map((c, i) => ({ at: at[i], ch: chord(c) })) });
}
// a bar of melody: tokens split the bar evenly. note names play, '-' holds, '.' rests. holds can tie over the barline.
function parseBars(strs, spb) {
  let last = null;
  return strs.map(str => {
    const tk = str.trim().split(/\s+/), L = spb / tk.length, ev = [];
    tk.forEach((x, i) => { if (x === '-') { if (last) last.d += L } else if (x === '.') last = null; else { last = { s: i * L, d: L, m: midi(x) }; ev.push(last) } });
    return ev;
  });
}
// major -> parallel minor (harmonic keeps the leading tone, which sounds like a haunted music box)
function minorize(m, key, harmonic) { const d = mod(m - key, 12); return d === 4 || d === 9 || (!harmonic && d === 11) ? m - 1 : m }
const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 };
const RB = n => Array(n).fill('.').join(' ');   // a bar of rests

/* ================= the songs =================
   S: sections (ch = chords, one bar each, 'X,Y' = two in a bar; mel = one string per bar; alt = second ending).
   form: [section, layers, options...]. layers are 'name:style@instrument+transpose*volume'.
   layers: lead dbl harm echo guide comp arp pad choir clus bass drums heart drone crackle rise.
   options: alt, wrong [bar,note,semis], sour [notes], tapestop, fx [[type,bar,step,len,reps]],
            slow [from,to] (step length), cents [from,to], curve, wob, hold, drop, sparse. */
const SONGS = {
  /* the title: warm, a little sad. Day 7 takes this one apart. */
  title: {
    bpm: 84, meter: 4, key: 'F', gain: 1.15,
    inst: { lead: 'musicbox', harm: 'celesta', echo: 'celesta', guide: 'cello', comp: 'piano', arp: 'harp', pad: 'strings', choir: 'ooh', bass: 'upright', dbl: 'flute' },
    S: {
      I: { ch: 'F C/E Dm Bb,Csus4' },
      A: {
        ch: 'F C/E Dm F/C Bb F/A Gm7 Csus4,C',
        mel: ['C5 - A5 - - G5 F5 -', 'G5 - - - E5 - C5 -', 'D5 - F5 - A5 - D6 -', 'C6 - - - - - . .', 'D6 - - C6 Bb5 - A5 -', 'C6 - - Bb5 A5 - F5 -', 'G5 - A5 - Bb5 - D6 -', 'C6 - Bb5 - A5 - G5 -'],
        alt: { 6: ['Gm7,C7', 'Bb5 - A5 - G5 - C5 E5'], 7: ['F', 'F5 - - - - - . .'] },
      },
      B: { ch: 'Dm Am Bb F Dm Am/C Bb C', mel: ['F5 - A5 - D6 - - -', 'C6 - - - A5 - E5 -', 'F5 - - - D6 - - C6', 'A5 - - - - - . .', 'A5 - - Bb5 A5 - F5 -', 'E5 - - F5 G5 - A5 -', 'D6 - - - C6 - Bb5 -', 'G5 - - - - - E5 -'] },
      C: { ch: 'Bbmaj7 Am7 Gm7 F Bbmaj7 Am7 Gm7 C7sus4,C7', mel: ['F6 - - E6 D6 - A5 -', 'E6 - - D6 C6 - G5 -', 'D6 - - C6 Bb5 - F5 -', 'C6 - - - A5 - - -', 'F6 - - E6 D6 - F6 -', 'E6 - - D6 C6 - E6 -', 'D6 - - - G6 - - -', 'F6 - - - E6 - - -'] },
      O: { ch: 'Bb F/A Gm7 Csus4,C' },
    },
    form: [
      ['I', 'comp:broken pad*.5'],
      ['A', 'lead comp:broken bass:root pad*.6'],
      ['A', 'lead harm guide comp:broken bass:pulse pad*.8 arp:up8*.7', 'alt'],
      ['B', 'lead@celesta dbl*.45 choir pad comp:broken bass:pulse arp:up8*.5 drums:soft*.7 rise'],
      ['A', 'lead harm echo guide comp:broken bass:pulse pad choir*.6 arp:up8*.5 drums:soft'],
      ['C', 'lead@celesta choir pad guide comp:rolled bass:root'],
      ['B', 'lead@celesta dbl*.45 choir pad comp:broken bass:pulse arp:up16*.4 drums:soft'],
      ['A', 'lead harm echo guide comp:broken bass:pulse pad arp:up8*.5 drums:soft', 'alt'],
      ['O', 'comp:rolled pad*.6 bass:root'],
    ],
    loop: 1,
  },

  /* day 1: hatching day. bouncy, bright, best friends */
  friends: {
    bpm: 118, meter: 4, key: 'C', gain: 1.08,
    inst: { lead: 'kalimba', harm: 'flute', echo: 'glock', guide: 'cello', comp: 'piano', arp: 'celesta', pad: 'strings', choir: 'ooh', bass: 'upright', dbl: 'glock' },
    S: {
      I: { ch: 'C Am F G7', mel: [RB(8), RB(8), RB(8), '. . . . G4 A4 B4 D5'] },
      A: {
        ch: 'C G/B Am Em/G F C/E Dm7 G7',
        mel: ['E5 - G5 - C6 - B5 C6', 'D6 - B5 - G5 - . .', 'C6 - E6 - A5 - G5 A5', 'B5 - G5 - E5 - . .', 'A5 - C6 - F6 - E6 F6', 'G6 - E6 - C6 - . C6', 'D6 - C6 - A5 - C6 -', 'B5 - - - G5 - . .'],
        alt: { 6: ['Dm7,G7', 'D6 - C6 - B5 - D6 -'], 7: ['C', 'C6 - - - - - . .'] },
      },
      B: { ch: 'F G Em7 Am Dm7 Em7 F G7sus4,G7', mel: ['C6 - - A5 - - C6 -', 'D6 - - B5 - - D6 -', 'E6 - - D6 - - B5 -', 'C6 - - - - - . .', 'A5 - - F5 - - A5 -', 'B5 - - G5 - - B5 -', 'C6 - - D6 - - E6 -', 'F6 - - - D6 - G5 -'] },
      C: { ch: 'Am Em F C Dm Am Bb G', mel: ['A5 - - - C6 - B5 A5', 'G5 - - - E5 - - -', 'F5 - - - A5 - G5 F5', 'E5 - - - - - G5 -', 'F5 - - - A5 - D6 -', 'C6 - - - B5 - A5 -', 'Bb5 - - - D6 - F6 -', 'D6 - - - B5 - G5 -'] },
    },
    form: [
      ['I', 'lead@celesta comp:stride bass:root arp:up8*.5'],
      ['A', 'lead comp:stride bass:pulse drums:soft'],
      ['A', 'lead harm echo comp:stride bass:pulse drums:soft arp:up8*.4', 'alt'],
      ['B', 'lead dbl+12*.55 guide pad*.7 choir*.6 comp:pop bass:pulse drums:pop'],
      ['A', 'lead harm echo comp:stride bass:walk drums:pop arp:up8*.4'],
      ['C', 'lead@flute guide pad comp:rolled bass:root drums:soft*.6 rise'],
      ['B', 'lead dbl+12*.55 harm guide pad choir comp:pop bass:pulse drums:pop arp:up16*.35'],
      ['A', 'lead harm echo comp:stride bass:walk drums:pop pad*.5', 'alt'],
    ],
    loop: 1,
  },

  /* day 2: shopping. a swingy little window-shopping tune. one note in it is wrong, once a loop. */
  shopping: {
    bpm: 104, meter: 4, key: 'G', swing: .5, gain: .88,
    inst: { lead: 'flute', harm: 'ocarina', echo: 'vibes', guide: 'cello', comp: 'epiano', arp: 'vibes', pad: 'strings', choir: 'ooh', bass: 'upright', dbl: 'vibes' },
    S: {
      I: { ch: 'Gmaj7 Em7 Am7 D7', mel: [RB(8), RB(8), RB(8), '. . . . . D5 E5 F#5'] },
      A: {
        ch: 'Gmaj7 Em7 Am7 D7 Bm7 E7 Am7 D7',
        mel: ['B5 - A5 B5 D6 - B5 -', 'G5 - - E5 - - . .', 'C6 - B5 C6 E6 - C6 -', 'A5 - - F#5 - - . .', 'D6 - B5 - F#5 - A5 -', 'G#5 - - B5 - - D6 -', 'C6 - B5 - A5 - G5 -', 'F#5 - - - A5 - . .'],
        alt: { 6: ['Am7,D7', 'C6 - B5 A5 F#5 - A5 -'], 7: ['G6', 'G5 - - - - - . .'] },
      },
      B: { ch: 'Cmaj7 Cm6 Bm7 E7 Am7 D7 Gmaj7,Em7 Am7,D7', mel: ['E6 - - D6 - B5 - G5', 'Eb6 - - D6 - A5 - .', 'D6 - - B5 - F#5 - A5', 'G#5 - - - B5 - . .', 'C6 - E6 - G6 - E6 -', 'F#6 - - E6 - C6 - A5', 'B5 - - - G5 - E5 -', 'A5 - - - - - . .'] },
      C: { ch: 'Em7 A7 Am7 D7 Em7 A7 Cm6 D7', mel: ['G5 - B5 - D6 - B5 -', 'C#6 - - - A5 - - .', 'C6 - E6 - A5 - C6 -', 'F#5 - - - - - . .', 'B5 - D6 - G6 - E6 -', 'C#6 - E6 - G6 - - -', 'Eb6 - - - C6 - A5 -', 'F#5 - - - A5 - C6 -'] },
    },
    form: [
      ['I', 'lead comp:pop bass:walk drums:brush'],
      ['A', 'lead comp:pop bass:walk drums:brush'],
      ['A', 'lead harm echo comp:pop bass:walk drums:brush', 'alt'],
      ['B', 'lead dbl+12*.4 pad*.6 comp:pop bass:walk drums:brush arp:twinkle*.5'],
      ['A', 'lead harm echo comp:pop bass:walk drums:brush pad*.4', { wrong: [0, 0, -1] }],
      ['C', 'lead@vibes guide comp:pop bass:walk drums:brush'],
      ['B', 'lead dbl+12*.4 harm pad*.6 comp:pop bass:walk drums:brush arp:twinkle*.5'],
      ['A', 'lead harm echo comp:pop bass:walk drums:brush pad*.4', 'alt'],
    ],
    loop: 1,
  },

  /* day 3: the garden. a waltz. something hums underneath it, and the choir sings one chord wrong. */
  garden: {
    bpm: 104, meter: 3, key: 'D', gain: .8, all: 'drone*.9',
    inst: { lead: 'ocarina', harm: 'flute', echo: 'musicbox', guide: 'cello', comp: 'harp', arp: 'celesta', pad: 'strings', choir: 'ooh', bass: 'upright', dbl: 'celesta' },
    S: {
      I: { ch: 'D G D A' },
      A: {
        ch: 'D A/C# Bm G D/F# G Em7 A7',
        mel: ['A5 - - - F#5 G5', 'A5 - - - E5 -', 'F#5 - D5 - B5 -', 'A5 - - - - -', 'A5 - - - D6 C#6', 'B5 - - - G5 -', 'E5 - G5 - B5 -', 'A5 - - - - -'],
        alt: { 6: ['Em7,A7', 'G5 - F#5 - E5 -'], 7: ['D', 'D5 - - - - -'] },
      },
      B: { ch: 'G A F#m7 Bm Em7 A G D', mel: ['B5 - - - D6 -', 'C#6 - - - E6 -', 'A5 - - - C#6 -', 'D6 - - - - -', 'G5 - B5 - E6 -', 'E6 - D6 - C#6 -', 'B5 - - - C#6 -', 'D6 - - - - -'] },
      C: { ch: 'Bm F#m G D Em Bm C A', mel: ['D6 - - - B5 -', 'C#6 - - - A5 -', 'B5 - - - D6 -', 'A5 - - - - -', 'G5 - B5 - E6 -', 'F#6 - - - D6 -', 'E6 - - - G5 -', 'C#6 - - - - -'] },
      O: { ch: 'G D/F# Em7,A7 D' },
    },
    form: [
      ['I', 'comp:broken pad*.4'],
      ['A', 'lead comp:broken bass:waltz drums:waltz*.6'],
      ['A', 'lead harm comp:broken bass:waltz drums:waltz*.8 arp:up8*.4 pad*.5', 'alt'],
      ['B', 'lead dbl+12*.4 choir pad guide comp:broken bass:waltz drums:waltz', { sour: ['D4', 'Eb4', 'G#4', 'A4'] }],
      ['A', 'lead harm echo comp:broken bass:waltz drums:waltz arp:up8*.4'],
      ['C', 'lead@celesta guide pad choir*.5 comp:rolled bass:root'],
      ['B', 'lead dbl+12*.4 harm choir pad guide comp:broken bass:waltz drums:waltz', { sour: ['D4', 'Eb4', 'G#4', 'A4'] }],
      ['A', 'lead harm echo comp:broken bass:waltz drums:waltz pad*.5', 'alt'],
      ['O', 'comp:broken pad*.5 bass:root'],
    ],
    loop: 1,
  },

  /* hatching, nights, and (with c = 1) the worst moments */
  lullaby: {
    bpm: 66, meter: 3, key: 'A', gain: 1.3,
    inst: { lead: 'musicbox', harm: 'celesta', echo: 'celesta', guide: 'cello', comp: 'harp', arp: 'glock', pad: 'strings', choir: 'ooh', bass: 'softbass' },
    S: {
      I: { ch: 'A D A E' },
      A: {
        ch: 'A E/G# F#m C#m/E D A/C# Bm7 E7',
        mel: ['E5 - A5 - C#6 -', 'B5 - - - G#5 -', 'A5 - - - F#5 -', 'E5 - - - - -', 'F#5 - A5 - D6 -', 'C#6 - B5 - A5 -', 'B5 - A5 - F#5 -', 'G#5 - - - - -'],
        alt: { 6: ['Bm7,E7', 'D6 - C#6 - B5 -'], 7: ['A', 'A5 - - - - -'] },
      },
      B: { ch: 'D E C#m F#m Bm E A A', mel: ['A5 - - - F#5 A5', 'B5 - - - G#5 B5', 'C#6 - - - E6 -', 'C#6 - - - - -', 'D6 - - - B5 -', 'G#5 - - - B5 -', 'A5 - - - - -', RB(6)] },
      C: { ch: 'F#m D A E F#m D Bm E', mel: ['A5 - - - C#6 -', 'D6 - - - A5 -', 'C#6 - - - E5 -', 'B5 - - - - -', 'A5 - C#6 - F#6 -', 'F#6 - E6 - D6 -', 'D6 - C#6 - B5 -', 'B5 - - - - -'] },
    },
    form: [
      ['I', 'comp:broken pad*.4'],
      ['A', 'lead comp:broken pad*.5 bass:root*.7'],
      ['A', 'lead harm comp:broken pad bass:root*.7 arp:twinkle*.4', 'alt'],
      ['B', 'lead choir pad comp:broken guide bass:root*.7'],
      ['A', 'lead harm echo comp:broken pad bass:root*.7'],
      ['C', 'lead@celesta choir guide pad comp:rolled bass:root*.7'],
      ['B', 'lead choir pad comp:broken guide bass:root*.7 arp:twinkle*.3'],
      ['A', 'lead harm echo comp:broken pad bass:root*.7', 'alt'],
    ],
    loop: 1,
  },

  /* day 4: sick day. tender, quiet. at the end of every loop the music box runs down. */
  sickday: {
    bpm: 76, meter: 4, key: 'Bb', gain: 1.22, cBase: .1,
    inst: { lead: 'musicbox', harm: 'celesta', echo: 'celesta', guide: 'cello', comp: 'piano', arp: 'glock', pad: 'strings', choir: 'ooh', bass: 'softbass' },
    S: {
      I: { ch: 'Bb Gm Ebmaj7 F' },
      A: {
        ch: 'Bb Gm Eb F Bb/D Ebmaj7 Cm7 F7sus4,F7',
        mel: ['D5 - F5 - Bb5 - - A5', 'G5 - - - D5 - - -', 'Eb5 - G5 - Bb5 - C6 -', 'A5 - - - - - . .', 'F5 - - G5 F5 - D5 -', 'G5 - - A5 Bb5 - G5 -', 'C5 - Eb5 - G5 - Bb5 -', 'Bb5 - - - A5 - . .'],
        alt: { 6: ['Cm7,F7', 'G5 - - F5 Eb5 - C5 -'], 7: ['Bb', 'D5 - - - Bb4 - - -'] },
      },
      B: { ch: 'Gm Dm Eb Bb Cm Gm Eb F', mel: ['Bb5 - - - A5 - G5 -', 'F5 - - - - - D5 -', 'G5 - - - F5 - Eb5 -', 'D5 - - - - - . .', 'Eb5 - G5 - C6 - - -', 'Bb5 - - - G5 - D5 -', 'Eb5 - G5 - Bb5 - Eb6 -', 'D6 - - - C6 - - -'] },
      C: { ch: 'Ebmaj7 Dm7 Cm7 F7 Ebmaj7 Dm7 Gm7 Cm7,F7', mel: ['D6 - - - Bb5 - G5 -', 'F5 - - - A5 - - -', 'G5 - - - Eb5 - C5 -', 'A5 - - - - - . .', 'Bb5 - - - D6 - Eb6 -', 'F6 - - - D6 - A5 -', 'Bb5 - - - G5 - D5 -', 'Eb5 - - - C5 - - -'] },
      O: { ch: 'Bb Gm Eb F7sus4,Bb', mel: ['D5 - F5 - Bb5 - - A5', 'G5 - - - D5 - - -', 'Eb5 - G5 - Bb5 - C6 -', 'Bb5 - - - - - - -'] },
    },
    form: [
      ['I', 'comp:sparse pad*.4'],
      ['A', 'lead comp:sparse bass:root*.7 pad*.5'],
      ['A', 'lead harm guide comp:broken bass:root*.7 pad', 'alt'],
      ['B', 'lead choir pad guide comp:broken bass:root*.7 arp:twinkle*.3'],
      ['C', 'lead@piano comp:sparse pad guide bass:root*.7'],
      ['A', 'lead harm echo comp:broken bass:root*.7 pad', 'alt'],
      ['O', 'lead', { slow: [1, 2.7], cents: [0, -330], curve: 2.2 }],
    ],
    loop: 1,
  },

  /* day 5: the rules. a strict little minor march with a clock in it.
     the bridge is day 1's song again, in minor, over a heartbeat. the tape stops at the end of sections. */
  rules: {
    bpm: 88, meter: 4, key: 'A', minor: true, gain: 1.13, cBase: .5, tape: { wow: .0005 },
    inst: { lead: 'musicbox', harm: 'celesta', echo: 'bells', guide: 'cello', comp: 'pizz', arp: 'celesta', pad: 'strings', choir: 'ooh', bass: 'upright' },
    S: {
      I: { ch: 'Am E/G# Am/G D/F#' },
      A: {
        ch: 'Am E/G# Am/G D/F# F C/E Dm E7',
        mel: ['E5 - A5 - C6 - B5 A5', 'B5 - - - E5 - - -', 'C6 - B5 - A5 - E5 -', 'F#5 - - - - - . .', 'A5 - C6 - F6 - E6 D6', 'E6 - - - C6 - - -', 'F5 - A5 - D6 - C6 B5', 'B5 - - - G#5 - . .'],
        alt: { 6: ['Dm,E7', 'D6 - C6 - B5 - G#5 -'], 7: ['Am', 'A5 - - - - - . .'] },
      },
      B: { ch: 'F G Em Am Dm Em F E7', mel: ['A5 - - - C6 - - -', 'B5 - - - D6 - - -', 'G5 - - - B5 - E6 -', 'E6 - - - - - . .', 'D6 - - - A5 - F5 -', 'E5 - - - G5 - B5 -', 'C6 - - - A5 - F5 -', 'G#5 - - - - - . .'] },
      C: { ch: 'Am E/G# F Caug/E Dm Am/C Bm7b5 E7', from: ['friends', 'A', -3, 'h'] },
    },
    form: [
      ['I', 'comp:pizz bass:stacc drums:tick'],
      ['A', 'lead comp:pizz bass:stacc drums:tick pad*.4'],
      ['A', 'lead harm comp:pizz bass:stacc drums:tick pad*.6 guide', 'alt'],
      ['B', 'lead choir pad guide comp:pizz bass:root drums:tick echo', 'tapestop'],
      ['C', 'lead pad*.5 choir@aah*.6 bass:root heart', 'tapestop'],
      ['B', 'lead choir pad guide comp:pizz bass:root drums:tick echo'],
      ['A', 'lead harm echo comp:pizz bass:stacc drums:tick pad', 'alt'],
    ],
    loop: 1,
  },

  /* hide and seek: tiptoe music */
  seek: {
    bpm: 132, meter: 4, key: 'D', gain: 1.13,
    inst: { lead: 'marimba', harm: 'pizz', echo: 'glock', guide: 'cello', comp: 'pizz', arp: 'glock', pad: 'strings', choir: 'ooh', bass: 'upright', dbl: 'glock' },
    S: {
      I: { ch: 'D A7 D A7' },
      A: {
        ch: 'D D Bm Bm G A D A7',
        mel: ['A4 . D5 . F#5 . A5 .', 'G#5 A5 . F#5 . D5 . .', 'B4 . D5 . F#5 . B5 .', 'A#5 B5 . F#5 . D5 . .', 'G5 . B5 . D6 . B5 .', 'C#6 . E6 . A5 . . .', 'F#5 G5 A5 . D6 . A5 .', 'G5 . E5 . C#5 . A4 .'],
        alt: { 7: ['D', 'D5 . A4 . D5 . . .'] },
      },
      B: { ch: 'G Gm D B7 Em A D A7', mel: ['B5 - - . A5 . G5 .', 'Bb5 - - . A5 . G5 .', 'F#5 . A5 . D6 . . .', 'D#6 . . . B5 . . .', 'E6 . D6 . B5 . G5 .', 'C#6 . B5 . A5 . E5 .', 'F#5 . A5 . D6 . F#6 .', 'E6 . . . C#6 . A5 .'] },
      C: { ch: 'Bm G Em F#7 Bm G Em7 A7', mel: ['F#5 - - - B5 - - -', 'D6 - - - B5 - - -', 'G5 - - - E6 - - -', 'A#5 - - - - - C#6 -', 'D6 - - - B5 - F#5 -', 'G5 - - - B5 - D6 -', 'E6 - - - D6 - B5 -', 'C#6 - - - E6 - . .'] },
    },
    form: [
      ['I', 'bass:stacc drums:tick comp:offbeat*.7'],
      ['A', 'lead dbl+12*.35 bass:stacc comp:offbeat drums:march'],
      ['A', 'lead dbl+12*.35 harm bass:stacc comp:offbeat drums:march arp:up16*.25', 'alt'],
      ['B', 'lead pad*.5 bass:stacc comp:offbeat drums:march echo'],
      ['A', 'lead dbl+12*.35 harm bass:stacc comp:offbeat drums:march'],
      ['C', 'lead@flute pad guide bass:root drums:tick'],
      ['B', 'lead pad*.5 harm bass:stacc comp:offbeat drums:march echo arp:up16*.25'],
      ['A', 'lead dbl+12*.35 harm bass:stacc comp:offbeat drums:march', 'alt'],
    ],
    loop: 1,
  },

  /* day 6: don't go. day 1's song, slow, in minor, on an old piano. the record gets stuck. then it just stops, sometimes. */
  dontgo: {
    bpm: 70, meter: 4, key: 'C', minor: true, gain: 1.35, cBase: .74, tape: { wow: .0014, lp: 7500 }, all: 'crackle*.8',
    inst: { lead: 'oldpiano', harm: 'oldpiano', echo: 'musicbox', guide: 'cello', comp: 'oldpiano', arp: 'musicbox', pad: 'strings', choir: 'aah', bass: 'softbass' },
    S: {
      I: { ch: 'Cm Ab Fm G7' },
      A: { ch: 'Cm G/B Ab Ebaug/G Fm Cm/Eb Dm7b5 G7', from: ['friends', 'A', 0, 'h'], alt: { 6: ['Dm7b5,G7', null], 7: ['Cm', null] } },
      B: { ch: 'Fm G Ebmaj7#5 Ab Fm Ebmaj7#5 Fm G7sus4,G7', from: ['friends', 'B', 0, 'h'] },
      C: { ch: 'Ab Eb Fm Cm Ab Eb Dm7b5 G7', mel: ['Eb5 - - - C5 - Ab4 -', 'G4 - - - Bb4 - Eb5 -', 'F5 - - - - - Ab5 -', 'G5 - - - - - . .', 'C6 - - - Bb5 - Ab5 -', 'G5 - - - Eb5 - Bb4 -', 'Ab5 - - - F5 - D5 -', 'B4 - - - - - . .'] },
    },
    form: [
      ['I', 'comp:sparse'],
      ['A', 'lead comp:sparse choir*.5 bass:root*.6'],
      ['A', 'lead comp:sparse choir pad*.4 bass:root*.6', { fx: [['skip', 3, 8, 2, 7]] }],
      ['B', 'lead choir pad guide bass:root*.6', { fx: [['silence', 4, 0, 16], ['silence', 7, 8, 8]] }],
      ['C', 'lead@cello-12 comp:sparse choir*.6 bass:root*.6', { fx: [['silence', 2, 8, 6], ['silence', 6, 0, 4]] }],
      ['A', 'lead comp:sparse choir pad*.6 bass:root*.6 heart*.5', 'alt', { fx: [['skip', 5, 4, 2, 5], ['silence', 7, 4, 12]] }],
    ],
    loop: 1,
  },

  /* day 7: forever. the title theme coming apart until only single music box notes are left. */
  forever: {
    bpm: 84, meter: 4, key: 'F', gain: 1.4, cBase: .92, tape: { wow: .0016, lp: 8000 }, all: 'crackle*.6', S: 'title',
    inst: { lead: 'musicbox', harm: 'celesta', echo: 'celesta', guide: 'cello', comp: 'oldpiano', arp: 'harp', pad: 'strings', choir: 'aah', bass: 'softbass', dbl: 'aah' },
    form: [
      ['I', 'comp:broken pad*.4', { cents: [0, -15], wob: .03 }],
      ['A', 'lead dbl-12*.3 comp:broken bass:root pad*.5', { slow: [1, 1.1], wob: .06, cents: [-15, -45], hold: .1 }],
      ['B', 'lead@celesta dbl-12*.45 harm choir clus*.35 comp:broken bass:root', { slow: [1.1, 1.25], wob: .09, cents: [-45, -120], hold: .2, drop: .12, fx: [['silence', 5, 8, 8]] }],
      ['C', 'lead@celesta dbl-12*.5 clus*.6 pad*.6 comp:sparse', { slow: [1.25, 1.5], wob: .13, cents: [-120, -230], hold: .3, drop: .3, fx: [['silence', 3, 0, 8], ['silence', 6, 8, 6]] }],
      ['A', 'lead dbl-12*.4 clus*.5', { slow: [1.5, 2], wob: .18, cents: [-230, -360], hold: .45, drop: .5, fx: [['silence', 2, 4, 12], ['silence', 5, 0, 10]] }],
      ['A', 'lead', { slow: [2.1, 2.1], cents: [-380, -380], sparse: 2 }],
    ],
    loop: 5,
  },
};

/* ================= arranger: song text -> note events ================= */
function prep(song) {
  if (song._p) return; song._p = true;
  if (typeof song.S === 'string') { const src = SONGS[song.S]; prep(src); song.S = src.S }
  const spb = song.meter * 4, key = pcOf(song.key);
  for (const S of Object.values(song.S)) {
    if (S._p) continue; S._p = true;
    S.chords = parseChords(S.ch, song.meter); S.n = S.chords.length;
    if (S.from) {
      const [sn, sec, tr, h] = S.from, src = SONGS[sn]; prep(src); const X = src.S[sec];
      const f = bar => bar.map(n => ({ s: n.s, d: n.d, m: h ? minorize(n.m + tr, key, h === 'h') : n.m + tr }));
      S.notes = X.notes.map(f);
      if (X.altNotes) { S.altNotes = {}; for (const k in X.altNotes) S.altNotes[k] = f(X.altNotes[k]) }
    } else if (S.mel) S.notes = parseBars(S.mel, spb);
    if (S.alt) { S.altChords = {}; S.altNotes = S.altNotes || {}; for (const k in S.alt) { const [c, mel] = S.alt[k]; if (c) S.altChords[k] = parseChords(c, song.meter)[0]; if (mel) S.altNotes[k] = parseBars([mel], spb)[0] } }
  }
}
function parseArr(str) {
  return str.trim().split(/\s+/).filter(Boolean).map(tok => {
    const m = /^([a-z]+)(?::([a-z0-9]+))?(?:@([a-z]+))?([+-]\d+)?(?:\*([\d.]+))?$/.exec(tok);
    if (!m) throw new Error('music: bad layer ' + tok);
    return { name: m[1], style: m[2] || '', inst: m[3] || '', tr: +(m[4] || 0), vol: m[5] ? +m[5] : 1 };
  });
}
const DEFI = { lead: 'musicbox', dbl: 'glock', harm: 'celesta', echo: 'celesta', guide: 'cello', comp: 'piano', arp: 'celesta', pad: 'strings', choir: 'ooh', clus: 'aah', bass: 'upright' };
const BASEV = { lead: 1.2, dbl: .45, harm: .55, echo: .42, guide: .45, comp: .42, arp: .3, pad: .3, choir: .32, clus: .4, bass: .6, drums: .7, heart: .8, drone: .6, crackle: .6, rise: .5 };
const VOWEL = { ooh: 'choirO', aah: 'choirA' };
const route = (inst, ch) => VOWEL[inst] ? ['choir', VOWEL[inst]] : [inst, ch];
const accent = (rel, spb) => { const p = mod(rel, spb); return p === 0 ? 1 : p % 4 === 0 ? .9 : .82 };
const ev2 = n => Array.from({ length: n / 2 }, (_, i) => i * 2);
// comp patterns: [step, length, what]. what: C chord, B bass, F fifth, n = nth of [bass, v0, v1, v2, v0+12, v1+12, v2+12]
const PAT = {
  stride4: [[0, 3.5, 'B'], [4, 3, 'C'], [8, 3.5, 'F'], [12, 3, 'C']],
  stride3: [[0, 3.5, 'B'], [4, 3, 'C'], [8, 3, 'C']],
  broken4: ev2(16).map((p, i) => [p, 16 - p, [0, 1, 2, 3, 4, 3, 2, 1][i]]),
  broken3: ev2(12).map((p, i) => [p, 12 - p, [0, 1, 2, 3, 2, 1][i]]),
  pop4: [[0, 5, 'C'], [6, 5, 'C'], [12, 3.5, 'C']],
  pop3: [[0, 5, 'C'], [6, 5.5, 'C']],
  pulse4: ev2(16).map(p => [p, 1.6, 'C']),
  pizz4: [[0, 1.5, 0], [2, 1.5, 3], [4, 1.5, 1], [6, 1.5, 3], [8, 1.5, 'F'], [10, 1.5, 3], [12, 1.5, 2], [14, 1.5, 3]],
  pizz3: [[0, 1.5, 0], [2, 1.5, 3], [4, 1.5, 1], [6, 1.5, 3], [8, 1.5, 2], [10, 1.5, 3]],
  offbeat4: [[2, 1.2, 'C'], [6, 1.2, 'C'], [10, 1.2, 'C'], [14, 1.2, 'C']],
  offbeat3: [[4, 1.2, 'C'], [8, 1.2, 'C']],
};
const BPAT = {
  pulse4: [[0, 6.5, 'R'], [8, 6.5, 'F']], pulse3: [[0, 7.5, 'R'], [8, 3.5, 'F']],
  waltz3: [[0, 3.6, 'R'], [8, 3, 'F']], waltz4: [[0, 3.6, 'R'], [8, 3.6, 'F']],
  stacc4: [[0, 1.5, 'R'], [4, 1.5, 'F'], [8, 1.5, 'R'], [12, 1.5, 'F']], stacc3: [[0, 1.5, 'R'], [4, 1.5, 'F'], [8, 1.5, 'F']],
  bounce4: [[0, 1.5, 'R'], [3, 1, 'R'], [6, 1.5, 'O'], [8, 1.5, 'R'], [11, 1, 'R'], [14, 1.5, 'F']],
};
const DPAT = {
  soft4: [['kick', [0, 8], .75], ['rim', [4, 12], .45], ['shaker', ev2(16), .32]],
  soft3: [['kick', [0], .7], ['rim', [4, 8], .32], ['shaker', ev2(12), .28]],
  pop4: [['kick', [0, 8, 10], .85], ['snare', [4, 12], .62], ['hat', ev2(16), .34], ['shaker', [1, 3, 5, 7, 9, 11, 13, 15], .14]],
  brush4: [['brush', [0, 4, 8, 12], .5], ['kick', [0, 8], .45], ['snare', [4, 12], .22], ['hat', [0, 4, 6, 8, 12, 14], .22, 1]],
  march4: [['kick', [0, 8], .65], ['snare', [4, 12], .32], ['hat', [2, 6, 10, 14], .26], ['rim', [14], .25]],
  tick4: [['tick', [0, 8], .5, 0], ['tick', [4, 12], .4, 1]],
  tick3: [['tick', [0], .5, 0], ['tick', [4, 8], .38, 1]],
  waltz3: [['kick', [0], .65], ['shaker', [4, 8], .34], ['shaker', [2, 6, 10], .18], ['rim', [8], .2]],
};
const FILL = {
  pop4: [['snare', 8, .4], ['snare', 10, .45], ['tom', 12, .6, 1], ['tom', 13, .5, 1], ['tom', 14, .6, 0], ['snare', 15, .7], ['kick', 8, .7], ['kick', 14, .6]],
  soft4: [['kick', 8, .6], ['rim', 12, .4], ['shaker', 12, .3], ['shaker', 13, .35], ['shaker', 14, .4], ['shaker', 15, .45]],
  brush4: [['brush', 8, .5], ['snare', 10, .3], ['snare', 12, .35], ['snare', 14, .4], ['snare', 15, .45], ['kick', 8, .45]],
  march4: [['kick', 8, .5], ['snare', 8, .35], ['snare', 10, .4], ['snare', 12, .45], ['snare', 13, .5], ['snare', 14, .55], ['snare', 15, .6]],
  waltz3: [['kick', 6, .5], ['shaker', 8, .3], ['shaker', 9, .35], ['shaker', 10, .4], ['shaker', 11, .45]],
  soft3: [['kick', 6, .5], ['shaker', 8, .3], ['shaker', 9, .35], ['shaker', 10, .4], ['shaker', 11, .45]],
};
// a close voicing, led smoothly from the previous one
function voicing(ch, lo, n, prev) {
  let pcs = ch.pcs.slice();
  for (const iv of [7, 0]) if (pcs.length > n && ch.iv.includes(iv)) pcs = pcs.filter(p => p !== (ch.root + iv) % 12);
  pcs = pcs.slice(0, n);
  let best = null, bs = 1e9;
  for (let r = 0; r < pcs.length; r++) {
    const v = [place(pcs[r], lo)];
    for (let k = 1; k < pcs.length; k++) v.push(place(pcs[(r + k) % pcs.length], v[k - 1] + 1));
    const sc = prev ? v.reduce((a, y, i) => a + Math.abs(y - (prev[i] ?? prev[prev.length - 1])), 0) : Math.abs(v[v.length - 1] - lo - 12);
    if (sc < bs) { bs = sc; best = v }
  }
  return best;
}
const arpTones = (ch, lo, oct) => { const out = []; for (let m = lo; m < lo + 12 * oct; m++) if (ch.pcs.includes(m % 12)) out.push(m); return out };
function harmNote(n, ch, key, minor, above) {
  const sc = minor ? SCALE.minor : SCALE.major, d = mod(n.m - key, 12), i = sc.indexOf(d);
  if (i < 0) return null;
  let h = above ? n.m + mod(sc[(i + 2) % 7] - d, 12) : n.m - mod(d - sc[(i + 5) % 7], 12);
  if (n.d >= 4 && !ch.pcs.includes(mod(h, 12))) {   // long note: sit on a chord tone instead
    let best = null;
    for (let k = 3; k <= 9; k++) { const c = above ? n.m + k : n.m - k; if (ch.pcs.includes(mod(c, 12)) && (best == null || Math.abs(c - h) < Math.abs(best - h))) best = c }
    if (best != null) h = best;
  }
  return Math.abs(h - n.m) >= 3 ? h : null;
}

function gen(X) {
  const { song, S, Ls, o, base, ev, fx, R, spb, key, fi } = X;
  const chordsOf = b => (o.alt && S.altChords && S.altChords[b]) || S.chords[b];
  const notesOf = b => (o.alt && S.altNotes && S.altNotes[b]) || (S.notes ? S.notes[b] : null) || [];
  const segs = [];
  for (let b = 0; b < S.n; b++) { const cs = chordsOf(b); cs.forEach((c, i) => segs.push({ s: base + b * spb + c.at, d: (i + 1 < cs.length ? cs[i + 1].at : spb) - c.at, ch: c.ch, b })) }
  const segAt = s => { let r = segs[0]; for (const g of segs) { if (g.s <= s + 1e-6) r = g; else break } return r };
  let mel = [];
  for (let b = 0; b < S.n; b++) for (const n of notesOf(b)) mel.push({ s: base + b * spb + n.s, d: n.d, m: n.m, b });
  if (o.wrong) { const [wb, wi, semi] = o.wrong, l = mel.filter(n => n.b === wb); if (l[wi]) l[wi].m += semi }
  if (o.sparse) { const seen = {}; mel = mel.filter(n => n.b % o.sparse === 0 && !seen[n.b] && (seen[n.b] = 1)) }
  if (o.drop) mel = mel.filter((n, i) => i === 0 || R() > o.drop);
  if (o.hold) for (const n of mel) if (R() < o.hold) n.d *= 2.5 + R() * 2;
  const sourBar = o.sour ? S.n - 1 : -1;
  const push = e => ev.push(e);
  for (const L of Ls) {
    const ln = L.name, inst = L.inst || (song.inst && song.inst[ln]) || DEFI[ln], vb = (BASEV[ln] ?? .5) * L.vol;
    switch (ln) {
      case 'lead': case 'dbl': {
        const [i, ch] = route(inst, ln === 'lead' ? 'lead' : 'arp');
        for (const n of mel) push({ s: n.s, d: n.d, m: n.m + L.tr, v: vb * accent(n.s - base, spb), i, ch });
        break;
      }
      case 'harm': {
        const [i, ch] = route(inst, 'counter');
        for (const n of mel) { const h = harmNote(n, segAt(n.s).ch, key, song.minor, L.style === 'above'); if (h != null) push({ s: n.s, d: n.d, m: h + L.tr, v: vb * accent(n.s - base, spb), i, ch }) }
        break;
      }
      case 'echo': {   // little answers in the gaps of the melody
        if (!mel.length) break;
        for (let b = 0; b < S.n; b++) {
          const bs = base + b * spb, busy = new Array(spb).fill(false);
          for (const n of mel) { const a = n.s - bs, e = a + Math.min(n.d, 4); for (let p = Math.max(0, Math.floor(a)); p < Math.min(spb, Math.ceil(e)); p++) busy[p] = true }
          let p = 0;
          while (p < spb) {
            if (busy[p] || p % 2) { p++; continue }
            let q = p; while (q < spb && !busy[q]) q++;
            if (q - p >= 4) { const tones = arpTones(segAt(bs + p).ch, 74, 1).reverse(), k = Math.min(3, (q - p) >> 1); for (let j = 0; j < k; j++) push({ s: bs + p + j * 2, d: 3, m: tones[j % tones.length] + L.tr, v: vb * (1 - j * .18), i: inst, ch: 'echo' }) }
            p = q;
          }
        }
        break;
      }
      case 'guide': {   // a slow inner line on the 3rds and 7ths
        let prev = null, last = null;
        const [i, ch] = route(inst, 'guide');
        for (const g of segs) {
          const iv = g.ch.iv, cand = [];
          for (const x of [iv[1], iv[3] ?? iv[2]]) for (let m = 50; m <= 67; m++) if (m % 12 === (g.ch.root + x) % 12) cand.push(m);
          const tg = prev ?? 58; let best = cand[0]; for (const m of cand) if (Math.abs(m - tg) < Math.abs(best - tg)) best = m;
          if (last && last.m === best + L.tr && last.s + last.d >= g.s - .01) last.d += g.d;
          else { last = { s: g.s, d: g.d, m: best + L.tr, v: vb, i, ch }; push(last) }
          prev = best;
        }
        break;
      }
      case 'comp': {
        const st = L.style || 'block', lo = 55, [i, ch] = route(inst, 'comp');
        if (st === 'block' || st === 'rolled' || st === 'sparse') {
          let vc = null; const roll = st === 'block' ? 0 : st === 'rolled' ? .3 : .55;
          for (const g of segs) {
            vc = voicing(g.ch, lo, 4, vc);
            vc.forEach((m, k) => push({ s: g.s + k * roll, d: g.d - k * roll, m: m + L.tr, v: vb * (k === vc.length - 1 ? 1 : .82), i, ch }));
            if (st === 'sparse') push({ s: g.s, d: g.d, m: place(g.ch.bass, 41) + L.tr, v: vb * .8, i, ch });
          }
        } else {
          const pat = PAT[st + song.meter]; if (!pat) throw new Error('music: no comp ' + st + song.meter);
          const vcs = new Map(); let prev = null;
          const vOf = g => { if (!vcs.has(g)) { prev = voicing(g.ch, lo, 3, prev); vcs.set(g, prev) } return vcs.get(g) };
          for (let b = 0; b < S.n; b++) for (const [p, d, k] of pat) {
            const s = base + b * spb + p, g = segAt(s), vc = vOf(g), bn = place(g.ch.bass, 41);
            const ext = [bn, ...vc, ...vc.map(x => x + 12)];
            const ms = k === 'C' ? vc : k === 'B' ? [bn] : k === 'F' ? [place(g.ch.root + 7, 41)] : [ext[k % ext.length]];
            const dd = Math.min(d, g.s + g.d - s);
            for (const m of ms) push({ s, d: dd, m: m + L.tr, v: vb * (p % 4 === 0 ? 1 : .8) * (k === 'B' ? 1.05 : 1), i, ch });
          }
        }
        break;
      }
      case 'arp': {
        const st = L.style || 'up8', [i, ch] = route(inst, 'arp');
        for (const g of segs) {
          const tones = arpTones(g.ch, 67, 2), n = tones.length, per = st === 'up16' ? 1 : 2;
          for (let p = 0; p < g.d; p += per) {
            const s = g.s + p; let m;
            if (st === 'twinkle') { const rel = mod(s - base, 4); if (rel !== 2 && R() > .25) continue; m = tones[Math.floor(R() * n)] }
            else { const k = p / per, c = mod(k, 2 * n - 2); m = tones[c < n ? c : 2 * n - 2 - c]; if (st === 'down8') m = tones[n - 1 - (k % n)] }
            push({ s, d: 2, m: m + L.tr, v: vb * (mod(s - base, 4) === 0 ? 1 : .8), i, ch });
          }
        }
        break;
      }
      case 'pad': case 'choir': {
        const [i, ch] = route(inst, 'pad'); let vc = null;
        for (const g of segs) {
          if (g.b === sourBar) continue;
          vc = ln === 'pad' ? voicing(g.ch, 50, 4, vc) : voicing(g.ch, 60, 3, vc);
          for (const m of vc) push({ s: g.s, d: g.d + .4, m: m + L.tr, v: vb, i, ch });
        }
        break;
      }
      case 'clus': {   // choir clusters: root, a semitone, a tritone, a major seventh
        for (const g of segs) { const r = place(g.ch.root, 55); for (const k of [0, 1, 6, 11]) push({ s: g.s, d: g.d, m: r + k, v: vb, i: 'choir', ch: 'choirA' }) }
        break;
      }
      case 'bass': {
        const st = L.style || 'root', lo = 36, [i, ch] = route(inst, 'bass');
        const bn = g => place(g.ch.bass, lo) + L.tr, fifth = g => { const x = place(g.ch.root, lo) + 7; return (x > 50 ? x - 12 : x) + L.tr };
        if (st === 'root') for (const g of segs) push({ s: g.s, d: g.d - .3, m: bn(g), v: vb, i, ch });
        else if (st === 'walk') {
          segs.forEach((g, gi) => {
            const nb = segs[gi + 1], r = bn(g), beats = Math.max(1, Math.round(g.d / 4)), tgt = nb ? bn(nb) : r, seq = [r];
            if (beats >= 4) seq.push(r + g.ch.iv[1], r + 7); else if (beats === 3) seq.push(r + 7);
            if (beats >= 2) { const l = seq[seq.length - 1]; seq.push(gi % 2 ? tgt + (tgt > l ? -1 : 1) : tgt + (tgt > l ? -2 : 2)) }
            seq.forEach((m, k) => push({ s: g.s + k * 4, d: 3.6, m, v: vb * (k === 0 ? 1 : .85), i, ch }));
          });
        } else {
          const pat = BPAT[st + song.meter]; if (!pat) throw new Error('music: no bass ' + st + song.meter);
          for (let b = 0; b < S.n; b++) for (const [p, d, k] of pat) {
            const s = base + b * spb + p, g = segAt(s), kk = g.s === s ? 'R' : k;
            push({ s, d: Math.min(d, g.s + g.d - s), m: kk === 'R' ? bn(g) : kk === 'O' ? bn(g) + 12 : fifth(g), v: vb * (p === 0 ? 1 : .85), i, ch });
          }
        }
        break;
      }
      case 'drums': {
        const st = (L.style || 'soft') + song.meter, pat = DPAT[st]; if (!pat) throw new Error('music: no drums ' + st);
        const fill = FILL[st];
        for (let b = 0; b < S.n; b++) {
          const bs = base + b * spb, isFill = b === S.n - 1 && fill;
          for (const [di, pos, vel, m] of pat) for (const p of pos) { if (isFill && p >= spb / 2) continue; push({ s: bs + p, d: 1, m: m || 0, v: vel * vb * (p % 4 === 0 ? 1 : .85), i: di, ch: 'drums' }) }
          if (isFill) for (const [di, p, vel, m] of fill) push({ s: bs + p, d: 1, m: m || 0, v: vel * vb, i: di, ch: 'drums' });
        }
        if (st === 'pop4' && fi > 0) push({ s: base, d: 1, m: 0, v: .55 * vb, i: 'crash', ch: 'drums' });
        break;
      }
      case 'heart': for (let b = 0; b < S.n; b++) push({ s: base + b * spb, d: 2, m: 0, v: vb, i: 'heart', ch: 'drums' }); break;
      case 'drone': push({ s: base, d: S.n * spb, m: 24 + key, v: vb, i: 'drone', ch: 'fx' }); break;
      case 'crackle': push({ s: base, d: S.n * spb, m: 0, v: vb, i: 'crackle', ch: 'fx' }); break;
      case 'rise': push({ s: base + (S.n - .5) * spb, d: spb / 2, m: 0, v: vb, i: 'rise', ch: 'fx' }); break;
      default: throw new Error('music: no layer ' + ln);
    }
  }
  for (const [type, b, st, len, reps] of o.fx || []) fx.push({ s: base + b * spb + st, type, len, reps });
  if (o.tapestop) fx.push({ s: base + S.n * spb - 8, type: 'tapestop', len: 4, gap: 4 });
  if (o.sour) for (const m of o.sour) push({ s: base + sourBar * spb, d: spb + 2, m: midi(m), v: .62, i: 'choir', ch: 'choirA' });
}

function compile(name) {
  const song = SONGS[name]; prep(song);
  const spb = song.meter * 4, key = pcOf(song.key), ev = [], fx = [], secs = [], seed = hashStr(name);
  let base = 0;
  song.form.forEach((F, fi) => {
    const [sn, arr, ...more] = F, o = {};
    for (const x of more) typeof x === 'string' ? (o[x] = true) : Object.assign(o, x);
    const S = song.S[sn];
    gen({ song, S, Ls: parseArr(arr + ' ' + (song.all || '')), o, base, ev, fx, R: rng(seed + fi * 7919), spb, key, fi });
    secs.push({ s: base, len: S.n * spb, name: sn, o });
    base += S.n * spb;
  });
  const N = base, slow = new Float32Array(N).fill(1), cents = new Float32Array(N);
  for (const sc of secs) {
    const o = sc.o;
    for (let k = 0; k < sc.len; k++) {
      const x = Math.pow(k / sc.len, o.curve || 1), p = sc.s + k;
      if (o.slow) slow[p] = o.slow[0] + (o.slow[1] - o.slow[0]) * x;
      if (o.wob) slow[p] *= 1 + o.wob * Math.sin(p * .23) * Math.sin(p * .041 + 1);
      if (o.cents) cents[p] = o.cents[0] + (o.cents[1] - o.cents[0]) * x;
    }
  }
  for (const e of ev) if (!I[e.i]) throw new Error('music: no instrument ' + e.i);
  ev.sort((a, b) => a.s - b.s); fx.sort((a, b) => a.s - b.s);
  const loopStep = secs[song.loop ?? 1].s, li = ev.findIndex(e => e.s >= loopStep), lf = fx.findIndex(e => e.s >= loopStep);
  return { song, name, ev, fx, len: N, spb, key, slow, cents, secs, loopStep, loopI: li < 0 ? ev.length : li, loopF: lf < 0 ? fx.length : lf, seed };
}
const COMPILED = {};
const compiled = n => COMPILED[n] || (COMPILED[n] = compile(n));

/* ================= instruments ================= */
// loudness of each instrument at velocity 1
const K = { piano: .9, oldpiano: .78, harp: .88, nylon: .75, pizz: 1, upright: 1, musicbox: .42, celesta: .39, glock: .34, bells: .39, kalimba: .44, marimba: .6, vibes: .31, strings: .13, choir: .19, violin: .19, cello: .22, flute: .21, ocarina: .2, epiano: .26, softbass: .12, kick: .45, snare: .4, rim: .25, tick: .16, hat: .1, shaker: .16, brush: .18, tom: .35, crash: .06, heart: .9, drone: .18, crackle: .35, rise: .12, click: .2 };
// struck bars and tines: [ratio, amplitude, ring time]
const MODAL = {
  musicbox: { len: 2.8, click: .15, parts: [[1, 1, 1.6], [2.004, .1, .6], [5.43, .22, .13], [10.6, .07, .05], [16.3, .03, .03]] },
  celesta: { len: 2.4, click: .05, parts: [[1, 1, 1.15], [2, .16, .4], [3.01, .05, .25], [4.08, .09, .14]] },
  glock: { len: 2.6, click: .06, parts: [[1, 1, 1.8], [2.76, .3, .45], [5.4, .13, .16], [8.93, .05, .07]] },
  bells: { len: 4, click: .03, parts: [[.5, .25, 2.6], [1, 1, 2.2], [1.0035, .5, 2], [1.19, .3, 1.4], [1.5, .2, 1.1], [2, .35, .9], [2.51, .12, .5], [3, .08, .4]] },
  kalimba: { len: 1.6, click: .1, parts: [[1, 1, .75], [2, .07, .25], [6.2, .17, .08]] },
  marimba: { len: 1.2, click: .12, parts: [[1, 1, .42], [3.93, .3, .07], [9.2, .07, .02]] },
  vibes: { len: 3, click: .03, parts: [[1, 1, 2.2], [4, .18, .45], [10, .04, .1]] },
};
// plucked strings (Karplus-Strong)
const KSP = {
  harp: { len: 3.4, t60: [6, 1.2], bright: .55, pos: .2 },
  nylon: { len: 2.4, t60: [3.5, .8], bright: .38, pos: .14, damp: .25 },
  pizz: { len: 1, t60: [.8, .35], bright: .45, pos: .22 },
  upright: { len: 2, t60: [2.2, 1.2], bright: .22, pos: .18, damp: .08, lp: 1500 },
};
function norm(d, peak) { let p = 0; for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i])); if (p > 0) { const k = peak / p; for (let i = 0; i < d.length; i++) d[i] *= k } }
function edges(d, sr, att, fade) { const a = Math.floor(sr * att); for (let i = 0; i < a; i++) d[i] *= i / a; const f = Math.floor(sr * fade); for (let i = 0; i < f; i++) d[d.length - 1 - i] *= i / f }
function toBuf(E, d) { const b = E.ac.createBuffer(1, d.length, E.sr); b.copyToChannel ? b.copyToChannel(d, 0) : b.getChannelData(0).set(d); return b }
function ring(d, sr, f, amp, tau) {   // one decaying sine partial, by rotation (fast)
  if (f > sr * .42 || amp <= 0) return;
  const w = 2 * Math.PI * f / sr, cw = Math.cos(w), sw = Math.sin(w), k = Math.exp(-1 / (tau * sr)), L = Math.min(d.length, Math.ceil(tau * sr * 7));
  let x = 1, y = 0, a = amp;
  for (let i = 0; i < L; i++) { d[i] += a * y; const nx = x * cw - y * sw; y = x * sw + y * cw; x = nx; a *= k }
}
function modalBuf(E, kind, m) {
  const mm = Math.round(m / 3) * 3, key = kind + mm, rate = Math.pow(2, (m - mm) / 12);
  let b = E.cache.get(key); if (b) return [b, rate];
  const P = MODAL[kind], sr = E.sr, f0 = hz(mm), ts = clamp(Math.pow(440 / f0, .45), .35, 1.6);
  const d = new Float32Array(Math.floor(sr * P.len * clamp(Math.pow(440 / f0, .3), .5, 1.3)));
  for (const [r, a, tau] of P.parts) ring(d, sr, f0 * r, a, tau * ts);
  if (P.click) { const R = rng(mm * 31 + 7), n = Math.floor(sr * .006); let lp = 0; for (let i = 0; i < n; i++) { lp += .35 * ((R() * 2 - 1) - lp); d[i] += lp * P.click * (1 - i / n) } }
  edges(d, sr, .0015, .05); norm(d, .5);
  b = toBuf(E, d); E.cache.set(key, b); return [b, rate];
}
function pianoBuf(E, m, old) {
  const mm = Math.round(m / 2) * 2, key = (old ? 'po' : 'p') + mm, rate = Math.pow(2, (m - mm) / 12);
  let b = E.cache.get(key); if (b) return [b, rate];
  const sr = E.sr, f0 = hz(mm), len = clamp(5.2 - (mm - 40) * .06, 1.8, 6), d = new Float32Array(Math.floor(sr * len));
  const B = .0003 * Math.pow(2, (mm - 60) / 18), T1 = clamp(3.2 * Math.pow(2, -(mm - 60) / 20), .6, 7), det = old ? .0035 : .0007;
  for (let k = 1; k <= 24; k++) {
    const fk = k * f0 * Math.sqrt(1 + B * k * k); if (fk > Math.min(sr * .42, 11000)) break;
    const a = Math.pow(k, -1.05) * (.25 + .75 * Math.abs(Math.sin(Math.PI * k * .13))) * (old ? Math.pow(k, -.3) : 1);
    const tau = T1 / (1 + .3 * (k - 1) * Math.sqrt(f0 / 260));
    ring(d, sr, fk * (1 - det), a * .62, tau * .32);   // two strings: one dies fast, one sings on (the piano's double decay)
    ring(d, sr, fk * (1 + det), a * .38, tau);
  }
  const R = rng(mm * 13 + (old ? 5 : 1)), n = Math.floor(sr * .005); let lp = 0;   // hammer
  for (let i = 0; i < n; i++) { lp += .5 * ((R() * 2 - 1) - lp); d[i] += lp * .25 * (1 - i / n) }
  edges(d, sr, .001, .08); norm(d, .5);
  b = toBuf(E, d); E.cache.set(key, b); return [b, rate];
}
function ksBuf(E, kind, m) {
  const mm = Math.round(m / 2) * 2, key = kind + mm, rate = Math.pow(2, (m - mm) / 12);
  let b = E.cache.get(key); if (b) return [b, rate];
  const P = KSP[kind], sr = E.sr, f0 = hz(mm), d = new Float32Array(Math.floor(sr * P.len));
  const per = sr / f0, N = Math.max(2, Math.floor(per - .5 - .001)), D = per - .5 - N, C = (1 - D) / (1 + D);
  const t60 = P.t60[0] * Math.pow(P.t60[1] / P.t60[0], clamp((mm - 36) / 60, 0, 1)), rho = Math.pow(.001, 1 / (t60 * f0));
  const R = rng(mm * 7 + kind.length), buf = new Float64Array(N), pos = Math.max(1, Math.round(N * P.pos));
  let lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { const tri = i < pos ? i / pos : (N - i) / Math.max(1, N - pos); lp += P.bright * ((tri * .8 + (R() * 2 - 1) * .45) - lp); buf[i] = lp; mean += lp }
  mean /= N; for (let i = 0; i < N; i++) buf[i] -= mean;
  let idx = 0, prev = 0, ax = 0, ay = 0;
  for (let i = 0; i < d.length; i++) {
    const cur = buf[idx]; d[i] = cur;
    const y = rho * .5 * (cur + prev); prev = cur;
    const out = C * y + ax - C * ay; ax = y; ay = out;
    buf[idx] = out; idx = idx + 1 === N ? 0 : idx + 1;
  }
  let x1 = 0, y1 = 0; for (let i = 0; i < d.length; i++) { const y = d[i] - x1 + .995 * y1; x1 = d[i]; d[i] = y1 = y }
  edges(d, sr, .0008, .06); norm(d, .5);
  b = toBuf(E, d); E.cache.set(key, b); return [b, rate];
}
function crackleBuf(E) {
  let b = E.cache.get('crackle'); if (b) return b;
  const sr = E.sr, d = new Float32Array(sr * 4), R = rng(99); let hiss = 0, pop = 0;
  for (let i = 0; i < d.length; i++) { hiss += .2 * ((R() * 2 - 1) - hiss); if (R() < 14 / sr) pop = (R() < .5 ? -1 : 1) * Math.pow(R(), 2.5); d[i] = hiss * .03 + pop; pop *= .72 }
  b = toBuf(E, d); E.cache.set('crackle', b); return b;
}

// voice plumbing
function V(E, ch) { return { st: E.S.strip(ch), n: [], vib: [] } }
function fin(v, src) { src.onended = () => { for (const p of v.vib) try { v.st.vib.disconnect(p) } catch (e) {} for (const n of v.n) try { n.disconnect() } catch (e) {} } }
function bend(p, o, t, base = 0) { const c = base + (o.cents || 0); p.setValueAtTime(c, t); if (o.slide) p.linearRampToValueAtTime(c + o.slide, t + Math.max(.05, o.dur)) }
function G(E, v, val) { const g = E.ac.createGain(); g.gain.value = val; v && v.n.push(g); return g }
function bq(E, v, type, f, q) { const b = E.ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; v && v.n.push(b); return b }
function osc(E, v, type, f, t, end) { const o = E.ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); o.stop(end); v.n.push(o); return o }
function vibr(v, o) { if (v.st.vib) { v.st.vib.connect(o.detune); v.vib.push(o.detune) } }
function nz(E, v, t, dur) { const s = E.ac.createBufferSource(); s.buffer = E.NOISE; s.start(t, Math.random() * 1.4); s.stop(t + dur + .02); v.n.push(s); return s }
function env(E, v, t, att, peak, dec) { const g = G(E, v, 0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.setTargetAtTime(0, t + att, dec / 4); return g }
function bufSrc(E, v, buf, rate, o) {
  const s = E.ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
  if (s.detune) bend(s.detune, o, o.t); else s.playbackRate.value = rate * Math.pow(2, (o.cents || 0) / 1200);
  s.start(o.t); v.n.push(s); return s;
}
function panned(E, v, x, pan) { if (!pan) return x; const p = E.ac.createStereoPanner(); p.pan.value = pan; v.n.push(p); x.connect(p); return p }

const I = {};
for (const kind of Object.keys(MODAL)) I[kind] = (E, o) => {
  const [buf, rate] = modalBuf(E, kind, o.m), v = V(E, o.ch), s = bufSrc(E, v, buf, rate, o), g = G(E, v, K[kind] * Math.pow(clamp(o.v, 0, 1.3), 1.25));
  s.connect(g); panned(E, v, g, o.pan).connect(v.st.in); s.stop(o.t + buf.duration / rate + .01); fin(v, s);
};
for (const kind of Object.keys(KSP)) I[kind] = (E, o) => {
  const P = KSP[kind], [buf, rate] = ksBuf(E, kind, o.m), v = V(E, o.ch), s = bufSrc(E, v, buf, rate, o), peak = K[kind] * Math.pow(clamp(o.v, 0, 1.3), 1.2), g = G(E, v, peak);
  let x = s; if (P.lp) { const f = bq(E, v, 'lowpass', P.lp, .5); s.connect(f); x = f }
  x.connect(g); g.connect(v.st.in);
  let stop = o.t + buf.duration / rate;
  if (P.damp) { const end = o.t + Math.max(o.dur, .1); g.gain.setValueAtTime(peak, end); g.gain.setTargetAtTime(0, end, P.damp / 3); stop = Math.min(stop, end + P.damp * 2) }
  s.stop(stop); fin(v, s);
};
function pianoVoice(E, o, old) {
  const [buf, rate] = pianoBuf(E, o.m, old), vel = clamp(o.v, .05, 1.3), f0 = hz(o.m), v = V(E, o.ch);
  if (old) o = Object.assign({}, o, { cents: (o.cents || 0) + Math.sin(o.m * 12.9898 + o.t * 3.1) * 13 });   // out of tune, a different amount every note
  const s = bufSrc(E, v, buf, rate, o), f = bq(E, v, 'lowpass', Math.min(16000, f0 * (1.5 + 9 * vel * vel) + 500) * (old ? .5 : 1), .4);
  const peak = K[old ? 'oldpiano' : 'piano'] * Math.pow(vel, 1.4), g = G(E, v, peak), rel = o.t + Math.max(o.dur, .12);
  g.gain.setValueAtTime(peak, rel); g.gain.setTargetAtTime(0, rel, .09);
  s.connect(f); f.connect(g); panned(E, v, g, o.pan).connect(v.st.in);
  s.stop(Math.min(o.t + buf.duration / rate, rel + .6)); fin(v, s);
}
I.piano = (E, o) => pianoVoice(E, o, false);
I.oldpiano = (E, o) => pianoVoice(E, o, true);
// held voices: parts are [wave, ratio, amp, cents]
function held(E, o, parts, att, rel, peak, opt = {}) {
  const v = V(E, o.ch), t = o.t, dur = Math.max(.08, o.dur), f = hz(o.m), end = t + dur + rel, g = G(E, v, 0);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.setValueAtTime(peak, t + Math.max(att, dur)); g.gain.linearRampToValueAtTime(0, end);
  let last, x = g;
  for (const [type, ratio, amp, dc] of parts) { const os = osc(E, v, type, f * ratio, t, end + .05); bend(os.detune, o, t, dc); vibr(v, os); if (amp === 1) os.connect(g); else os.connect(G(E, v, amp)).connect(g); last = os }
  if (opt.lp) { const fl = bq(E, v, 'lowpass', opt.lp, .6); g.connect(fl); x = fl }
  panned(E, v, x, opt.pan || o.pan).connect(v.st.in);
  if (opt.breath) { const b = nz(E, v, t, .35), bp = bq(E, v, 'bandpass', Math.min(9000, f * 2), 1.2), bg = env(E, v, t, .02, peak * opt.breath, .2); b.connect(bp).connect(bg).connect(v.st.in) }
  fin(v, last);
}
const sp = m => (mod(m * 7, 5) - 2) * .18;   // spread a section across the stereo field
I.strings = (E, o) => held(E, o, [['sawtooth', 1, 1, -8], ['sawtooth', 1, 1, 7]], Math.min(.5, .1 + o.dur * .25), .8, K.strings * o.v, { pan: sp(o.m) });
I.choir = (E, o) => held(E, o, [['sawtooth', 1, 1, -10], ['sawtooth', 1, 1, 9], ['triangle', 2, .25, 0]], .45, 1.1, K.choir * o.v, { pan: sp(o.m) * .8 });
I.violin = (E, o) => held(E, o, [['sawtooth', 1, 1, -4], ['sawtooth', 1, 1, 4]], .07, .3, K.violin * o.v, { lp: 3600 });
I.cello = (E, o) => held(E, o, [['sawtooth', 1, 1, -4], ['sawtooth', 1, 1, 4]], .12, .35, K.cello * o.v, { lp: 1900 });
I.flute = (E, o) => held(E, o, [['sine', 1, 1, 0], ['triangle', 2, .06, 0], ['sine', 3, .03, 0]], .05, .15, K.flute * o.v, { breath: .25 });
I.ocarina = (E, o) => held(E, o, [['sine', 1, 1, 0], ['sine', 2, .04, 0], ['sine', 3, .05, 0]], .03, .12, K.ocarina * o.v, { breath: .12 });
I.softbass = (E, o) => held(E, o, [['sine', 1, 1, 0], ['triangle', 1, .3, 0]], .012, .12, K.softbass * o.v, { lp: 650 });
I.epiano = (E, o) => {
  const v = V(E, o.ch), t = o.t, f = hz(o.m), dur = Math.max(.1, o.dur), end = t + dur + .8, peak = K.epiano * o.v;
  const c = osc(E, v, 'sine', f, t, end), m = osc(E, v, 'sine', f, t, end), mg = G(E, v, 0);
  mg.gain.setValueAtTime(f * (.25 + o.v), t); mg.gain.exponentialRampToValueAtTime(f * .08, t + .7);
  bend(c.detune, o, t); bend(m.detune, o, t); m.connect(mg).connect(c.frequency);
  const g = G(E, v, 0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .004); g.gain.setTargetAtTime(peak * .45, t + .004, .35); g.gain.setTargetAtTime(0, t + dur, .12);
  c.connect(g); g.connect(v.st.in); fin(v, c);
};
// drums
I.kick = (E, o) => {
  const v = V(E, 'drums'), t = o.t, x = osc(E, v, 'sine', 150, t, t + .45); x.frequency.setValueAtTime(150, t); x.frequency.exponentialRampToValueAtTime(46, t + .12);
  x.connect(env(E, v, t, .002, K.kick * o.v, .32)).connect(v.st.in);
  nz(E, v, t, .012).connect(bq(E, v, 'highpass', 2500, .7)).connect(env(E, v, t, .001, K.kick * o.v * .12, .008)).connect(v.st.in); fin(v, x);
};
I.snare = (E, o) => {
  const v = V(E, 'drums'), t = o.t, n = nz(E, v, t, .25); n.connect(bq(E, v, 'bandpass', 1900, .9)).connect(env(E, v, t, .002, K.snare * o.v, .16)).connect(v.st.in);
  osc(E, v, 'triangle', 190, t, t + .12).connect(env(E, v, t, .001, K.snare * o.v * .5, .07)).connect(v.st.in); fin(v, n);
};
I.rim = (E, o) => { const v = V(E, 'drums'), t = o.t, x = osc(E, v, 'triangle', 830, t, t + .06); x.connect(env(E, v, t, .001, K.rim * o.v, .03)).connect(v.st.in); nz(E, v, t, .03).connect(bq(E, v, 'bandpass', 2500, 2)).connect(env(E, v, t, .001, K.rim * o.v * .6, .02)).connect(v.st.in); fin(v, x) };
I.tick = (E, o) => { const v = V(E, 'drums'), t = o.t, f = o.m ? 1450 : 1950, x = osc(E, v, 'sine', f, t, t + .06); x.connect(env(E, v, t, .001, K.tick * o.v, .035)).connect(panned(E, v, G(E, v, 1), -.15)).connect(v.st.in); osc(E, v, 'sine', f * 2.7, t, t + .03).connect(env(E, v, t, .001, K.tick * o.v * .3, .015)).connect(v.st.in); fin(v, x) };
I.hat = (E, o) => { const v = V(E, 'drums'), t = o.t, d = o.m ? .16 : .045, n = nz(E, v, t, d * 2); panned(E, v, n.connect(bq(E, v, 'highpass', 7600, .7)).connect(env(E, v, t, .001, K.hat * o.v, d)), .25).connect(v.st.in); fin(v, n) };
I.shaker = (E, o) => { const v = V(E, 'drums'), t = o.t, n = nz(E, v, t, .14); panned(E, v, n.connect(bq(E, v, 'bandpass', 5400, 1.3)).connect(env(E, v, t, .014, K.shaker * o.v, .07)), -.3).connect(v.st.in); fin(v, n) };
I.brush = (E, o) => { const v = V(E, 'drums'), t = o.t, n = nz(E, v, t, .35); n.connect(bq(E, v, 'bandpass', 3000, .55)).connect(env(E, v, t, .035, K.brush * o.v, .2)).connect(v.st.in); fin(v, n) };
I.tom = (E, o) => { const v = V(E, 'drums'), t = o.t, f = o.m ? 165 : 120, x = osc(E, v, 'sine', f, t, t + .4); x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(f * .65, t + .2); x.connect(env(E, v, t, .002, K.tom * o.v, .3)).connect(v.st.in); fin(v, x) };
I.crash = (E, o) => { const v = V(E, 'drums'), t = o.t, n = nz(E, v, t, 2); n.connect(bq(E, v, 'highpass', 4500, .5)).connect(env(E, v, t, .002, K.crash * o.v, 1.8)).connect(v.st.in); fin(v, n) };
I.heart = (E, o) => {
  const v = V(E, 'drums'), t = o.t; let last;
  for (const [dt, a] of [[0, 1], [.23, .7]]) { const x = osc(E, v, 'sine', 70, t + dt, t + dt + .35); x.frequency.setValueAtTime(70, t + dt); x.frequency.exponentialRampToValueAtTime(38, t + dt + .12); x.connect(env(E, v, t + dt, .005, K.heart * o.v * a, .16)).connect(v.st.in); last = x }
  fin(v, last);
};
I.rise = (E, o) => { const v = V(E, 'fx'), t = o.t, d = Math.max(.2, o.dur), n = nz(E, v, t, d), f = bq(E, v, 'bandpass', 300, 1.5), g = G(E, v, 0); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(K.rise * o.v, t + d); g.gain.setTargetAtTime(0, t + d, .02); n.connect(f).connect(g).connect(v.st.in); fin(v, n) };
I.drone = (E, o) => {   // a low hum with a slow beat in it
  const v = V(E, 'fx'), t = o.t, d = Math.max(4, o.dur), f = hz(o.m), g = G(E, v, 0), pk = K.drone * o.v; let last;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + 2.5); g.gain.setValueAtTime(pk, t + d - .5); g.gain.linearRampToValueAtTime(0, t + d + 2);
  for (const [r, a] of [[1, 1], [Math.pow(2, 1 / 12), .8], [2, .45], [2 * Math.pow(2, 1 / 12), .3], [3, .12]]) { const x = osc(E, v, 'sine', f * r, t, t + d + 2.1); x.connect(G(E, v, a)).connect(g); last = x }
  g.connect(v.st.in); fin(v, last);
};
I.crackle = (E, o) => {
  const v = V(E, 'fx'), t = o.t, d = Math.max(1, o.dur), s = E.ac.createBufferSource(); s.buffer = crackleBuf(E); s.loop = true; s.start(t, Math.random() * 3); s.stop(t + d + .6); v.n.push(s);
  const g = G(E, v, 0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(K.crackle * o.v, t + .4); g.gain.setValueAtTime(K.crackle * o.v, t + d); g.gain.linearRampToValueAtTime(0, t + d + .5);
  s.connect(bq(E, v, 'highpass', 900, .5)).connect(g).connect(v.st.in); fin(v, s);
};
// a record click, after the tape (so it is not repeated by a skip)
I.click = (E, t, a) => { const v = { n: [] }, n = nz(E, v, t, .02); n.connect(bq(E, v, 'highpass', 1800, .7)).connect(env(E, v, t, .0005, K.click * a, .006)).connect(E.cut); n.onended = () => v.n.forEach(x => x.disconnect()) };

/* ================= engine ================= */
const BASE = .02;   // the tape always runs 20ms behind, so it can be stretched in both directions
const CHD = {
  lead: { pan: 0, rev: .24, dly: .12, vib: [5.3, 9] },
  counter: { pan: -.3, rev: .3, dly: .05, vib: [5, 8] },
  guide: { pan: -.2, rev: .32, lp: 3200, vib: [4.7, 10] },
  echo: { pan: .34, rev: .38, dly: .2 },
  comp: { pan: .12, rev: .22 },
  arp: { pan: .4, rev: .34, dly: .16 },
  pad: { pan: 0, rev: .5, lp: 2600, vib: [4.6, 7] },
  choirO: { pan: -.08, rev: .65, vib: [4.8, 14], formant: [[330, 5, 1], [820, 7, .45], [2700, 9, .1]], fg: 2.55 },
  choirA: { pan: .08, rev: .65, vib: [5.1, 16], formant: [[780, 5, 1], [1160, 6, .6], [2850, 9, .18]] },
  bass: { pan: 0, rev: .05 },
  drums: { pan: 0, rev: .12 },
  fx: { pan: 0, rev: .4 },
};
function impulse(ac, sec) {
  const sr = ac.sampleRate, n = Math.floor(sr * sec), b = ac.createBuffer(2, n, sr), R = rng(7), pre = Math.floor(sr * .012);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = pre; i < n; i++) { const t = (i - pre) / sr, a = .55 - .45 * Math.min(1, t / sec * 1.4); lp += a * ((R() * 2 - 1) - lp); d[i] = lp * Math.exp(-6.9 * t / sec) * (t < .004 ? t / .004 : 1) }
    for (const [ms, g] of [[9, .5], [17, .35], [23, .3], [31, .22], [41, .18], [53, .12]]) d[pre + Math.floor((ms + (c ? 3 : 0)) * sr / 1000)] += g * (R() < .5 ? -1 : 1);
  }
  return b;
}
function Engine(ac, dest) {
  const E = { ac, sr: ac.sampleRate, cache: new Map(), log: [], S: null, live: !(typeof OfflineAudioContext !== 'undefined' && ac instanceof OfflineAudioContext) };
  const g = v => { const n = ac.createGain(); n.gain.value = v; return n };
  // mix -> tape -> tape filter -> dip -> cut -> lowpass -> song level -> compressor -> limiter -> out
  E.mix = g(.4); E.tape = ac.createDelay(8); E.tape.delayTime.value = BASE;
  E.tlp = bq(E, null, 'lowpass', 20000, .7); E.dip = g(1); E.cut = g(1); E.lp = bq(E, null, 'lowpass', 20000, .5); E.songG = g(1);
  E.comp = ac.createDynamicsCompressor(); E.comp.threshold.value = -14; E.comp.knee.value = 12; E.comp.ratio.value = 3; E.comp.attack.value = .008; E.comp.release.value = .3;
  E.lim = ac.createDynamicsCompressor(); E.lim.threshold.value = -4; E.lim.knee.value = 0; E.lim.ratio.value = 20; E.lim.attack.value = .001; E.lim.release.value = .12;
  E.out = g(1);
  E.mix.connect(E.tape); E.tape.connect(E.tlp); E.tlp.connect(E.dip); E.dip.connect(E.cut); E.cut.connect(E.lp); E.lp.connect(E.songG); E.songG.connect(E.comp); E.comp.connect(E.lim); E.lim.connect(E.out); E.out.connect(dest);
  // wow and flutter on the tape, only when it is worn out
  E.wow = g(0); const w1 = ac.createOscillator(), w2 = ac.createOscillator(); w1.frequency.value = .43; w2.frequency.value = 5.7; w1.connect(E.wow); w2.connect(g(.12)).connect(E.wow); E.wow.connect(E.tape.delayTime); w1.start(); w2.start();
  // reverb and a soft echo
  E.revIn = g(1); E.rev = ac.createConvolver(); E.rev.buffer = impulse(ac, 2.6); E.revIn.connect(bq(E, null, 'highpass', 180, .5)).connect(E.rev).connect(g(.55)).connect(E.mix);
  E.dlyIn = g(1); E.dly = ac.createDelay(2); E.dly.delayTime.value = .4; const fb = g(.32), dlp = bq(E, null, 'lowpass', 2600, .5), dout = g(.45);
  E.dlyIn.connect(E.dly); E.dly.connect(dlp); dlp.connect(fb); fb.connect(E.dly); dlp.connect(dout); dout.connect(E.mix); dout.connect(E.revIn);
  E.NOISE = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); { const d = E.NOISE.getChannelData(0), R = rng(3); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1 }

  // a session = one play() of one song: its own channel strips, so stopping it is one fade
  function session() {
    const S = { dry: g(1), rev: g(1), dly: g(1), st: {}, osc: [] };
    S.dry.connect(E.mix); S.rev.connect(E.revIn); S.dly.connect(E.dlyIn);
    S.strip = name => S.st[name] || (S.st[name] = strip(S, name));
    return S;
  }
  function strip(S, name) {
    const d = CHD[name], inp = g(E.only && !E.only.includes(name) ? 0 : 1); let x = inp;
    if (d.lp) { const f = bq(E, null, 'lowpass', d.lp, .5); x.connect(f); x = f }
    if (d.formant) { const sum = g(d.fg || 1.9); for (const [fr, q, gg] of d.formant) x.connect(bq(E, null, 'bandpass', fr, q)).connect(g(gg)).connect(sum); x = sum }
    const p = ac.createStereoPanner(); p.pan.value = d.pan; x.connect(p); p.connect(S.dry);
    if (d.rev) p.connect(g(d.rev)).connect(S.rev);
    if (d.dly) p.connect(g(d.dly)).connect(S.dly);
    const st = { in: inp, vib: null };
    if (d.vib) { const o = ac.createOscillator(); o.frequency.value = d.vib[0]; st.vib = g(d.vib[1]); o.connect(st.vib); o.start(); S.osc.push(o) }
    return st;
  }

  const P = E.P = { S: null, name: '', c: 0, gc: 0, pos: 0, t: 0, i: 0, f: 0, pass: 0, R: rng(1), iv: null, tok: 0 };
  E.reset = (t = ac.currentTime) => { for (const [p, v] of [[E.tape.delayTime, BASE], [E.tlp.frequency, 20000], [E.dip.gain, 1], [E.cut.gain, 1]]) { p.cancelScheduledValues(t); p.setValueAtTime(v, t) } };
  E.play = (name, c = 0, at) => {
    if (!SONGS[name]) return;
    if (P.name === name && P.S) return E.setC(c);
    E.stop(.35);
    const S = compiled(name), t0 = at ?? ac.currentTime;
    E.S = session(); E.reset(t0);
    Object.assign(P, { S, name, pos: 0, i: 0, f: 0, pass: 0, R: rng(S.seed ^ 0x9e37), tok: P.tok + 1 });
    E.songG.gain.setValueAtTime(S.song.gain || 1, t0);
    E.dly.delayTime.setValueAtTime(Math.min(1.5, 45 / S.song.bpm), t0);
    E.setC(c);
    warm(S, S.spb * 2);
    P.t = (at ?? ac.currentTime) + .06;
    if (E.live) { queueWarm(S); P.iv = setInterval(() => E.pump(ac.currentTime + (document.hidden ? 1.6 : .3)), 25); E.pump(ac.currentTime + .3) }
  };
  E.stop = (fade = .12) => {
    clearInterval(P.iv); P.iv = null; P.S = null; P.name = '';
    const S = E.S; E.S = null; if (!S) return;
    const t = ac.currentTime;
    for (const n of [S.dry, S.rev, S.dly]) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(0, t + fade) }
    if (E.live) setTimeout(() => { for (const o of S.osc) try { o.stop() } catch (e) {} for (const n of [S.dry, S.rev, S.dly]) try { n.disconnect() } catch (e) {} }, (fade + 1.5) * 1000);
  };
  E.setC = c => {
    P.c = c;
    const song = P.S && P.S.song, base = (song && song.cBase) || 0, tape = (song && song.tape) || {};
    const gc = P.gc = clamp(base ? (c - base) / (1 - base) : c, 0, 1), t = ac.currentTime;
    E.lp.frequency.setTargetAtTime(Math.min(tape.lp || 20000, gc > .02 ? 17000 * Math.pow(.16, gc) : 20000), t, .5);
    E.wowLvl = Math.max(tape.wow || 0, gc >= .3 ? gc * .0026 : 0); E.wow.gain.setTargetAtTime(E.wowLvl, t, .5);
  };
  E.duck = (v, s = .4) => E.out.gain.setTargetAtTime(v, ac.currentTime, s);

  // tape tricks
  E.silence = (t, len) => { const c = E.cut.gain; c.setTargetAtTime(0, t, .003); c.setTargetAtTime(1, t + len, .004); E.log.push({ type: 'silence', t, len }) };
  E.skipAt = (t0, L, n) => {   // a stuck record: the last L seconds play n more times, then it jumps back to now
    const p = E.tape.delayTime, d = E.dip.gain, w = E.wow.gain;
    p.cancelScheduledValues(t0); p.setValueAtTime(BASE, t0);
    w.cancelScheduledValues(t0); w.setValueAtTime(0, t0); w.setValueAtTime(E.wowLvl || 0, t0 + (n + 1) * L);   // the needle is stuck: no wow, every repeat the same
    for (let k = 1; k <= n + 1; k++) {
      const tj = t0 + k * L; p.setValueAtTime(k <= n ? BASE + k * L : BASE, tj);
      d.setValueAtTime(1, tj - .006); d.linearRampToValueAtTime(.08, tj - .0005); d.linearRampToValueAtTime(1, tj + .006);
      I.click(E, tj, k <= n ? .5 : 1);
    }
    E.log.push({ type: 'skip', t: t0, len: L, n });
  };
  E.diveAt = (t, T, gap, final) => {   // tape stop: the delay grows as t^2, so pitch and speed fall to zero together
    const p = E.tape.delayTime, n = 64, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * T; curve[i] = BASE + x * x / (2 * T) }
    p.cancelScheduledValues(t - .002); p.setValueAtTime(BASE, t - .002);
    try { p.setValueCurveAtTime(curve, t, T) } catch (e) { p.linearRampToValueAtTime(BASE + T / 2, t + T) }
    const f = E.tlp.frequency; f.cancelScheduledValues(t - .002); f.setValueAtTime(20000, t - .002); f.exponentialRampToValueAtTime(260, t + T);
    E.cut.gain.setTargetAtTime(0, t + T * .72, T * .09);
    if (!final) { const r = t + T + gap; p.setValueAtTime(BASE, r); f.setValueAtTime(20000, r); E.cut.gain.setTargetAtTime(1, r, .004) }
    E.log.push({ type: 'tapestop', t, len: T, gap });
  };
  E.tapeStop = (T = 1.1) => {
    if (!P.S) return;
    const tok = P.tok; E.diveAt(ac.currentTime + .01, T, 0, true);
    if (E.live) setTimeout(() => { if (P.tok !== tok) return; E.stop(.02); E.reset() }, (T + .15) * 1000);
  };
  E.skip = (n = 6) => { if (!P.S) return; E.skipAt(ac.currentTime + .03, 30 / P.S.song.bpm * P.S.slow[P.pos], clamp(n, 1, 12)) };

  // buffers are made ahead of time so the scheduler never stalls
  function warmEv(e) { const k = e.i; if (MODAL[k]) modalBuf(E, k, e.m); else if (KSP[k]) ksBuf(E, k, e.m); else if (k === 'piano' || k === 'oldpiano') pianoBuf(E, e.m, k === 'oldpiano') }
  function warm(S, upTo) { for (const e of S.ev) { if (e.s > upTo) break; warmEv(e) } }
  function queueWarm(S) { let i = 0; const tok = P.tok; const go = () => { if (P.tok !== tok) return; const t0 = performance.now(); while (i < S.ev.length && performance.now() - t0 < 8) warmEv(S.ev[i++]); if (i < S.ev.length) setTimeout(go, 16) }; setTimeout(go, 40) }

  // the scheduler: walks the song one 16th at a time, up to `until`
  E.pump = until => {
    const S = P.S; if (!S) return;
    if (E.live && P.t < ac.currentTime - .05) P.t = ac.currentTime + .03;   // we fell behind (tab asleep): skip ahead, don't flood
    while (P.S && P.t < until) {
      const pos = P.pos, song = S.song, gc = P.gc;
      const sd = 15 / song.bpm * S.slow[pos] * (1 + Math.max(0, gc - .8) * 1.1 + (gc >= .6 ? Math.sin(pos * .29 + P.pass) * .05 * gc : 0));
      if (pos % S.spb === 0) barHook(S, pos, sd);
      const sw = song.swing && pos % 4 === 2 ? song.swing * sd * .67 : 0;
      while (P.i < S.ev.length && S.ev[P.i].s < pos + 1) { const e = S.ev[P.i++]; fire(S, e, P.t + (e.s - pos) * sd + (e.s === pos ? sw : 0), sd) }
      while (P.f < S.fx.length && S.fx[P.f].s < pos + 1) { const x = S.fx[P.f++]; doFx(x, P.t + (x.s - pos) * sd, sd) }
      P.t += sd; P.pos++;
      if (P.pos >= S.len) { P.pos = S.loopStep; P.i = S.loopI; P.f = S.loopF; P.pass++; P.R = rng(S.seed + P.pass * 7919) }
    }
  };
  function fire(S, e, t, sd) {
    const gc = P.gc, R = P.R, ch = e.ch, si = Math.min(S.len - 1, Math.floor(e.s));
    let m = e.m, v = e.v, dur = e.d * sd, cents = S.cents[si];
    const slide = S.cents[Math.min(S.len - 1, Math.floor(e.s + e.d))] - cents;
    if (gc > 0 && ch !== 'fx') {   // generic wrongness, for scenes that ask for it (c)
      if (ch === 'drums' && gc >= .45 && e.i !== 'heart') return;
      if ((ch === 'arp' || ch === 'echo') && gc >= .7) return;
      if (ch !== 'drums') {
        if (!S.song.minor && gc >= .45) m = minorize(m, S.key, false);
        if (ch === 'lead') {
          if (gc >= .85) m -= 12;
          if (gc >= .5 && R() < gc * .1) m += R() < .5 ? 1 : -1;
          if (gc >= .6 && R() < (gc - .5) * .35) dur *= 3;
          if (gc >= .7 && R() < gc * .16) return;
        }
        if (gc >= .35) cents += (R() - .5) * gc * 40;
      }
      v *= 1 - gc * .2;
    }
    I[e.i](E, { t, dur, m, v, cents, slide, ch, pan: 0 });
  }
  function barHook(S, pos, sd) {
    const gc = P.gc, R = P.R, t = P.t, bar = Math.floor(pos / S.spb), bd = S.spb * sd;
    if (gc < .6) return;
    if (bar % 2 === 0) I.heart(E, { t, dur: .5, v: .5 + gc * .4, ch: 'drums' });
    if (gc >= .7 && R() < gc - .6) { const r = 60 + S.key; for (const k of [0, 1, 6]) I.choir(E, { t, dur: bd * .9, m: r + k - (k === 6 ? 12 : 0), v: .3 * gc, cents: 0, slide: -30 * gc, ch: 'choirA' }) }
    if (gc >= .75 && pos > S.loopStep && R() < (gc - .65) * .5) E.silence(t, bd * (.5 + R() * .5));
  }
  function doFx(x, t, sd) {
    if (x.type === 'skip') E.skipAt(t, x.len * sd, x.reps);
    else if (x.type === 'silence') E.silence(t, x.len * sd);
    else if (x.type === 'tapestop') E.diveAt(t, x.len * sd, (x.gap || 0) * sd, false);
  }
  return E;
}

/* render a song offline (for testing without speakers): Music.render('friends', 0, 60).then(r => r.buffer) */
async function render(name, c = 0, sec = 60, sr = 44100, only) {
  const oac = new OfflineAudioContext(2, Math.ceil(sec * sr), sr), E = Engine(oac, oac.destination);
  E.only = only;   // render only these channel strips (for checking a mix)
  E.play(name, c, 0);
  const q = 128 / sr, step = 2;
  for (let t = step; t < sec - .1; t += step) { const ts = Math.round(t / q) * q; oac.suspend(ts).then(() => { E.pump(ts + step + .6); oac.resume() }) }
  E.pump(step + .6);
  const buffer = await oac.startRendering();
  return { buffer, log: E.log, name, c, len: E.P.S ? E.P.S.len : 0 };
}

let L = null;
function init(ac, dest) { L = Engine(ac, dest) }
window.Music = {
  init,
  play: (name, c = 0) => L && L.play(name, c),
  stop: () => L && L.stop(),
  setC: c => L && L.setC(c),
  duck: (v, s = .4) => L && L.duck(v, s),
  tapeStop: T => L && L.tapeStop(T),
  skip: n => L && L.skip(n),
  get name() { return L ? L.P.name : '' },
  get c() { return L ? L.P.c : 0 },
  tracks: Object.keys(SONGS),
  INST: I,
  render, _compile: compile, _Engine: Engine,
};
})();
