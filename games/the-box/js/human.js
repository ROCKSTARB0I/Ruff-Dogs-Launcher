'use strict';
// THE BOX — people: how they are built, how they look, how they stay on their feet, and how they come apart.
(() => {
const B = window.BOX;
const { rand, pick, clamp, lerp, wrap, chance, H } = B;
const D = Math.PI / 180;

// ---------- looks ----------
const SKIN = [[247, 219, 197], [238, 199, 170], [224, 178, 143], [201, 148, 108], [168, 115, 80], [126, 85, 57], [92, 61, 42], [70, 46, 33]];
const HAIR = ['#14100d', '#2a1c14', '#46301f', '#6a4a2d', '#8c6a43', '#c8a467', '#8e3f1d', '#5a2f1c'];
const GREY = ['#8f8c86', '#b7b3ab', '#dedad2'];
const EYES = ['#4a2f1d', '#5b3a24', '#2f5f86', '#5d7a3e', '#6f7f8c', '#2a1d14', '#4a2f1d'];
const MN = ['James', 'Marcus', 'Daniel', 'Luis', 'Tyrone', 'Ethan', 'Omar', 'Viktor', 'Ray', 'Kenji', 'Andre', 'Tom', 'Felix', 'Dmitri', 'Carl', 'Hector', 'Noah', 'Sam', 'Ahmed', 'Patrick', 'Darnell', 'Pete', 'Gus', 'Malik', 'Owen'];
const FN = ['Maria', 'Jessica', 'Aisha', 'Hannah', 'Lena', 'Rosa', 'Mei', 'Chloe', 'Tanya', 'Grace', 'Nina', 'Sofia', 'Keisha', 'Emma', 'Priya', 'Olga', 'Dana', 'Lucy', 'Rachel', 'Ines', 'Brenda', 'Yuki'];
const LN = ['Walker', 'Novak', 'Reyes', 'Okafor', 'Hartley', 'Kim', 'Brennan', 'Moreau', 'Sato', 'Kowalski', 'Price', 'Haddad', 'Lindqvist', 'Ortega', 'Hughes', 'Mendes', 'Ivanova', 'Baker', 'Doyle', 'Park', 'Fischer', 'Adeyemi', 'Romano', 'Castillo', 'Byrne'];
const TOPC = ['#2b2f36', '#e8e6e1', '#7a1f24', '#2f4f7a', '#3f5d3a', '#8a8a86', '#c8a23a', '#16181c', '#5a3d6b', '#a94c2c', '#d9d3c4', '#35556b', '#6b2a3f'];
const PANTC = { jeans: ['#2c3e5c', '#1f2a3d', '#3b4f6e', '#22252b', '#4a5b74'], chinos: ['#b59a6e', '#8a7a5c', '#5b5440', '#3a3f46'], joggers: ['#4a4c52', '#26282d', '#6b6d72', '#2a3446'],
  slacks: ['#26272b', '#3a3f46', '#4b4337', '#1d2230'], shorts: ['#b59a6e', '#2c3e5c', '#3a3a3a', '#6b6250', '#7a8a6a'], leggings: ['#141416', '#2a2a2e'], skirt: ['#1d1d22', '#7a1f24', '#2f4f7a', '#5a4b3a'], cargo: ['#5b5440', '#2f3b52', '#3a3a3a', '#6b5a3a'] };
const SHOEC = { sneaker: ['#f1f1ee', '#151515', '#8a1d1d', '#2c2f36', '#c8c8c2'], boot: ['#3b2a1e', '#6b4a2c', '#1d1a17'], dress: ['#151515', '#3b2a1e', '#2a1c14'], sandal: ['#3b2a1e', '#5a3a22', '#141414'] };

const CAMO = { wood: ['#4f5a3a', '#6b6a45', '#2f3324', '#7d7353'], desert: ['#c2a878', '#a88a5a', '#7a6545', '#dcc9a0'], urban: ['#6b6d70', '#3a3c40', '#9a9c9e', '#24262a'] };
const BRIGHT = ['#d8262c', '#1f5fd8', '#f2c21a', '#1d9a55', '#f07a1a', '#7a2fd0', '#e8e8e4', '#141416', '#0fa3b8'];
const DYE = ['#e0218a', '#2fd04a', '#2a7fff', '#ff3b1f', '#f4e04a', '#b04aff', '#f2f2ea'];
const MALE = ['man', 'big', 'worker', 'suit'];
const JOBS = ['worker', 'suit', 'doctor', 'cop', 'soldier', 'firefighter', 'chef', 'prisoner', 'mechanic', 'farmer', 'punk', 'athlete', 'tourist'];
function look(kind) {
  if (kind === 'random' && chance(.4)) kind = pick(JOBS);   // "Anyone" is sometimes someone with a job
  const fem = kind === 'woman' ? true : MALE.includes(kind) ? false : chance(.5);
  const L = { kind, fem };
  L.height = fem ? rand(158, 177) : rand(168, 194);
  L.build = kind === 'big' ? rand(1.24, 1.38) : kind === 'soldier' || kind === 'athlete' ? rand(1, 1.14) : rand(.9, 1.12);
  L.belly = kind === 'big' ? rand(.8, 1.2) : kind === 'athlete' || kind === 'soldier' ? -.6 : kind === 'chef' || kind === 'tourist' ? rand(-.2, .9) : Math.max(0, rand(-.6, .5));
  L.skin = pick(SKIN).slice();
  L.age = kind === 'elder' ? rand(68, 86) | 0 : kind === 'punk' || kind === 'athlete' || kind === 'soldier' ? rand(18, 34) | 0 : kind === 'tourist' || kind === 'farmer' ? rand(24, 72) | 0 : rand(19, 57) | 0;
  L.eye = pick(EYES);
  const dark = L.skin[0] < 175;
  L.hairC = L.age > 60 ? pick(GREY) : dark ? pick(HAIR.slice(0, 3)) : pick(HAIR);
  L.hair = fem ? pick(['long', 'bob', 'pony', 'bun', 'long', 'curly']) : pick(['short', 'short', 'side', 'buzz', 'curly', 'bald', 'short']);
  if (dark && chance(.18)) L.hair = 'afro';
  if (L.age > 60 && !fem && chance(.55)) L.hair = 'bald';
  L.beard = !fem && chance(.42) ? pick(['stubble', 'full', 'goatee', 'mustache', 'stubble']) : null;
  L.brow = fem ? .8 : 1.15;
  // botC null: picked below from the trouser kind's colours
  const o = L.o = { top: 'tee', topC: pick(TOPC), topC2: null, sleeve: 1, bot: 'jeans', botC: null, shoe: 'sneaker', shoeC: null, hat: null, tie: null };
  switch (kind) {
    case 'worker':
      o.top = 'vest'; o.topC = pick(['#e3ee3a', '#ff7a1a']); o.topC2 = pick(['#3a3f46', '#6a2a2a', '#2f4f7a', '#8a8a86']); o.sleeve = chance(.5) ? 1 : 2;
      o.bot = 'cargo'; o.shoe = 'boot'; o.hat = 'hardhat'; o.hatC = pick(['#f2c21a', '#f0f0ec', '#e8571c', '#2f6fd8']); if (chance(.4)) o.glove = '#c9a26a'; break;
    case 'suit':
      o.top = 'suit'; o.topC = pick(['#1d2230', '#2a2a2c', '#3b3f46', '#2b2118', '#24324a']); o.topC2 = pick(['#f2f2ee', '#dfe8f2']); o.tie = pick(['#7a1f24', '#1f3f7a', '#2b2b2b', '#5a3d6b', '#2f5a3a']);
      o.sleeve = 2; o.bot = 'slacks'; o.botC = o.topC; o.shoe = 'dress'; if (chance(.2)) o.glasses = 'specs'; break;
    case 'doctor':
      o.top = 'scrubs'; o.topC = pick(['#3a7d8c', '#4f6fa8', '#5a8a6a', '#2f5f7a']); o.sleeve = 1; o.bot = 'scrubs'; o.botC = o.topC; o.shoe = 'sneaker';
      if (chance(.6)) o.coat = '#f1f2f0'; if (chance(.3)) o.glasses = 'specs'; if (chance(.25)) o.glove = '#9ec3e6'; break;
    case 'elder':
      o.top = pick(['sweater', 'cardigan']); o.topC = pick(['#7a6a55', '#5a6b7a', '#8a5a4a', '#6b7a5a', '#a08f74']); o.topC2 = '#e8e4da'; o.sleeve = 2;
      o.bot = 'slacks'; o.botC = pick(['#5b5440', '#4a4a4a', '#3a4250']); o.shoe = 'dress'; if (chance(.6)) o.glasses = 'specs';
      if (!fem && chance(.35)) { o.hat = 'flat'; o.hatC = pick(['#5a4a3a', '#4a4f55', '#6b5f4a']); } break;
    case 'cop': {
      const navy = pick(['#1c2640', '#232a36', '#1a1f2b']);
      o.top = 'uniform'; o.topC = chance(.5) ? navy : pick(['#9db8d6', '#c9d6e3']); o.sleeve = chance(.55) ? 2 : 1; o.marks = 'badge';
      if (o.topC !== navy && chance(.6)) o.tie = navy;
      o.bot = 'slacks'; o.botC = navy; o.shoe = 'boot'; o.shoeC = '#141414'; o.duty = true;
      o.hat = chance(.75) ? 'police' : null; o.hatC = navy; if (chance(.25)) o.glasses = 'shades'; break;
    }
    case 'soldier': {
      const c = pick(Object.keys(CAMO));
      o.top = 'fatigues'; o.topC = CAMO[c][0]; o.pat = 'camo'; o.patC = CAMO[c]; o.sleeve = 2;
      o.bot = 'cargo'; o.botC = CAMO[c][0]; o.botPat = 'camo'; o.shoe = 'boot'; o.shoeC = c === 'desert' ? '#a8865a' : '#1d1a17';
      o.hat = chance(.8) ? 'helmet' : 'beanie'; o.hatC = o.hat === 'helmet' ? CAMO[c][1] : CAMO[c][2];
      if (chance(.5)) o.glove = '#26241f'; o.duty = true;
      if (!fem) { L.hair = pick(['buzz', 'buzz', 'short', 'bald']); if (L.beard && chance(.6)) L.beard = 'stubble'; }
      else L.hair = pick(['bun', 'pony']); break;
    }
    case 'firefighter':
      o.top = 'turnout'; o.topC = pick(['#c9a64a', '#b89a56', '#2a2a2a']); o.marks = 'reflect'; o.sleeve = 2;
      o.bot = 'turnout'; o.botC = o.topC; o.shoe = 'boot'; o.shoeC = '#141414';
      o.hat = 'fire'; o.hatC = pick(['#c81e1e', '#f2c21a', '#1b1b1b', '#f0f0ec']); o.glove = '#6b4f2a'; break;
    case 'chef':
      o.top = 'chef'; o.topC = chance(.85) ? '#f4f4f0' : '#1d1d20'; o.topC2 = o.topC === '#f4f4f0' ? '#2a2a2a' : '#e8e8e4'; o.marks = 'buttons2'; o.sleeve = chance(.6) ? 2 : 1;
      o.bot = 'slacks'; o.botC = '#2a2a2c'; if (chance(.6)) { o.botPat = 'check'; o.botC = '#e8e6e0'; } o.shoe = 'dress';
      o.hat = chance(.75) ? 'toque' : null; o.hatC = '#f6f6f2'; o.apron = chance(.5) ? '#f2f2ee' : null; break;
    case 'prisoner':
      o.top = 'jumpsuit'; o.topC = pick(['#e8651c', '#ee7a22', '#d9561a']); o.sleeve = chance(.6) ? 1 : 2; o.marks = 'number'; o.num = String(rand(10000, 99999) | 0);
      o.bot = 'jumpsuit'; o.botC = o.topC; o.shoe = 'sneaker'; o.shoeC = pick(['#f1f1ee', '#e4e0d4']);
      if (!fem) L.hair = pick(['buzz', 'buzz', 'bald', 'short']); break;
    case 'mechanic':
      o.top = 'jumpsuit'; o.topC = pick(['#2f4f7a', '#3a3f46', '#5a4a3a', '#2d5a3a', '#7a1f24']); o.sleeve = chance(.5) ? 2 : 1; o.marks = 'patch';
      o.bot = 'jumpsuit'; o.botC = o.topC; o.shoe = 'boot'; o.grime = true;
      if (chance(.4)) { o.hat = 'cap'; o.hatC = pick(['#1d1d20', '#7a1f24', '#2f4f7a']); } if (chance(.3)) o.glove = '#1e1e1e'; break;
    case 'farmer':
      o.top = 'flannel'; o.topC = pick(['#8a2424', '#2f4f7a', '#3f5d3a', '#6a5a2a']); o.topC2 = '#1a1a1a'; o.sleeve = chance(.5) ? 2 : 1;
      o.bot = 'jeans'; o.botC = pick(['#3b5a86', '#2c3e5c', '#4a5b74']); o.bib = true; o.shoe = 'boot';
      if (chance(.65)) { o.hat = 'straw'; o.hatC = '#d8b86a'; } else if (chance(.5)) { o.hat = 'cap'; o.hatC = pick(['#3f5d3a', '#7a1f24', '#c8a23a']); } break;
    case 'punk':
      o.top = 'leather'; o.topC = '#151517'; o.topC2 = pick(['#e8e6e1', '#7a1f24', '#141416', '#c8c8c2']); o.sleeve = 2;
      o.bot = chance(.7) ? 'jeans' : 'leggings'; o.botC = pick(['#141416', '#22252b', '#1f2a3d']); o.ripped = o.bot === 'jeans'; o.shoe = 'boot'; o.shoeC = '#141414';
      L.hair = pick(['mohawk', 'mohawk', 'buzz', fem ? 'bob' : 'side']); L.dye = pick(DYE); if (L.hair !== 'mohawk' && chance(.6)) L.hairC = L.dye;
      if (chance(.3)) o.glasses = 'shades'; break;
    case 'athlete':
      o.top = pick(['jersey', 'jersey', 'tank']); o.topC = pick(BRIGHT); o.topC2 = pick(BRIGHT.filter(c => c !== o.topC)); o.sleeve = o.top === 'tank' ? 0 : 1;
      o.marks = 'number'; o.num = String(rand(1, 99) | 0); o.bot = 'shorts'; o.botC = pick(['#141416', o.topC, '#e8e8e4']); o.stripe = o.topC2;
      o.shoe = 'sneaker'; o.shoeC = pick(BRIGHT); if (chance(.45)) { o.hat = 'headband'; o.hatC = o.topC2; }
      if (!fem) L.hair = pick(['buzz', 'short', 'short', 'bald', 'curly']); else L.hair = pick(['pony', 'bun', 'pony']); break;
    case 'tourist':
      o.top = 'hawaiian'; o.topC = pick(['#1f8ab8', '#e0473a', '#f0b429', '#2da36a', '#f2efe6']); o.pat = 'floral'; o.sleeve = 1;
      o.patC = pick([['#f7f3e8', '#f2c21a', '#e0218a'], ['#1d6b3a', '#f7f3e8', '#ff8a3a'], ['#d8262c', '#f7f3e8', '#2a7fff']]);
      o.bot = 'shorts'; o.botC = pick(['#c9b28a', '#b59a6e', '#e8e2d2', '#7a8a6a']); o.shoe = 'sandal'; o.shoeC = '#5a3a22';
      if (chance(.7)) { o.hat = pick(['sunhat', 'cap', 'straw']); o.hatC = o.hat === 'straw' ? '#d8b86a' : pick(['#f2efe6', '#2f4f7a', '#c8a23a', '#d8262c']); }
      if (chance(.6)) o.glasses = 'shades'; break;
    default:
      o.top = pick(['tee', 'tee', 'long', 'hoodie', 'tank', 'polo', 'sweater', 'jacket', 'flannel', 'track', 'hawaiian', 'leather', 'tee', 'hoodie'].concat(fem ? ['dress', 'dress'] : []));
      o.sleeve = o.top === 'tank' ? 0 : ['tee', 'polo', 'hawaiian'].includes(o.top) ? 1 : o.top === 'dress' ? pick([0, 1]) : 2;
      if (o.top === 'jacket') { o.topC = pick(['#2a2622', '#3b2a1e', '#2c3e5c', '#4a5a3a', '#1a1a1c']); o.topC2 = pick(TOPC); }
      if (o.top === 'flannel') { o.topC = pick(['#8a2424', '#2f4f7a', '#3f5d3a', '#6a5a2a']); o.topC2 = '#1a1a1a'; }
      if (o.top === 'hoodie') o.topC2 = '#e8e6e1';
      if (o.top === 'track') { o.topC = pick(['#1d2a5a', '#141416', '#7a1f24', '#1d6b3a', '#5a3d6b']); o.stripe = pick(['#f2f2ee', '#f2c21a']); }
      if (o.top === 'hawaiian') { o.topC = pick(['#1f8ab8', '#e0473a', '#f0b429', '#2da36a']); o.pat = 'floral'; o.patC = ['#f7f3e8', '#f2c21a', '#e0218a']; }
      if (o.top === 'leather') { o.topC = pick(['#151517', '#3b2418', '#2a1c14']); o.topC2 = pick(TOPC); }
      if (o.top === 'dress') { o.topC = pick(['#7a1f24', '#1d1d22', '#2f4f7a', '#3f5d3a', '#c8a23a', '#d97a9a', '#e8e6e1', '#5a3d6b']); o.bot = 'skirt'; o.botC = o.topC; o.skirtL = rand(36, 52); }
      else if (o.top === 'track') { o.bot = 'joggers'; o.botC = o.topC; }
      else o.bot = fem ? pick(['jeans', 'jeans', 'skirt', 'leggings', 'shorts', 'slacks']) : pick(['jeans', 'jeans', 'chinos', 'joggers', 'shorts', 'jeans', 'cargo']);
      o.shoe = o.bot === 'shorts' && chance(.3) ? 'sandal' : pick(['sneaker', 'sneaker', 'boot', 'dress']);
      if (o.shoe === 'sandal') o.shoeC = '#3b2a1e';
      if (chance(.14)) { o.hat = 'cap'; o.hatC = pick(TOPC); } else if (chance(.08)) { o.hat = 'beanie'; o.hatC = pick(TOPC); }
      if (chance(.15)) o.glasses = chance(.3) ? 'shades' : 'specs';
      if (chance(.04)) { L.hair = 'mohawk'; L.dye = pick(DYE); }
  }
  if (o.hat && ['afro', 'mohawk'].includes(L.hair)) o.hat = null;
  if (!o.botC) o.botC = pick(PANTC[o.bot] || ['#2c3e5c']);
  if (!o.shoeC) o.shoeC = pick(SHOEC[o.shoe]);
  L.name = (fem ? pick(FN) : pick(MN)) + ' ' + pick(LN);
  return L;
}
B.look = look;

// ---------- building one ----------
// parts: chest is the root. Each part's "parent" is the part it hangs from.
const PARTS = ['head', 'chest', 'abdomen', 'uarmB', 'farmB', 'uarmF', 'farmF', 'thighB', 'shinB', 'footB', 'thighF', 'shinF', 'footF'];
const LABEL = { head: 'Head', chest: 'Chest', abdomen: 'Stomach', uarmB: 'Left upper arm', farmB: 'Left forearm', uarmF: 'Right upper arm', farmF: 'Right forearm',
  thighB: 'Left thigh', shinB: 'Left shin', footB: 'Left foot', thighF: 'Right thigh', shinF: 'Right shin', footF: 'Right foot' };
B.PARTS = PARTS; B.LABEL = LABEL;

B.makeHuman = (x, y, kind = 'random', f = chance(.5) ? 1 : -1, L = null) => {
  L = L || look(kind);
  const s = L.height / 177, w = L.build, mm = s * s * s * w;
  const b = B.newBody('human');
  b.L = L; b.f = f; b.name = L.name; b.sc = s;
  const legT = 44 * s, legS = 42 * s, ank = 8 * s, torU = 26 * s, torL = 25 * s, nk = 22 * s, ua = 29 * s, fa = 25 * s, ft = 16 * s;
  b.legH = legT + legS; b.legS = legS; b.torH = torU + torL; b.nk = nk; b.ank = ank;
  const ay = y - ank, ky = ay - legS, py = ky - legT, my = py - torL, sy = my - torU, hy = sy - nk;
  const P = (px, pyy, m) => B.part(b, px, pyy, m * mm);
  const p = b.p = {
    head: P(x + f * 2, hy, 5.5), sh: P(x, sy, 14), mid: P(x, my, 12), pel: P(x, py, 14),
    elB: P(x - f * 1, sy + ua, 2.2), haB: P(x + f * 2, sy + ua + fa, 1.4), elF: P(x + f * 1.5, sy + ua, 2.2), haF: P(x + f * 4, sy + ua + fa, 1.4),
    knB: P(x - f * 3, ky, 5), anB: P(x - f * 5, ay, 3), toB: P(x - f * 5 + f * ft, y - 3, 1),
    knF: P(x + f * 3, ky, 5), anF: P(x + f * 4, ay, 3), toF: P(x + f * 4 + f * ft, y - 3, 1),
  };
  for (const k of ['anB', 'anF', 'toB', 'toF']) p[k].fr = .8;
  b.s = {};
  const S = (name, a, c, ra, rb, parent, side, o = {}) => {
    const sg = B.seg(b, a, c, ra, rb, 'flesh', Object.assign({ name, parent, side, dmg: 0, cut: 0, wounds: [], broken: false, stumpA: null, mu: .62 }, o));
    b.s[name] = sg; return sg;
  };
  const fw = L.fem ? .92 : 1;
  S('head', p.sh, p.head, 6 * s, 10.5 * s, 'chest', 0, { breakAt: 999, cutAt: 64 });
  S('chest', p.sh, p.mid, 13.5 * s * w * fw, 12.5 * s * w, null, 0, { breakAt: 120, cutAt: 80 });
  S('abdomen', p.mid, p.pel, 12 * s * w * (1 + L.belly * .12), 13 * s * w, 'chest', 0, { breakAt: 999, cutAt: 70 });
  S('uarmB', p.sh, p.elB, 5 * s * w, 4.2 * s * w, 'chest', -1, { breakAt: 55, cutAt: 46 });
  S('farmB', p.elB, p.haB, 4 * s * w, 3.4 * s, 'uarmB', -1, { breakAt: 50, cutAt: 36 });
  S('uarmF', p.sh, p.elF, 5 * s * w, 4.2 * s * w, 'chest', 1, { breakAt: 55, cutAt: 46 });
  S('farmF', p.elF, p.haF, 4 * s * w, 3.4 * s, 'uarmF', 1, { breakAt: 50, cutAt: 36 });
  S('thighB', p.pel, p.knB, 8 * s * w, 5.8 * s * w, 'abdomen', -1, { breakAt: 65, cutAt: 62 });
  S('shinB', p.knB, p.anB, 5.4 * s * w, 3.8 * s, 'thighB', -1, { breakAt: 55, cutAt: 46 });
  S('footB', p.anB, p.toB, 3.6 * s, 2.8 * s, 'shinB', -1, { breakAt: 40, cutAt: 30 });
  S('thighF', p.pel, p.knF, 8 * s * w, 5.8 * s * w, 'abdomen', 1, { breakAt: 65, cutAt: 62 });
  S('shinF', p.knF, p.anF, 5.4 * s * w, 3.8 * s, 'thighF', 1, { breakAt: 55, cutAt: 46 });
  S('footF', p.anF, p.toF, 3.6 * s, 2.8 * s, 'shinF', 1, { breakAt: 40, cutAt: 30 });
  for (const sg of b.segs) { sg.con = B.con(b, sg.a, sg.b); sg.bmass = B.segMass(sg); }
  // which part a particle bumps with when it hits a wall
  const own = { head: 'head', sh: 'chest', mid: 'chest', pel: 'abdomen', elB: 'uarmB', haB: 'farmB', elF: 'uarmF', haF: 'farmF', knB: 'thighB', anB: 'shinB', toB: 'footB', knF: 'thighF', anF: 'shinF', toF: 'footF' };
  for (const k in own) p[k].seg = b.s[own[k]];
  b.J = {};
  const J = (name, a, c, d, off, min, max, t, k, seg) => {
    const j = { name, a, b: c, c: d, off: off * D, min: min * D, max: max * D, min0: min * D, max0: max * D, t: t * D, t0: t * D, k, f, lim: .5, s: 1, seg: b.s[seg], on: true };
    b.joints.push(j); b.J[name] = j; return j;
  };
  J('neck', p.mid, p.sh, p.head, 0, -45, 45, 4, .25, 'head');
  J('waist', p.pel, p.mid, p.sh, 0, -28, 75, 1, .32, 'abdomen');
  J('shB', p.mid, p.sh, p.elB, 180, -165, 70, 6, .06, 'uarmB');
  J('shF', p.mid, p.sh, p.elF, 180, -165, 70, -6, .06, 'uarmF');
  J('elB', p.sh, p.elB, p.haB, 0, -150, 0, -16, .08, 'farmB');
  J('elF', p.sh, p.elF, p.haF, 0, -150, 0, -20, .08, 'farmF');
  J('hipB', p.mid, p.pel, p.knB, 0, -120, 30, 5, .32, 'thighB');
  J('hipF', p.mid, p.pel, p.knF, 0, -120, 30, -5, .32, 'thighF');
  J('knB', p.pel, p.knB, p.anB, 0, 0, 150, 3, .32, 'shinB');
  J('knF', p.pel, p.knF, p.anF, 0, 0, 150, 3, .32, 'shinF');
  J('akB', p.knB, p.anB, p.toB, 0, -125, -58, -88, .3, 'footB');
  J('akF', p.knF, p.anF, p.toF, 0, -125, -58, -88, .3, 'footF');
  Object.assign(b, { alive: true, conscious: true, blood: 1, pain: 0, shock: 0, stun: 0, beat: 0, bpm: rand(64, 80), musc: 1, deadT: 0, spasm: 0,
    mode: 'stand', downT: 0, riseAt: rand(1.2, 2.6), support: 1, blink: rand(1, 4), lookT: rand(1, 3), look: 0, wT: 0, voiceT: 0, stumps: [], t: 0,
    ex: 0, cause: '', idle: rand(0, 10), pale: 0 });
  return b;
};

// ---------- wounds ----------
const att = (b, n) => { const s = b.s[n]; return s && !s.gone && s.group === b.s.chest.group && !b.s.chest.gone; };
B.attached = att;
function local(seg, x, y) {
  const dx = seg.b.x - seg.a.x, dy = seg.b.y - seg.a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const rx = x - seg.a.x, ry = y - seg.a.y;
  const t = clamp((rx * ux + ry * uy) / L, 0, 1), r = seg.ra + (seg.rb - seg.ra) * t;
  return { t, o: clamp(rx * -uy + ry * ux, -r, r), r, ux, uy, L };
}
B.local = local;
B.woundPos = (seg, w) => {
  const dx = seg.b.x - seg.a.x, dy = seg.b.y - seg.a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  return { x: seg.a.x + dx * w.t - uy * w.o, y: seg.a.y + dy * w.t + ux * w.o, nx: -uy * Math.sign(w.o || 1), ny: ux * Math.sign(w.o || 1), ang: Math.atan2(dy, dx) };
};
function addWound(seg, w) {
  w.age = 0; w.soak = 0; w.seed = Math.random() * 1000; w.bleed0 = w.bleed || 0;
  w.rag = []; for (let i = 0; i < 7; i++) w.rag.push(rand(.6, 1.25));
  seg.wounds.push(w);
  if (seg.wounds.length > 18) { const i = seg.wounds.findIndex(q => q.bleed < 1 && q.type !== 'bone'); seg.wounds.splice(i >= 0 ? i : 0, 1); }
  return w;
}
// blood sprayed onto a body part (stays on the skin and clothes)
function spat(seg, x, y, n, r) {
  if (!seg || seg.gone || seg.kind !== 'flesh' || (B.settings && B.settings.gore === 0)) return;
  seg.spats = seg.spats || [];
  for (let i = 0; i < n; i++) {
    const l = local(seg, x + rand(-r, r) * 1.5, y + rand(-r, r) * 1.5);
    seg.spats.push({ t: l.t, o: l.o * .8, r: rand(.35, 1) * Math.min(2.4, r * .2 + .5), a: rand(.45, .75), seed: Math.random() * 999, age: 0 });
  }
  if (seg.spats.length > 40) seg.spats.splice(0, seg.spats.length - 40);
}
B.spat = spat;
// spray the parts around a wound too
function spray(b, seg, x, y, n, reach) {
  spat(seg, x, y, n, reach * .3);
  for (const o of b.segs) if (o !== seg && !o.gone) {
    const d = Math.hypot((o.a.x + o.b.x) / 2 - x, (o.a.y + o.b.y) / 2 - y);
    if (d < reach && chance(.7)) spat(o, x, y, Math.max(1, n * (1 - d / reach) | 0), reach * .3);
  }
}

B.hurt = (seg, dmg, type, x, y, dx = 0, dy = 0, o = {}) => {
  if (!seg || seg.gone || seg.kind !== 'flesh' || dmg <= 0) return;
  const b = seg.body, name = seg.name;
  const gore = B.settings ? B.settings.gore : 1;
  seg.dmg += type === 'burn' ? dmg * .25 : dmg;      // burns hurt and kill slowly, they don't break things
  const loc = local(seg, x, y);
  const off = loc.o * .55, big = name === 'chest' || name === 'abdomen' || name === 'head';
  if (type === 'bullet') {
    const sz = clamp(.6 + dmg * .006, .6, 1.2);
    const artery = (name.startsWith('thigh') || name.startsWith('uarm') || (name === 'head' && loc.t < .45)) && chance(.22);
    addWound(seg, { type: 'hole', t: loc.t, o: off, size: sz, bleed: (artery ? 28 : 5 + dmg * .06) * gore, jet: artery ? 1 : .3 });
    B.blood(x, y, -dx * 120, -dy * 120, 3 + gore * 3, 70, 1.4);
    if (b.type === 'human') spray(b, seg, x, y, 3, 26);
    if (o.exit) {
      const e = local(seg, o.exit.x, o.exit.y);
      addWound(seg, { type: 'exit', t: e.t, o: e.o * .55, size: sz * rand(1.5, 2.2) * (dmg > 60 ? 1.4 : 1), bleed: (8 + dmg * .08) * gore, jet: .5 });
      B.blood(o.exit.x, o.exit.y, dx * rand(350, 750), dy * rand(350, 750), Math.round((12 + dmg * .35) * gore), 160, 1.7);
      if (dmg > 50 && gore) for (let i = 0; i < 2; i++) B.gib(o.exit.x, o.exit.y, dx * rand(300, 600), dy * rand(300, 600) - 100, chance(.3) ? 'bone' : 'flesh', rand(1.2, 2.4));
    }
    B.sfx('hit', .7, x);
  } else if (type === 'cut') {
    const ang = Math.atan2(dy, dx) - Math.atan2(loc.uy, loc.ux);
    const deep = seg.cut + dmg > seg.cutAt * .5;
    // a chainsaw tears a ragged channel rather than leaving a row of neat slices
    if (o.saw) { if (chance(.3)) addWound(seg, { type: 'gash', t: loc.t, o: off * .4, size: Math.min(3, loc.r * rand(.5, .8)), ang: rand(-1, 1), bleed: (6 + dmg * .4) * gore, jet: .4 }); }
    else addWound(seg, { type: 'cut', t: loc.t, o: off * .4, size: Math.min(7, loc.r * rand(1.1, 1.6)), ang, deep, bleed: (3 + dmg * .25) * gore, jet: .2 });
    B.blood(x, y, dx * 200, dy * 200 - 60, Math.round(5 + dmg * .4 * gore), 90, 1.4);
    if (b.type === 'human') spray(b, seg, x, y, 2 + (dmg / 8 | 0), 30);
    if (!o.saw) B.sfx('slice', .8, x);
  } else if (type === 'blunt') {
    if (dmg > 6) addWound(seg, { type: 'bruise', t: loc.t, o: off, size: Math.min(5, loc.r * clamp(.4 + dmg * .015, .4, 1)), bleed: 0 });
    if (dmg > 24) {
      addWound(seg, { type: 'gash', t: loc.t, o: off, size: Math.min(2.6, loc.r * clamp(.25 + dmg * .006, .25, .6)), ang: rand(-1, 1), bleed: (2 + dmg * .08) * gore, jet: .1 });
      B.blood(x, y, -dx * 60, -dy * 60 - 120, Math.round(4 + dmg * .25 * gore), 160, 1.5);
      if (b.type === 'human') spray(b, seg, x, y, 3, 30);
      B.sfx('squish', clamp(dmg / 80, .2, 1), x);
    }
  } else if (type === 'burn') {
    seg.char = Math.min(1, (seg.char || 0) + dmg * .03);
    if (chance(.1) && seg.wounds.filter(w => w.type === 'burn').length < 3) addWound(seg, { type: 'burn', t: rand(.1, .9), o: rand(-1, 1) * loc.r * .5, size: Math.min(5, loc.r * rand(.5, 1)), bleed: 0 });
    if (b.type === 'human') { b.burnTot = (b.burnTot || 0) + dmg; if (b.alive && b.burnTot > 300) B.kill(b, 'burned'); }
  } else if (type === 'blast') {
    addWound(seg, { type: 'burn', t: rand(.1, .9), o: rand(-1, 1) * loc.r * .5, size: Math.min(6, loc.r * rand(.6, 1.2)), bleed: 0 });
    if (dmg > 25) { addWound(seg, { type: 'gash', t: rand(.1, .9), o: rand(-1, 1) * loc.r * .4, size: Math.min(3, loc.r * rand(.3, .6)), ang: rand(-1, 1), bleed: (4 + dmg * .1) * gore, jet: .2 }); spat(seg, x, y, 4, loc.r * 2); }
  } else if (type === 'stab') {
    addWound(seg, { type: 'stab', t: loc.t, o: off * .5, size: Math.min(1.6, loc.r * .3), ang: Math.atan2(dy, dx) - Math.atan2(loc.uy, loc.ux), bleed: (6 + dmg * .2) * gore, jet: .3 });
    B.blood(x, y, -dx * 100, -dy * 100, Math.round(6 * gore + 2), 80, 1.4);
    if (b.type === 'human') spray(b, seg, x, y, 3, 22);
    B.sfx('squish', .8, x);
  }
  if (b.type === 'human') ouch(b, seg, dmg, type, x);
  // bones, crushing, severing
  if (!seg.broken && seg.dmg > seg.breakAt && type !== 'cut' && type !== 'stab') {
    seg.broken = true; B.sfx('crack', 1, x);
    if (!/head|chest|abdomen/.test(name) && (dmg > seg.breakAt * .9 || chance(.45))) {
      const side = chance(.5) ? 1 : -1;
      addWound(seg, { type: 'bone', t: rand(.35, .65), o: loc.r * .9 * side, size: loc.r, bleed: 9 * gore, jet: .3 });
      B.blood(x, y, 0, -120, Math.round(10 * gore), 120, 1.5); spat(seg, x, y, 5, loc.r * 2);
    }
    for (const j of b.joints) if (j.seg === seg) { j.s = 0; j.lim = .12; j.min -= 25 * D; j.max += 25 * D; }
  }
  if (name === 'head') {
    if ((type === 'blunt' && (dmg > 120 || seg.dmg > 230)) || (type === 'blast' && dmg > 80) || (type === 'bullet' && o.pop)) B.pulp(seg);
  } else if ((type === 'blunt' && dmg > (big ? 320 : 230)) || (type === 'blast' && dmg > (big ? 120 : 95) && chance(.6))) B.pulp(seg);
  else if (type === 'blast' && dmg > 55 && name !== 'chest' && chance(.55)) B.severAt(seg, chance(.5) ? .1 : .9);
  if (type === 'cut') { seg.cut += dmg; if (seg.cut > seg.cutAt) B.severAt(seg, loc.t); }
};

function ouch(b, seg, dmg, type, x) {
  b.pain += dmg; b.shock += dmg * (seg.name === 'head' ? 2.2 : 1) * (type === 'blunt' ? 1.1 : .8);
  b.stun = Math.max(b.stun, Math.min(3.5, dmg * .035));
  b.ex = Math.min(1, b.ex + dmg / 40);
  if (seg.name === 'head' && (type === 'bullet' || type === 'stab')) { seg.dmg += 120; }
  if (seg.name === 'chest' && type === 'bullet' && chance(.22)) { const w = seg.wounds[seg.wounds.length - 1]; if (w) w.bleed += 45; }
  if (b.alive && b.conscious && b.voiceT <= 0 && dmg > 6) {
    b.voiceT = rand(.5, 1.2);
    B.sfx(dmg > 30 && chance(.6) ? 'scream' : 'grunt', clamp(.4 + dmg / 60, .4, 1), x, { fem: b.L.fem });
  }
}

B.kill = (b, cause) => {
  if (!b.alive) return;
  b.alive = false; b.conscious = false; b.deadT = 0; b.cause = cause;
  b.spasm = cause === 'head' || cause === 'brain' ? rand(2, 5) : rand(.5, 2.5);
};

// ---------- taking pieces off ----------
B.sever = (seg, quiet) => {
  const b = seg.body; if (seg.gone || !seg.parent) return false;
  const old = seg.a;
  if (seg.a === seg.b) return false;
  const shared = b.segs.some(s => s !== seg && !s.gone && (s.a === old || s.b === old));
  if (!shared) return false;            // already loose
  const np = B.part(b, old.x, old.y, old.m * .4);
  np.px = old.px; np.py = old.py; np.seg = seg; np.fr = .5;
  seg.a = np; seg.con.a = np;
  for (const j of b.joints) {
    if (!j.on) continue;
    if (j.b === old && (j.a === seg.b || j.c === seg.b)) j.on = false;
    else if (j.b === seg.b && j.a === old) j.a = np;
    else if (j.b === seg.b && j.c === old) j.c = np;
  }
  const parent = b.s[seg.parent];
  const parentDir = Math.atan2(parent.b.y - parent.a.y, parent.b.x - parent.a.x);
  const dir = Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x);
  const major = /^(uarm|thigh|head|abdomen)/.test(seg.name);
  const gore = B.settings ? B.settings.gore : 1;
  b.stumps.push({ p: old, seg: parent, r: seg.ra, rel: wrap(dir - parentDir), bleed: (major ? 95 : seg.name === 'footB' || seg.name === 'footF' ? 18 : 45) * gore, t: 0, name: seg.name });
  seg.stumpA = { bleed: (major ? 30 : 12) * gore, t: 0 };
  B.regroup(b); B.radii(b); B.world.dirty = true;
  if (!quiet) {
    B.sfx('tear', 1, old.x); B.sfx('gore', .5, old.x);
    B.blood(old.x, old.y, 0, -150, Math.round(30 * gore), 260, 1.8);
    if (b.type === 'human') spray(b, parent, old.x, old.y, 6, 50);
    if (gore) for (let i = 0; i < 2; i++) B.gib(old.x, old.y, rand(-200, 200), rand(-300, -50), 'flesh', rand(1.4, 2.6));
  }
  if (b.type === 'human') {
    b.pain += 80; b.shock += 70; b.stun = 3;
    if (seg.name === 'head') B.kill(b, 'decapitated');
    if (seg.name === 'abdomen') {
      B.kill(b, 'cut in half');
      if (gore) for (let i = 0; i < 4; i++) B.gib(old.x, old.y, rand(-180, 180), rand(-250, 0), chance(.6) ? 'gut' : 'flesh', rand(3, 5));
    }
    if (b.alive && b.conscious) { b.voiceT = 1.2; B.sfx('scream', 1, old.x, { fem: b.L.fem }); }
  }
  return true;
};
B.severAt = (seg, t) => {
  const b = seg.body, kids = b.segs.filter(s => s.parent === seg.name && !s.gone);
  if (seg.name === 'chest') { if (t > .62) B.sever(b.s.abdomen); else if (t < .2) B.sever(b.s.head); return; }
  if (seg.name === 'head') { if (t < .5) B.sever(seg); return; }
  if (seg.name === 'abdomen' && t > .82) { B.sever(pick(kids)); return; }
  if (t > .8 && kids.length && !seg.name.startsWith('foot')) { B.sever(kids[0]); return; }
  B.sever(seg);
};
// pulverize a part: it bursts into chunks and whatever hung from it falls off
B.pulp = seg => {
  const b = seg.body; if (seg.gone) return;
  const gore = B.settings ? B.settings.gore : 1;
  if (b.type === 'human') { if (seg.name === 'head') { if (b.cause === 'decapitated' && b.deadT < .5) b.cause = 'head'; B.kill(b, 'head'); } else if (seg.name === 'chest') B.kill(b, 'torn apart'); }
  for (const k of b.segs) if (k.parent === seg.name && !k.gone) B.sever(k, true);
  if (seg.parent) B.sever(seg, true);
  seg.gone = true; seg.pulped = true;
  const cx = (seg.a.x + seg.b.x) / 2, cy = (seg.a.y + seg.b.y) / 2;
  const n = Math.round((seg.name === 'head' ? 10 : seg.name === 'chest' || seg.name === 'abdomen' ? 9 : 4) * (gore ? 1 : 0));
  const skin = B.skinCss ? B.skinCss(b) : '#c99';
  for (let i = 0; i < n; i++) {
    const kind = seg.name === 'head' ? pick(['brain', 'brain', 'brain', 'bone', 'bone', 'skin', 'flesh']) : seg.name === 'abdomen' ? pick(['gut', 'gut', 'flesh', 'skin', 'flesh']) : seg.name === 'chest' ? pick(['flesh', 'flesh', 'bone', 'skin', 'gut']) : pick(['flesh', 'flesh', 'bone', 'skin']);
    B.gib(cx + rand(-6, 6), cy + rand(-6, 6), rand(-420, 420), rand(-560, 80), kind, kind === 'bone' ? rand(1.6, 3) : rand(2.4, 6), skin);
  }
  B.blood(cx, cy, 0, -250, Math.round(70 * gore), 520, 2);
  if (b.type === 'human') spray(b, seg, cx, cy, 8, 70);
  for (const o of B.world.bodies) if (o !== b && o.type === 'human' && !o.removed) for (const q of o.segs) if (!q.gone && Math.hypot((q.a.x + q.b.x) / 2 - cx, (q.a.y + q.b.y) / 2 - cy) < 90) spat(q, cx, cy, 3, 20);
  B.sfx('gore', 1.2, cx); B.sfx('crack', .9, cx);
  B.radii(b); B.regroup(b); B.world.dirty = true;
  if (b.type === 'human') {
    if (seg.name === 'head') { B.kill(b, 'head'); b.headless = true; }
    if (seg.name === 'chest' || seg.name === 'abdomen') B.kill(b, 'torn apart');
  }
};

B.heal = b => {
  if (b.type !== 'human') return;
  b.burning = 0; b.burnTot = 0;
  for (const s of b.segs) { s.wounds = []; s.spats = []; s.dmg = 0; s.cut = 0; s.char = 0; if (s.stumpA) s.stumpA.bleed = 0; if (s.broken) s.broken = false; }
  for (const j of b.joints) { j.s = 1; j.lim = .5; j.min = j.min0; j.max = j.max0; }
  for (const st of b.stumps) st.bleed = 0;
  b.blood = 1; b.pain = b.shock = b.stun = 0; b.pale = 0; b.ex = 0;
  if (att(b, 'head') && !b.s.head.gone && !b.s.chest.gone) { b.alive = true; b.conscious = true; b.cause = ''; b.mode = 'down'; b.downT = 0; b.spasm = 0; }
  B.sfx('heal', .8, b.p.pel.x);
};

// ---------- staying alive, standing up, reacting ----------
const legOK = (b, side) => ['thigh', 'shin', 'foot'].every(n => { const s = b.s[n + side]; return att(b, n + side) && !s.broken && s.dmg < 70; });

B.updateHuman = (b, dt) => {
  const s = b.s, p = b.p;
  b.t += dt; b.voiceT -= dt; b.idle += dt;
  const gore = B.settings ? B.settings.gore : 1;
  // heart
  if (b.alive) {
    b.bpm = clamp(70 + (1 - b.blood) * 200 + b.pain * .3, 50, 175);
    b.beat += dt * b.bpm / 60;
  } else b.deadT += dt;
  const ph = b.beat % 1, pulse = b.alive ? Math.exp(-ph * 7) : 0;
  const pres = b.alive ? (.45 + .55 * pulse) * clamp(b.blood * 1.3 - .2, .1, 1) : Math.max(0, 1 - b.deadT / 6) * .35;
  // bleeding
  let loss = 0;
  for (const sg of b.segs) {
    if (sg.gone) continue;
    if (sg.spats) for (const q of sg.spats) q.age += dt;
    const onBody = sg.group === s.chest.group && !s.chest.gone;
    const pr = onBody ? pres : Math.max(0, .3 - b.t * 0) * (sg.loose == null ? (sg.loose = 1) : sg.loose);
    if (!onBody) sg.loose = Math.max(0, (sg.loose ?? 1) - dt * .08);
    for (const w of sg.wounds) {
      w.age += dt;
      if (w.bleed <= .05) continue;
      const rate = w.bleed * pr;
      if (onBody) loss += rate;
      w.soak = Math.min(1, w.soak + rate * dt * .02);
      const wp = B.woundPos(sg, w);
      const n = rate * dt * .45;
      if (Math.random() < n % 1 || n >= 1) {
        const k = Math.max(1, n | 0), sp = w.jet * pr * 260;
        B.blood(wp.x, wp.y, wp.nx * sp + rand(-20, 20), wp.ny * sp, k, 25 + w.jet * 40, w.jet > .5 ? 1.5 : 1.2);
      }
      w.bleed *= Math.pow(w.jet > .9 ? .992 : .975, dt);
    }
    if (sg.stumpA && sg.stumpA.bleed > .1) {
      const st = sg.stumpA; st.t += dt; st.bleed *= Math.pow(.9, dt);
      const ang = Math.atan2(sg.a.y - sg.b.y, sg.a.x - sg.b.x);
      if (chance(st.bleed * dt * .5)) B.blood(sg.a.x, sg.a.y, Math.cos(ang) * 60, Math.sin(ang) * 60, 1, 30, 1.4);
    }
  }
  for (const st of b.stumps) {
    if (st.bleed < .2 || st.seg.gone) continue;
    st.t += dt;
    const ps = st.seg, pd = Math.atan2(ps.b.y - ps.a.y, ps.b.x - ps.a.x) + st.rel;
    const rate = st.bleed * pres * (st.seg.group === s.chest.group ? 1 : .3);
    loss += st.seg.group === s.chest.group ? rate : 0;
    const n = rate * dt * .5, sp = 120 + 520 * pres;
    const k = (n | 0) + (Math.random() < n % 1 ? 1 : 0);
    if (k) B.blood(st.p.x + Math.cos(pd) * 2, st.p.y + Math.sin(pd) * 2, Math.cos(pd) * sp, Math.sin(pd) * sp, k, 45, 1.8);
    st.bleed *= Math.pow(b.alive ? .985 : .9, dt);
  }
  b.blood = Math.max(0, b.blood - loss * dt / 5000);
  b.pale = clamp(Math.max(b.pale, (1 - b.blood) * 1.5, b.alive ? 0 : Math.min(1, b.deadT / 25) * .6), 0, 1);

  // what kills them
  if (b.alive) {
    if (s.head.gone || !att(b, 'head')) B.kill(b, 'head');
    else if (s.chest.gone || s.abdomen.gone) B.kill(b, 'torn apart');
    else if (s.head.dmg >= 85) B.kill(b, 'brain');
    else if (s.chest.dmg >= 150) B.kill(b, 'heart');
    else if (s.abdomen.dmg >= 200) B.kill(b, 'organs');
    else if (b.blood < .38) B.kill(b, 'blood loss');
  }
  b.pain = Math.max(0, b.pain - dt * 6); b.shock = Math.max(0, b.shock - dt * 12); b.stun = Math.max(0, b.stun - dt);
  b.ex = Math.max(0, b.ex - dt * .25);
  if (b.alive) {
    if (b.conscious && (b.shock > 95 || b.blood < .58 || s.head.dmg > 45)) { b.conscious = false; B.sfx('gasp', .7, p.head.x); }
    else if (!b.conscious && b.shock < 30 && b.blood > .62 && s.head.dmg < 40) { b.conscious = true; b.mode = 'down'; b.downT = 0; }
  }

  // muscles and pose
  const J = b.J;
  const canStand = b.alive && b.conscious && b.stun <= 0 && legOK(b, 'B') && legOK(b, 'F') && b.blood > .66 && att(b, 'abdomen');
  const up = Math.atan2(p.pel.x - p.sh.x, p.pel.y - p.sh.y) * b.f;   // torso lean, 0 = upright
  const tilt = Math.abs(up);
  const floorY = Math.max(p.anB.y, p.anF.y) + b.ank;
  const height = floorY - p.pel.y;
  for (const j of b.joints) j.t = j.t0;
  if (!b.alive) {
    b.support = 0;
    if (b.spasm > 0) {
      b.spasm -= dt; b.musc = .6 * Math.min(1, b.spasm);
      b.wT -= dt; if (b.wT < 0) { b.wT = rand(.08, .22); for (const j of b.joints) j.wt = j.min + (j.max - j.min) * rand(.2, .8); }
      for (const j of b.joints) if (j.wt != null) j.t = j.wt;
    } else b.musc = 0;
  } else if (!b.conscious) { b.musc = 0; b.support = 0; b.mode = 'down'; b.downT = 0; }
  else {
    if (b.mode === 'stand') {
      if (!canStand || tilt > .9 || height < b.legH * .62) { b.mode = 'down'; b.downT = 0; b.riseAt = rand(1.4, 3); }
      b.support = b.mode === 'stand' ? 1 : 0;
      b.musc = b.mode === 'stand' ? 1 : .25;
      // idle: breathe, look around, shift the arms a little
      J.shB.t = J.shB.t0 + Math.sin(b.idle * .9) * .06; J.shF.t = J.shF.t0 - Math.sin(b.idle * .9) * .06;
      b.lookT -= dt; if (b.lookT < 0) { b.lookT = rand(1.5, 4); b.look = rand(-.14, .1); }
      J.neck.t = J.neck.t0 + b.look;
      if (b.pain > 30) { J.waist.t = .3; J.knB.t = J.knF.t = .25; J.hipB.t = J.hipF.t = -.2; }
    } else {
      b.downT += dt;
      if (canStand && b.downT > b.riseAt) {
        b.support = clamp((b.downT - b.riseAt) / 1.1, 0, 1); b.musc = 1;
        if (tilt < .35 && height > b.legH * .86) b.mode = 'stand';
        if (b.downT > b.riseAt + 4) { b.downT = 0; b.riseAt = rand(1.5, 3); }
      } else {
        b.support = 0;
        b.musc = b.stun > 0 ? .08 : .3;
        if (b.pain > 20 || !canStand) {         // writhe and clutch
          b.wT -= dt;
          if (b.wT < 0) {
            b.wT = rand(.25, .7);
            for (const n of ['hipB', 'hipF', 'knB', 'knF', 'waist']) { const j = J[n]; j.wt = lerp(j.min, j.max, rand(.15, .75)); }
          }
          for (const n of ['hipB', 'hipF', 'knB', 'knF', 'waist']) if (J[n].wt != null) J[n].t = J[n].wt;
          b.musc = clamp(b.pain / 120, .12, .5) * (b.stun > 0 ? .3 : 1);
          if (b.voiceT <= 0 && b.pain > 25 && chance(dt * .6)) { b.voiceT = rand(1.5, 3); B.sfx(b.pain > 70 ? 'scream' : 'groan', .6, p.pel.x, { fem: b.L.fem }); }
        }
      }
    }
    // hands go to the worst bleeding wound
    b.clutch = null;
    if (b.mode !== 'stand' || b.pain > 30) {
      let best = null, bv = 3;
      for (const n of ['chest', 'abdomen', 'thighB', 'thighF', 'head']) for (const w of s[n].wounds) if (w.bleed > bv) { bv = w.bleed; best = { seg: s[n], w }; }
      b.clutch = best;
    }
    b.blink -= dt; if (b.blink < -.12) b.blink = rand(2, 5);
  }
  // a little breathing for the drawing
  b.breath = b.alive ? Math.sin(b.t * (b.conscious ? 1.6 + b.pain * .01 : 1)) : 0;
};

// per physics substep: holding the body up, reaching for wounds
B.humanForces = b => {
  if (b.removed) return;
  const p = b.p;
  if (b.clutch && b.alive && b.conscious) {
    const wp = B.woundPos(b.clutch.seg, b.clutch.w);
    for (const n of ['F', 'B']) {
      if (!att(b, 'farm' + n) || b.s['farm' + n].broken) continue;
      // steer the hand's speed toward the wound instead of dragging it there
      const hnd = p['ha' + n], vx = hnd.x - hnd.px, vy = hnd.y - hnd.py;
      const tx = clamp((wp.x - hnd.x) * .05, -1.2, 1.2), ty = clamp((wp.y - hnd.y) * .05, -1.2, 1.2);
      hnd.px = hnd.x - lerp(vx, tx, .12); hnd.py = hnd.y - lerp(vy, ty, .12);
      if (n === 'F' && b.clutch.w.bleed > 8) break;   // both hands on a bad one
    }
  }
  for (const q of [p.anB, p.toB, p.anF, p.toF]) { q.anchor = false; if (b.mode !== 'stand' || !b.alive || !b.support) q.ax = null; }
  if (!b.support || !b.alive) return;
  const gB = p.anB.gnd || p.toB.gnd, gF = p.anF.gnd || p.toF.gnd;
  const standing = b.mode === 'stand';
  if (standing && !gB && !gF) return;
  // planted feet don't skate
  // (static friction: a foot stays where it was put until something shoves it hard enough to slip)
  if (standing) for (const q of [p.anB, p.toB, p.anF, p.toF]) {
    if (!q.gnd) { q.ax = null; continue; }
    if (q.ax == null || Math.abs(q.x - q.ax) > 3) q.ax = q.x;
    q.x = q.ax; q.px = q.x; q.anchor = true;
  }
  let fx, fy;
  if (gB && gF) { fx = (p.anB.x + p.anF.x) / 2; fy = Math.max(p.anB.y, p.anF.y); }
  else if (gB) { fx = p.anB.x; fy = p.anB.y; }
  else if (gF) { fx = p.anF.x; fy = p.anF.y; }
  else { fx = p.pel.x; fy = Math.max(p.anB.y, p.anF.y, p.pel.y + 10); }
  if (!standing) { fx = p.pel.x; fy = Math.max(fy, p.pel.y); }
  // steer speeds (never positions) toward an upright pose: the body is helped up, not thrown
  const g = b.support * (standing ? .3 : .16);
  const steer = (q, tx, ty, k, cap) => {
    const vx = q.x - q.px, vy = q.y - q.py;
    const wx = clamp((tx - q.x) * k, -cap, cap), wy = clamp((ty - q.y) * k, -cap, cap);
    q.px = q.x - lerp(vx, wx, g); q.py = q.y - lerp(vy, wy, g);
  };
  const ty = fy - b.legH * .985;
  steer(p.pel, fx + b.f * 1.5, ty, .1, standing ? 1 : .55);
  steer(p.mid, p.pel.x + b.f * 1, p.pel.y - b.torH * .5, .1, 1);
  steer(p.sh, p.pel.x + b.f * 2, p.pel.y - b.torH, .1, 1);
  if (B.attached(b, 'head')) steer(p.head, p.sh.x + b.f * (1.2 + b.look * 3), p.sh.y - b.nk, .1, 1);
  // straight legs: knees sit on the line from hip to ankle, a touch forward
  if (standing) for (const n of ['B', 'F']) {
    if (!B.attached(b, 'shin' + n)) continue;
    const kn = p['kn' + n], an = p['an' + n], u = (b.legH - b.legS) / b.legH;
    steer(kn, lerp(p.pel.x, an.x, u) + b.f * 1.5, lerp(p.pel.y, an.y, u), .12, 1);
  }
  if (!standing) { // tuck the feet under while getting up
    for (const n of ['B', 'F']) { const a = p['an' + n]; const vx = a.x - a.px; a.px = a.x - lerp(vx, clamp((p.pel.x + (n === 'B' ? -4 : 4) * b.f - a.x) * .05, -.6, .6), g); }
  }
};
})();
