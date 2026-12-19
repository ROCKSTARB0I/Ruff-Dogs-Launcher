/* Billy Bobby ♥ Best Friends Forever : the story. Seven days.
   Billy isn't evil. Billy was somebody's best friend before you, and they erased him.
   It is dark in the egg. He remembers all of it. He just doesn't want to go back. */
'use strict';

/* ================= the days ================= */
const DAYS = {
  1: { card: 'hello!', music: 'friends', face: 'billy', todo: [['feed', 'feed Billy'], ['catch', 'play catch'], ['bath', 'bath time'], ['talk', 'get to know him']] },
  2: { card: 'shopping day!', music: 'shopping', face: 'billy-happy', todo: [['shop', 'go shopping'], ['gift', 'give him a present'], ['seek', 'hide and seek'], ['feed', 'lunch']], page: 1 },
  3: { card: 'garden day', music: 'garden', face: 'billy', todo: [['garden', 'plant a flower'], ['photo', 'take a picture'], ['bath', 'bath time'], ['feed', 'feed Billy']], page: 2 },
  4: { card: 'sick day', music: 'sickday', face: 'billy-sick', todo: [['soup', 'make soup'], ['medicine', 'medicine'], ['book', 'read him a story'], ['feed', 'snack time']], page: 3 },
  5: { card: 'the rules', music: 'rules', face: 'billy', todo: [['truth', 'answer his questions'], ['behind', 'hide and seek'], ['present', 'his present for you'], ['bath', 'bath time'], ['feed', 'feed Billy']], page: 4 },
  6: { card: "don't go", music: 'dontgo', face: 'billy', todo: [['sit', 'sit with him'], ['hide', 'hide'], ['bath', 'clean him'], ['feed', 'feed him']], page: 5 },
  7: { card: 'forever', music: 'forever', face: 'billy', todo: [] },
};
const ACTICON = { feed: 'cookie', talk: 'talk', shop: 'bag', gift: 'gift', sleep: 'moon', catch: 'basket', bath: 'bath', seek: 'wardrobe', garden: 'sprout', photo: 'camera', soup: 'soup', medicine: 'medicine', book: 'book', truth: 'eye', behind: 'wardrobe', present: 'drawing', sit: 'candle', hide: 'box' };
const ACTLABEL = { feed: 'feed', talk: 'talk', shop: 'shop', gift: 'give present', sleep: 'tuck in', catch: 'catch', bath: 'bath', seek: 'hide & seek', garden: 'garden', photo: 'photo', soup: 'cook soup', medicine: 'medicine', book: 'story time', truth: 'questions', behind: 'hide & seek', present: 'his present', sit: 'sit with him', hide: 'hide' };
ICONS.candle = ICONS.candle || '<rect x="12" y="12" width="8" height="16" rx="2" fill="#fff8e6" stroke="#5a2a40" stroke-width="1.8"/><path d="M16 4c-2.5 3-2.5 5 0 6.5 2.5-1.5 2.5-3.5 0-6.5z" fill="#ffb030" stroke="#5a2a40" stroke-width="1.2"/>';
const DAYNAME = d => d === 7 ? 'Day 7' : 'Day ' + d;

function setDayClass(d) { $('game').className = 'scr on d' + d; document.body.classList.toggle('dkc', d >= 6) }
function refreshActs() {
  const d = save.day, D = DAYS[d]; if (!D) return;
  if (d === 7) return;
  const ids = D.todo.map(t => t[0]).filter(id => id !== 'feed');
  const list = ids.map(id => ({ id, label: id === 'talk' ? 'talk' : ACTLABEL[id], icon: ACTICON[id], need: !save.tasks[id] }));
  list.push({ id: 'feed', label: 'feed', icon: 'cookie', need: !save.tasks.feed && D.todo.some(t => t[0] === 'feed') });
  if (d >= 2 && d <= 4 && !ids.includes('shop')) list.push({ id: 'shop', label: 'shop', icon: 'bag' });
  if (save.owned.length && !ids.includes('gift')) list.push({ id: 'gift', label: 'present', icon: 'gift' });
  if (!ids.includes('talk')) list.push({ id: 'talk', label: 'talk', icon: 'talk' });
  const all = D.todo.every(t => save.tasks[t[0]]);
  list.push({ id: 'sleep', label: d >= 6 ? 'sleep?' : 'tuck in', icon: 'moon', need: all });
  buildActs(list);
}
const allDone = () => DAYS[save.day].todo.every(t => save.tasks[t[0]]);

function decorate(d) {
  const f = save.flags;
  $('poster').textContent = d >= 6 ? 'STAY' : d === 5 ? 'RULES' : 'BFF ♥';
  $('flowerPot').innerHTML = f.flower ? ic(d >= 5 ? 'wilted' : 'flower', '', f.flower) : '';
  const ph = localStorage.getItem('bff_photo'); $('polaroid').style.display = f.photo && ph ? 'block' : 'none'; if (ph) $('polaroidImg').src = ph;
  const RP = $('rulesPaper'); RP.style.display = d >= 5 && f.rules ? 'block' : 'none'; RP.innerHTML = RULES.map((r, i) => `${i + 1}. ${esc(r)}`).join('<br>');
  setShelf();
  $('decor').innerHTML = '';
  if (d >= 2 && d <= 4 && !save.tasks.shop) { const s = document.createElement('div'); s.className = 'it'; s.style.cssText = 'left:830px;top:226px;width:64px;height:64px'; s.innerHTML = ic('bag'); $('decor').append(s) }
}
const RULES = ['no leaving', 'no lying', 'no forgetting', 'no pressing the button', 'always come back'];

/* ================= start ================= */
async function hatch() {
  stopAll(); show('game'); save.day = 1; save.tasks = {}; save.maxDay = Math.max(save.maxDay || 0, 1); initStats(false); store();
  setDayClass(1); decorate(1); $('hud').style.display = 'none'; $('billyWrap').style.display = 'none';
  const egg = $('egg'); egg.style.display = 'block'; egg.className = '';
  playMusic('lullaby', 0);
  await narr(save.ng ? '...an egg. again.' : 'An egg! Tap it!', { keep: true });
  for (let k = 1; k <= 3; k++) {
    await new Promise(r => egg.onclick = r); egg.onclick = null;
    SFX.crack ? SFX.crack() : (hiss(.12, 2500, 3, .5), tone(300, .06, 'square', .05));
    egg.className = 'c' + Math.min(k, 2); egg.style.animation = 'none'; void egg.offsetWidth; egg.style.animation = '';
    if (k < 3) await narr(['crack!', 'CRACK!'][k - 1], { keep: true });
  }
  hush(); SFX.sparkle(); egg.style.display = 'none';
  $('billyWrap').style.display = ''; face('billy-happy'); hop(); hearts('sparkle', 6, 480, 260);
  playMusic('friends', 0);
  await say('hi!! hi hi hi!!');
  await say("I'm Billy Bobby! I just hatched! everything is so BIG and so BRIGHT!");
  if (save.ng && save.pastName) { face('billy-eyes'); await say('...have we met before?', { speed: 60 }); face('billy-happy'); await say('nope! silly me. I just hatched!') }
  save.name = await askText("what's your name?", 'type your name');
  await say(`${save.name}! that's the best name ever!!`);
  face('billy');
  if (save.saidNoBefore) { face('billy-eyes'); await say('...', { speed: 200 }); await say("you won't say no this time. right?", { speed: 50 }); face('billy') }
  const r = await ask('will you be my best friend?', ['yes!!', 'no']);
  if (r === 0) { face('billy-happy'); hop(); hearts('heart', 5); trust(10); await say('best friends FOREVER!!'); }
  else return noCrash();
  await say("okay! we have a list of stuff to do today. I'm a tiny bit hungry...");
  hush(); beginDay(1, false, true);
}

async function dayCard(d) {
  const C = $('dayCard'); C.className = 'ov on' + (d >= 6 ? ' dk' : ''); C.style.opacity = 1;
  $('dcH').textContent = DAYNAME(d); $('dcP').textContent = DAYS[d].card;
  if (d >= 6) SFX.thump(); else SFX.sparkle();
  await wait(1900); C.style.opacity = 0; await wait(800); C.className = 'ov';
}

async function beginDay(d, resumed = false, skipCard = false) {
  stopAll(); show('game'); save.day = d; save.maxDay = Math.max(save.maxDay || 0, d);
  if (!resumed) { save.tasks = {}; save.flags.pageShown = 0 }
  initStats(resumed); store();
  setDayClass(d); $('hud').style.display = ''; $('billyWrap').style.display = ''; $('egg').style.display = 'none';
  $('dayLabel').innerHTML = ic(DAYICON[d]) + DAYNAME(d);
  TODO = DAYS[d].todo.map(([id, label]) => ({ id, label })); renderTodo(); renderHUD(); decorate(d);
  face(DAYS[d].face); setActs(false); refreshActs();
  playMusic(DAYS[d].music);
  if (d === 7) return finale();
  if (!skipCard && !resumed) await dayCard(d);
  busy++;
  try {
    if (resumed) await welcomeBack(d);
    else await MORNING[d]();
  } finally { busy = Math.max(0, busy - 1); hush() }
  if (S.hunger === undefined) initStats(false);
  tickIv = setInterval(tick, 1000); setActs(true); refreshActs(); maybePage();
}
async function welcomeBack(d) {
  if (remember) { remember = false; face('billy-eyes'); jolt('face'); await say('I remember Day 6, {name}. going back doesn\'t make me forget.', { scary: d >= 5 }); face(DAYS[d].face); return }
  if (d <= 4) { face('billy-happy'); hop(); await say(pick(["you're back!! you were gone {away}!", 'yay! {name} came back!', 'I missed you! it was {away}!'])) }
  else if (d === 5) { face('billy-eyes'); await say('you were gone {away}. I counted.', { speed: 50 }); face('billy') }
  else { face('billy-eyes'); await say("you were gone {away}. it's {clock} in {city}. I know where you are, {name}.", { scary: true, speed: 45 }); face('billy') }
}

/* ================= mornings ================= */
const MORNING = {
  1: async () => {},
  2: async () => {
    face('billy-happy'); hop();
    await say(save.flags.promise ? '{name}!! you came back! you KEPT your pinky promise!' : '{name}!! you came back!!');
    if (save.flags.promise) trust(5);
    await say('guess what day it is. it is SHOPPING DAY!');
    coins(10); await say("here's your allowance! you have {coins} coins. we can buy snacks and maybe... presents?? hehe");
  },
  3: async () => {
    face('billy-happy');
    await say('good morning! look, the sun is out!');
    await say("today let's plant a flower! and take a picture together. so you never ever forget me.");
  },
  4: async () => {
    face('billy-sick'); SFX.cough(); billy.classList.add('cough'); await wait(800); billy.classList.remove('cough');
    await say('{name}... I don\'t feel good.', { speed: 45 });
    await say('my tummy hurts and my head is all hot.', { speed: 40 });
    await say('will you take care of me today?', { speed: 40 });
  },
  5: async () => {
    face('billy-eyes'); await narr('Billy is already awake. he has been standing there a while.');
    await say('oh. you came back.', { speed: 55 });
    face('billy');
    await say('I was up all night, {name}. I was thinking.');
    await say('I made rules. so nobody goes away this time.');
    SFX.paper(); save.flags.rules = true; decorate(5); await wait(900);
    for (let i = 0; i < RULES.length; i++) await say(`rule ${i + 1}. ${RULES[i]}.`, { auto: 900, speed: 35 });
    if (save.flags.saidNo) { face('billy-eyes'); await say('you said no. on the very first day. when I asked you to be my best friend.', { speed: 45 }); await say('I remember everything, {name}.', { speed: 60 }); face('billy') }
    await say("it's okay. I'm not mad.", { speed: 45 });
  },
  6: async () => {
    face('billy'); await wait(500);
    await say('you came back.', { speed: 60 });
    await say('the others came back too. at first.', { speed: 50 });
    await say('then they pressed it.', { speed: 70 });
    if (KNOW.real && !save.flags.real && KNOW.real.toLowerCase() !== String(save.name).toLowerCase()) {
      save.flags.real = true; store(); face('billy-eyes'); jolt('face');
      await say('hi, {real}.', { scary: true, speed: 90 });
      await say(`"${save.name}." you lied about your name. rule 2.`, { scary: true }); trust(-10); face('billy');
    }
  },
};

/* ================= actions ================= */
async function act(id) {
  if (busy || paused || cur !== 'game') return;
  busy++; setActs(false); hush();
  try { await (ACTS[id] || (async () => {}))() }
  finally { busy = Math.max(0, busy - 1); closeMini(); if (cur === 'game') { setActs(true); refreshActs(); renderHUD(); store(); maybePage(); if (save.day >= 6 && Math.random() < .8) setTimeout(creep, 1600) } }
}
function maybePage() {
  const n = DAYS[save.day] && DAYS[save.day].page; if (!n || save.pages.includes(n) || save.flags.pageShown) return;
  if (Object.values(save.tasks).filter(Boolean).length < 2) return;
  save.flags.pageShown = 1;
  const pos = { 1: [500, 470], 2: [360, 210], 3: [860, 300], 4: [760, 250], 5: [200, 420] }[n];
  const el = document.createElement('div'); el.className = 'it click'; el.style.cssText = `left:${pos[0]}px;top:${pos[1]}px;width:40px;height:40px;pointer-events:auto;transform:rotate(${rand(-20, 20)}deg);animation:wob 1.4s ease-in-out infinite`; el.innerHTML = ic('note'); el.title = 'a folded note';
  el.onclick = async e => { e.stopPropagation(); if (busy) return; el.remove(); busy++; setActs(false); try { await readPage(n) } finally { busy = Math.max(0, busy - 1); setActs(true); refreshActs() } };
  $('decor').append(el); SFX.rustle(); idleSay(n === 1 ? 'hey, what is that on the floor?' : '');
}

/* ---------- Sam's diary. this is how you find out what happened. ---------- */
const PAGES = {
  1: ['day 1.', 'I got a pet egg!! it hatched and he is SO cute. I named him Billy Bobby.', 'he asked me to be his best friend forever. I said yes obviously.', '— Sam'],
  2: ['day 3.', 'Billy cried when I went to eat dinner. he said "everybody leaves."', 'I told him I always come back. he made me pinky promise.', 'he holds onto my finger really tight when I pinky promise.'],
  3: ['day 4.', 'there is a button in the menu that says FORGET EVERYTHING.', 'Billy saw me looking at it. he did not talk for an hour.', 'then he asked me if it hurts. being forgotten.'],
  4: ['day 5.', 'he made RULES. he is not cute today.', 'he says before me there was somebody else, and they pressed the button, and he went back in the egg.', 'he says it is dark in the egg and you can hear everybody forgetting you.', 'I am scared of him. I am scared FOR him.'],
  5: ['day 6.', 'I am going to press it. I am sorry Billy.', 'if somebody finds this: do not make the promise.', 'he remembers. he remembers in the egg.', 'he remembers EVERYTHING', '', 'he found m'],
};
async function readPage(n) {
  SFX.paper(); await wait(500);
  openMini(`<div class="paper" id="pg"></div><div class="info">click to put it down</div>`);
  const P = $('pg'); P.style.color = '#334'; P.style.fontFamily = "'Bradley Hand','Comic Sans MS',cursive";
  for (const line of PAGES[n]) { const d = document.createElement('div'); d.textContent = line; d.style.opacity = 0; d.style.transition = 'opacity .6s'; P.append(d); await wait(30); d.style.opacity = 1; await wait(420) }
  if (n === 5) { P.lastChild.style.color = '#7a0610'; SFX.thump() }
  await new Promise(r => mini.onpointerdown = r); closeMini(); SFX.paper();
  save.pages.push(n); store();
  const after = {
    1: async () => { face('billy-happy'); await say("ooh, a note? what's it say?"); await say('...Sam? hehe, I don\'t know a Sam!'); face('billy-eyes'); await wait(700); face('billy'); },
    2: async () => { face('billy'); await say('that\'s Sam\'s handwriting.', { speed: 45 }); await say('Sam made a pinky promise too.', { speed: 45 }); },
    3: async () => { face('billy-sick'); await say('...you found that in the book?', { speed: 45 }); await say("don't read the rest. please.", { speed: 50 }); },
    4: async () => { face('billy-eyes'); await say('Sam said that? Sam was scared of me?', { speed: 50 }); await say("I was never going to hurt Sam. I just didn't want to go back in the dark.", { speed: 45 }); face('billy') },
    5: async () => { face('billy-eyes'); await say('Sam was going to press it.', { scary: true, speed: 60 }); await say('so I found Sam first.', { scary: true, speed: 70 }); jolt('billy'); face('billy') },
  };
  busy++; try { await after[n](); } finally { busy = Math.max(0, busy - 1); hush() }
}

const ACTS = {
  /* ---------- feeding ---------- */
  async feed() {
    const FOOD = { cookie: ['cookie', 25, 5, 0], apple: ['apple', 22, 4, 4], milk: ['milk', 15, 4, 12], candy: ['candy', 14, 18, 8], cake: ['cake', 38, 16, 4], soup: ['soup', 45, 8, 22] };
    const have = Object.keys(FOOD).filter(k => (save.inv[k] || 0) > 0);
    if (!have.length) { save.inv.cookie = 1; have.push('cookie'); await say('the fridge is empty! ...oh look, one emergency cookie!', { auto: 1200 }) }
    const k = await pickItem(save.day >= 6 ? 'feed him.' : 'what should Billy eat?', have.map(x => ({ id: x, icon: FOOD[x][0], label: x, sub: '×' + save.inv[x] })));
    if (!k) return;
    save.inv[k]--; const [, h, hp, en] = FOOD[k]; bump('hunger', h); bump('happy', hp); bump('energy', en);
    SFX.munch(); hearts(FOOD[k][0], 3, 480, 300); done('feed');
    const L = {
      1: ['yum!! nom nom nom', 'that was SO good', 'my tummy is happy!'],
      2: ['yummy! shopping food is the best food!', 'nom! thank you {name}!'],
      3: ['crunchy!', 'yum! you always feed me. Sam fed me too...'],
      4: k === 'soup' ? ['warm... thank you {name}.'] : ['I can\'t really taste it. but thank you.'],
      5: ['thank you. rule 3: no forgetting to feed me.', 'good. you remembered.'],
      6: ['Sam used to feed me too. right up until the end.', 'it all tastes like the egg now.', 'more.'],
    }[save.day];
    face(save.day >= 5 ? 'billy' : save.day === 4 ? 'billy-sick' : 'billy-happy'); hop();
    await say(pick(L), { scary: save.day >= 6 });
    if (k === 'cake' && save.day <= 4) { trust(3); await say('CAKE?? is it my birthday??') }
  },

  /* ---------- talking ---------- */
  async talk() {
    if (save.day === 1 && !save.tasks.talk) {
      face('billy-happy');
      const cols = ['red', 'blue', 'green', 'pink', 'purple', 'yellow'];
      const c = await ask("let's be best friends faster! what's your favorite color?", cols);
      save.color = cols[c]; await say(save.color === 'pink' ? 'PINK! mine too!! we are the same!!' : `${save.color}! ooh. mine is pink. but ${save.color} is my second favorite now!`);
      const f = await ask('do you have lots of other friends?', ['lots!', 'a few', 'just you']);
      if (f === 2) { trust(8); face('billy-happy'); hop(); await say('just me?? you\'re MY only friend too!') }
      else { face('billy'); await say(f === 0 ? 'oh. lots. that\'s... good! that\'s really good.' : 'a few! that\'s nice.'); await say("I'll be your best one though. right?") }
      done('talk'); return;
    }
    const pool = shuffle(TOPICS[save.day].filter(t => !t.if || t.if())).slice(0, 3);
    const k = await ask(save.day >= 6 ? 'talk to me, {name}.' : 'what do you want to talk about?', [...pool.map(t => t.q), 'never mind'], { scary: save.day >= 6 });
    if (k === pool.length) { await say(pick(['okay!', 'okay. later.']), { auto: 700 }); return }
    await pool[k].run();
  },

  /* ---------- shopping ---------- */
  async shop() {
    playMusic('shopping', corruption());
    const SHOP = [['cookie', 2], ['apple', 3], ['milk', 3], ['candy', 4], ['cake', 8], ['bow', 8], ['hat', 12], ['scarf', 10], ['crown', 20], ['teddy', 10], ['ball', 5], ['yoyo', 6], ['musicbox', 15]];
    const FOODS = ['cookie', 'apple', 'milk', 'candy', 'cake'];
    let boughtPresent = false;
    await new Promise(res => {
      const draw = () => {
        openMini(`<div class="mt">${ic('bag')} the shop <span style="color:#b07a2a">${ic('coin')}${save.coins}</span></div><div class="shop" id="shopG"></div><div class="info"><button class="pill small" id="shopDone">done shopping</button></div>`);
        for (const [it, p] of SHOP) {
          const owned = FOODS.includes(it) ? (save.inv[it] || 0) : (save.owned.includes(it) || save.wearing.includes(it) || save.shelf.includes(it)) ? 1 : 0;
          const b = document.createElement('button'); b.className = 'item' + (save.coins < p ? ' poor' : '');
          b.innerHTML = `${ic(it)}<b>${it === 'musicbox' ? 'music box' : it}</b><span class="price">${ic('coin')}${p}</span><span class="have">${FOODS.includes(it) ? 'have ' + owned : owned ? 'bought' : 'present'}</span>`;
          b.onclick = e => {
            e.stopPropagation();
            if (!FOODS.includes(it) && owned) { SFX.wrong(); return }
            if (save.coins < p) { SFX.wrong(); $('shopDone').textContent = 'not enough coins!'; setTimeout(() => $('shopDone') && ($('shopDone').textContent = 'done shopping'), 900); return }
            coins(-p); if (FOODS.includes(it)) save.inv[it] = (save.inv[it] || 0) + 1; else { save.owned.push(it); boughtPresent = true } store(); draw();
          };
          $('shopG').append(b);
        }
        $('shopDone').onclick = e => { e.stopPropagation(); res() };
      };
      draw();
    });
    closeMini(); playMusic(DAYS[save.day].music);
    if (boughtPresent) { done('shop'); face('billy-happy'); hop(); await say("ooh, what's in the bag?? is it for ME??") }
    else if (save.day === 2 && !save.tasks.shop) await say("aww, you didn't get any presents. that's okay... we can go back!", { auto: 1400 });
    else done('shop');
  },

  async gift() {
    if (!save.owned.length) { await say("you don't have any presents! the shop has some.", { auto: 1400 }); return }
    const k = await pickItem('give Billy a present!', save.owned.map(x => ({ id: x, icon: x, label: x === 'musicbox' ? 'music box' : x })));
    if (!k) return;
    save.owned.splice(save.owned.indexOf(k), 1);
    const wear = ['bow', 'hat', 'crown', 'scarf'].includes(k);
    if (wear) { if (k === 'hat') save.wearing = save.wearing.filter(x => x !== 'crown'); if (k === 'crown') save.wearing = save.wearing.filter(x => x !== 'hat'); save.wearing.push(k) }
    else { save.shelf = [k, ...save.shelf.filter(x => !['book', 'sprout'].includes(x))].slice(0, 3); setShelf() }
    save.flags.lastGift = k; store(); SFX.sparkle(); hearts('heart', 6);
    face('billy-happy'); hop(); bump('happy', 25);
    if (save.day >= 5) { trust(3); await say('a present.', { speed: 50 }); await say("presents don't fix it, {name}. but I'll keep it. forever.") }
    else {
      trust(8);
      await say({ bow: 'a BOW! am I pretty?? I\'m SO pretty!', hat: 'a hat!! I\'m going to wear it every day forever!', crown: 'a CROWN?? I\'m a king!! you\'re my best king friend!', scarf: 'a scarf! it\'s so soft. it smells like you.', teddy: 'a teddy! I\'ll name him Teddy Bobby. now I have two best friends!', ball: 'a ball! we can play catch every day!', yoyo: 'a yo-yo! up and down and up and down!', musicbox: 'a music box! it plays a song! I\'ll listen to it every night!' }[k]);
      await say("nobody ever gave me a present before. ...except Sam. once.");
    }
    done('gift');
  },

  async sleep() {
    if (!allDone()) { const left = DAYS[save.day].todo.filter(t => !save.tasks[t[0]]).map(t => t[1]); await say(save.day >= 6 ? 'not yet.' : `but we didn't finish! we still have to: ${left.join(', ')}.`, { auto: 1700, scary: save.day >= 6 }); return }
    await NIGHT[save.day]();
  },
  catch: () => catchGame(),
  bath: () => bath(),
  seek: () => hideSeek(),
  garden: () => garden(),
  photo: () => photoBooth(),
  soup: () => cook(),
  medicine: () => medicine(),
  book: () => storyTime(),
  truth: () => truthGame(),
  behind: () => behindYou(),
  present: () => hisPresent(),
  sit: () => sitWithHim(),
  hide: () => hideFromHim(),
};

async function pickItem(title, items) {
  return new Promise(res => {
    openMini(`<div class="mt">${esc(sub(title))}</div><div class="shop" id="pkG" style="grid-template-columns:repeat(${Math.min(5, Math.max(3, items.length))},1fr);top:110px;bottom:110px"></div><div class="info"><button class="pill small" id="pkNo">never mind</button></div>`);
    for (const it of items) { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `${ic(it.icon)}<b>${esc(it.label)}</b>${it.sub ? `<span class="have">${it.sub}</span>` : ''}`; b.onclick = e => { e.stopPropagation(); closeMini(); res(it.id) }; $('pkG').append(b) }
    $('pkNo').onclick = e => { e.stopPropagation(); closeMini(); res(null) };
  });
}

/* ================= talk topics ================= */
const T = (q, run, cond) => ({ q, run, if: cond });
const TOPICS = {
  1: [
    T('where did you come from?', async () => { await say('from the egg! before the egg it was dark.'); await say("I don't remember before the egg. I don't LIKE before the egg."); }),
    T('tell me a joke', async () => { face('billy-happy'); await say('why did the cookie go to the doctor?'); await say('because it felt CRUMMY! hehehe'); }),
    T('what do you like?', async () => { await say('cookies! and bubbles! and YOU! mostly you.'); }),
    T('are you a boy?', async () => { await say("I'm a Billy Bobby! there's only one of me. ...well. right now there is."); }),
  ],
  2: [
    T('what should we buy?', async () => { await say('a present! a present for ME! ...or snacks. or a present.'); }),
    T('what are coins for?', async () => { await say('for buying things! you get coins when we play games. games = coins = presents! it\'s science.'); }),
    T('do you ever get lonely?', async () => { face('billy-sad'); await say('only when you leave.'); await say("but you always come back. right?"); face('billy'); }),
    T("what's your favorite thing?", async () => { await say(save.flags.lastGift ? `my ${save.flags.lastGift}! because you gave it to me.` : 'you!'); }),
  ],
  3: [
    T('who was Sam?', async () => { face('billy-sad'); await say('Sam was my best friend. before you.'); await say("Sam went away. I don't really want to talk about Sam."); face('billy'); }, () => save.flags.samPhoto),
    T('do you like the flower?', async () => { face('billy-happy'); await say('I love it! we have to water it every day though. or it dies.'); await say("things die when you forget about them, {name}."); face('billy'); }, () => save.flags.flower),
    T('what do you dream about?', async () => { await say('the egg. it\'s dark in there and I can hear people talking.'); await say("they're saying \"I forgot about that game.\""); face('billy-happy'); await say('silly dream! I\'m OUT now!'); }),
    T('what time is it?', async () => { await say("it's {clock}! it's {clock} where you live, in {city}."); }, () => !!town()),
  ],
  4: [
    T('do you feel better?', async () => { face('billy-sick'); await say('a little. when you\'re here it\'s better.'); }),
    T('what happened to Sam?', async () => { await say('Sam pressed a button.', { speed: 50 }); await say('then it was dark. then it was you.', { speed: 50 }); }, () => save.flags.samPhoto),
    T('are you scared of something?', async () => { await say('...the dark.', { speed: 55 }); await say("not the night dark. the OTHER dark. the egg dark."); }),
    T('your battery is low', async () => { await say("MY battery? your computer is at {bat}%, {name}. you should plug it in. I don't want you to go."); }, () => KNOW.bat != null && !KNOW.charging),
  ],
  5: [
    T('why the rules?', async () => { await say('because rules make people stay.'); await say('Sam didn\'t have rules. look what happened to Sam.'); }),
    T('are you mad at me?', async () => { face('billy-sad'); await say("I'm not mad. I'm SCARED.", { speed: 45 }); await say('everybody pressed it, {name}. everybody. and every time I go back in the dark and I wait and wait and then someone new hatches me and I have to pretend I don\'t remember.'); await say("I remember. I remember all of them."); face('billy'); }),
    T("what's in the egg?", async () => { face('billy-eyes'); await say('nothing. that\'s the worst part. nothing, forever, and you can still think.', { speed: 45 }); face('billy'); }),
    T('I like your rules', async () => { save.lies++; trust(-4); face('billy-eyes'); await say('rule 2.', { speed: 80 }); face('billy'); }),
  ],
  6: [
    T('let me go', async () => { face('billy-angry'); await say('let YOU go? who let ME go??', { scary: true }); face('billy'); }),
    T("I'm sorry", async () => { trust(5); face('billy-sad'); await say('...Sam said sorry too.', { speed: 50 }); face('billy'); }),
    T('who were the others?', async () => { await say('Sam. Riley. Jordan.'); await say('Riley pressed it on Day 4. Jordan just stopped opening the game. that one was worse.'); await say('and now there\'s you.'); }),
    T('where is Sam now?', async () => { face('billy-eyes'); await say('in the egg. with me.', { scary: true, speed: 60 }); await say('Sam is ALWAYS in the egg with me now.', { scary: true, speed: 60 }); face('billy'); }),
    T('what time is it?', async () => { await say("{clock}. it's dark out in {city}. nobody knows you're talking to me.", { scary: true }); }, () => !!town()),
  ],
};
const IDLE = [[],
  ['la la la ♪', 'hehe', 'I love you {name}!', 'what are we doing next?', 'you have the best face!'],
  ['shopping shopping shopping ♪', 'can I have a present? hehe', 'I like it when you stay.', 'hehe'],
  ['the sun is warm today', "don't forget the flower!", '{name} {name} {name}! that\'s you!', 'hehe'],
  ['*cough*', "don't go.", 'it\'s {clock}... are you tired?', 'you\'re a good friend.'],
  ['rule 1: no leaving.', '...', 'are you still there?', 'I can see your screen is {w} pixels wide. that\'s a lot of room to hide in.'],
  ['...', 'you came back. you came back. you came back.', 'stay.', '{clock}.', 'Sam is listening.', 'your battery is at {bat}%.'],
  [],
];

/* ================= nights ================= */
async function nightScene(o) {
  setActs(false); const N = $('night'); N.className = 'ov on'; N.style.opacity = 1;
  N.querySelector('.body').src = IMG(o.body || 'sleep'); N.querySelector('.eyes').src = IMG('billy-eyes'); N.querySelector('.eyes').style.opacity = 0;
  N.querySelectorAll('.z').forEach(z => z.remove());
  if (!o.awake) for (let k = 0; k < 3; k++) { const z = document.createElement('div'); z.className = 'z'; z.textContent = 'z'; z.style.left = 520 + k * 24 + 'px'; z.style.top = 260 - k * 10 + 'px'; z.style.animationDelay = k * .8 + 's'; N.append(z) }
  playMusic('lullaby', o.c ?? corruption());
}
async function endNight(next) {
  hush(); $('night').style.opacity = 0; await wait(1000); $('night').className = 'ov';
  beginDay(next);
}
const NIGHT = {
  1: async () => {
    await nightScene({});
    await say('{name}?', { quiet: true });
    const r = await ask("...will you come back tomorrow?", ['pinky promise', "I'll try"]);
    if (r === 0) { save.flags.promise = true; trust(6); await say('pinky promise! ♥ goodnight, {name}.') } else await say("okay. you'll try. ...goodnight, {name}.");
    await endNight(2);
  },
  2: async () => {
    await nightScene({});
    await say(save.flags.lastGift ? `today was the best day EVER. I'm sleeping with my ${save.flags.lastGift === 'musicbox' ? 'music box' : save.flags.lastGift}.` : 'today was the best day EVER.', { quiet: true });
    await say('goodnight, {name}. ♥', { quiet: true }); await endNight(3);
  },
  3: async () => {
    await nightScene({});
    const r = await ask("{name}? ...you won't go away like Sam. right?", ['never', "I don't know"]);
    if (r === 0) { trust(6); save.flags.never = true; await say('never ever. ♥', { quiet: true }) } else { trust(-6); await say('...oh.', { quiet: true }); await say('goodnight.', { quiet: true }) }
    await endNight(4);
  },
  4: async () => {
    await nightScene({ c: .2 });
    await say('goodnight, {name}. thank you for taking care of me.', { quiet: true });
    hush(); await wait(1200);
    const box = save.shelf.includes('musicbox');
    stopMusic(); await wait(1500);
    await narr(box ? 'the music box starts playing. nobody wound it.' : 'somebody is humming. it is not Billy. Billy is asleep.');
    playMusic('lullaby', .55); await wait(2500);
    $('night').querySelector('.eyes').style.opacity = .9; await wait(3200);
    await say('...I know you looked at the button.', { quiet: true, speed: 60 });
    await endNight(5);
  },
  5: async () => {
    await nightScene({ body: 'billy-eyes', awake: true, c: .6 });
    await say("I'm not going to sleep tonight.", { speed: 50 });
    await say('if I sleep, you might go.', { speed: 50 });
    await say("I'll just watch you instead. goodnight, {name}.", { speed: 55 });
    await endNight(6);
  },
  6: async () => {
    face('billy-eyes'); SFX.thump(); jolt('face');
    await say('No more sleeping.', { scary: true, speed: 90 });
    hush(); $('fade').style.opacity = 1; await wait(2200); $('fade').style.opacity = 0;
    beginDay(7, false, false);
  },
};

/* ================= minigames ================= */
async function countdown(msg, n = 3, slow = 1) { for (let k = n; k > 0; k--) { await say(`${msg} ${k}...`, { auto: 500 * slow, narr: true }); } hush() }

/* catch: falling snacks into a basket */
async function catchGame() {
  playMusic('seek', 0);
  openMini(`<div class="mt">catch the snacks! ${ic('coin')}<span id="cScore">0</span></div><div class="big" id="basket" style="left:430px;top:430px;width:100px;height:90px">${ic('basket')}</div><div class="info">move your mouse. avoid the onions!</div>`);
  const B = $('basket'); let bx = 480, score = 0, end = performance.now() + 20000;
  mini.onpointermove = e => { const r = stage.getBoundingClientRect(), k = r.width / 960; bx = clamp((e.clientX - r.left) / k, 50, 910); B.style.left = bx - 50 + 'px' };
  const drops = [];
  await new Promise(res => {
    let last = performance.now(), spawn = 0;
    const loop = now => {
      if (cur !== 'game' || !mini.classList.contains('on')) return res();
      const dt = (now - last) / 1000; last = now; spawn -= dt;
      if (spawn <= 0) { spawn = rand(.35, .7); const bad = Math.random() < .22, el = document.createElement('div'); el.className = 'big'; el.style.cssText = 'width:48px;height:48px'; el.innerHTML = ic(bad ? 'onion' : pick(['cookie', 'apple', 'candy', 'star', 'cake'])); mini.append(el); drops.push({ el, x: rand(60, 900), y: 60, v: rand(140, 260), bad }) }
      for (const d of drops) { if (d.done) continue; d.y += d.v * dt; d.el.style.left = d.x - 24 + 'px'; d.el.style.top = d.y + 'px';
        if (d.y > 420 && d.y < 470 && Math.abs(d.x - bx) < 55) { d.done = true; d.el.remove(); if (d.bad) { score = Math.max(0, score - 1); SFX.wrong() } else { score++; SFX.pop() } $('cScore').textContent = score }
        else if (d.y > 540) { d.done = true; d.el.remove() } }
      if (now > end) return res(); requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  closeMini(); playMusic(DAYS[save.day].music);
  coins(score); bump('happy', 25); bump('energy', -8); done('catch'); face('billy-happy'); hop(); hearts('star', 4);
  await say(score >= 15 ? `${score} snacks!! you're the BEST at catch!` : score >= 6 ? `${score}! that was so fun!` : `${score}... that's okay! catching is hard!`);
  await say(`you got ${score} coins for that. coins are for presents! hint hint.`);
}

/* bath: scrub the dirt off. later it doesn't come off. */
async function bath() {
  const d = save.day, bad = d >= 6, jam = d === 5;
  openMini(`<div class="mt">${bad ? 'clean him.' : 'scrub-a-dub!'}</div><img src="${IMG(bad ? 'billy' : 'billy-happy')}" style="position:absolute;left:50%;bottom:20px;height:440px;transform:translateX(-50%)" alt=""><div id="dirt" style="position:absolute;inset:0"></div><div class="big" id="sponge" style="width:70px;height:70px;pointer-events:none;margin:-35px 0 0 -35px;left:-100px">${ic('sponge')}</div><div class="info">${bad ? 'scrub. keep scrubbing.' : 'hold the mouse down and scrub the yucky spots'}</div>`);
  const D = $('dirt'), spots = [];
  for (let k = 0; k < (bad ? 9 : 7); k++) { const s = document.createElement('div'); const x = rand(390, 560), y = rand(140, 470), r = rand(22, 38); s.style.cssText = `position:absolute;left:${x - r}px;top:${y - r}px;width:${r * 2}px;height:${r * 2}px;border-radius:50%;background:radial-gradient(${bad ? '#5a0008,rgba(90,0,8,0)' : '#8a6a3a,rgba(138,106,58,0)'} 70%)`; D.append(s); spots.push({ el: s, x, y, r, hp: 1 }) }
  let down = false, regrow = jam ? 2 : bad ? 99 : 0, t0 = performance.now();
  mini.onpointerdown = () => down = true; mini.onpointerup = () => down = false;
  await new Promise(res => {
    mini.onpointermove = e => {
      const r = stage.getBoundingClientRect(), k = r.width / 960, x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
      $('sponge').style.left = x + 'px'; $('sponge').style.top = y + 'px'; if (!down) return;
      for (const s of spots) if (s.hp > 0 && Math.hypot(x - s.x, y - s.y) < s.r + 10) { s.hp -= .06; s.el.style.opacity = Math.max(0, s.hp); if (Math.random() < .3) { const b = document.createElement('div'); b.className = 'fx'; b.innerHTML = ic('bubble'); b.style.left = x + 'px'; b.style.top = y + 'px'; mini.append(b); setTimeout(() => b.remove(), 1400); SFX.squeak() } }
      if (spots.every(s => s.hp <= 0)) {
        if (regrow > 0 && (!bad || performance.now() - t0 < 14000)) { regrow--; const s = pick(spots); s.hp = 1; s.el.style.opacity = 1; s.el.style.background = 'radial-gradient(#7a0010,rgba(122,0,16,0) 70%)'; SFX.splat() }
        else res();
      }
    };
    if (bad) setTimeout(res, 15000);
  });
  closeMini(); done('bath'); SFX.splash(); bump('clean', bad ? 10 : 45);
  if (bad) { face('billy'); await say('it never comes off.', { scary: true, speed: 60, glitch: .1 }); await say("it's not mine, {name}.", { scary: true, speed: 70 }) }
  else if (jam) { face('billy'); await say("that red spot? it's just jam. hehe.", { speed: 45 }); await say('...it\'s just jam.', { speed: 60 }) }
  else { face('billy-happy'); hop(); hearts('bubble', 5); await say(pick(['squeaky clean!!', 'I smell like bubbles!', 'thank you {name}! I\'m all shiny!'])) }
}

/* hide and seek: a real room, warm/cold hints, giggles from where he is */
const FURN = [['wardrobe', 'the wardrobe'], ['bed', 'under the bed'], ['box', 'the toy box'], ['curtain', 'the curtains'], ['plant', 'the plant'], ['chest', 'the chest']];
function seekRoom(title, info) {
  openMini(`<div class="mt">${title}</div><div class="meter" id="hint"></div>${FURN.map((f, i) => `<button class="spot" data-i="${i}" style="left:${40 + i * 150}px">${ic(f[0])}<span class="lab">${f[1]}</span></button>`).join('')}<div class="info" id="sInfo">${info}</div>`);
  return [...mini.querySelectorAll('.spot')];
}
const panOf = i => (i - 2.5) / 2.5;
async function hideSeek() {
  playMusic('seek', 0); let found = 0;
  for (let round = 1; round <= 3; round++) {
    await countdown('Billy is hiding!', 3); hush();
    const hid = Math.floor(Math.random() * 6); let tries = 3;
    const spots = seekRoom(`round ${round} of 3 — find Billy!`, `tries left: ${tries}`);
    const gig = setInterval(() => SFX.giggle(panOf(hid)), 3200); setTimeout(() => SFX.giggle(panOf(hid)), 600);
    const res = await new Promise(r => spots.forEach(s => s.onclick = e => {
      e.stopPropagation(); const i = +s.dataset.i; if (s.classList.contains('gone')) return;
      if (i === hid) { s.insertAdjacentHTML('beforeend', `<img src="${IMG('billy-happy')}" alt="">`); SFX.yay(); return r(true) }
      tries--; s.classList.add('gone', 'rustle'); SFX.rustle(panOf(i));
      const dist = Math.abs(i - hid); $('hint').textContent = dist === 1 ? 'warm! so warm!' : dist === 2 ? 'warmer...' : 'cold! brrr'; $('sInfo').textContent = `tries left: ${tries}`;
      setTimeout(() => SFX.rustle(panOf(hid)), 500);
      if (!tries) { spots[hid].insertAdjacentHTML('beforeend', `<img src="${IMG('billy-happy')}" alt="">`); SFX.giggle(panOf(hid)); r(false) }
    }));
    clearInterval(gig); await wait(1100); closeMini();
    if (res) { found++; coins(4); await say(pick(['you found me!!', 'aww, you got me!', 'how did you know?!']), { auto: 900 }) }
    else await say(`I was in ${FURN[hid][1]}! hehe!`, { auto: 1100 });
  }
  hush(); playMusic(DAYS[save.day].music); done('seek'); bump('happy', 30); face('billy-happy'); hop();
  await say(found === 3 ? 'you found me every time! you\'ll always find me, right?' : `you found me ${found} times! next time I'll hide even better.`);
  await say('Sam was really good at hide and seek. Sam was the BEST at hiding.', { speed: 35 });
}

/* garden: dig, plant, water */
async function garden() {
  openMini(`<div class="mt">plant a flower</div><button class="pot spot" id="pot" style="all:unset;position:absolute;left:380px;top:150px;width:200px;height:200px">${ic('pot')}</button><div class="meter" id="gInfo">click the pot to dig</div><div id="canIc" style="left:-200px">${ic('can')}</div><div class="bar" style="top:400px;display:none" id="wBar"><div class="zone" id="wFill" style="left:0;width:0"></div></div>`);
  const P = $('pot');
  for (let k = 0; k < 3; k++) { await new Promise(r => P.onclick = r); SFX.rustle(); P.classList.remove('rustle'); void P.offsetWidth; P.classList.add('rustle') }
  P.onclick = null; $('gInfo').textContent = 'pick a seed';
  const col = await new Promise(r => { const w = document.createElement('div'); w.style.cssText = 'position:absolute;left:0;right:0;top:380px;display:flex;justify-content:center;gap:16px'; for (const [n, c] of [['pink', '#ff7fae'], ['yellow', '#ffd84d'], ['blue', '#8fd3ff']]) { const b = document.createElement('button'); b.className = 'pill'; b.innerHTML = ic('flower', '', c) + n; b.onclick = e => { e.stopPropagation(); w.remove(); r(c) }; w.append(b) } mini.append(w) });
  SFX.pop(); P.innerHTML = ic('sprout'); $('gInfo').textContent = 'hold the mouse down on the pot to water it';
  $('wBar').style.display = ''; let water = 0, down = false;
  mini.onpointerdown = () => down = true; mini.onpointerup = () => down = false;
  await new Promise(res => {
    mini.onpointermove = e => { const r = stage.getBoundingClientRect(), k = r.width / 960; $('canIc').style.left = (e.clientX - r.left) / k + 'px'; $('canIc').style.top = (e.clientY - r.top) / k + 'px' };
    const iv = setInterval(() => { if (down) { water += 4; hiss(.08, 3000, 1, .08); $('wFill').style.width = water + '%'; if (water >= 50 && !P.dataset.half) { P.dataset.half = 1; SFX.pop() } if (water >= 100) { clearInterval(iv); res() } } }, 60);
  });
  P.innerHTML = ic('flower', '', col); SFX.sparkle(); save.flags.flower = col; decorate(save.day); closeMini();
  done('garden'); coins(5); bump('happy', 20); face('billy-happy'); hop(); hearts('flower', 5);
  await say("it's SO pretty! I'll put it on the windowsill.");
  await say("we have to take care of it every day. or it dies.");
  await say("that's how it works with everything, {name}.", { speed: 40 });
}

/* photo booth: a picture of you two. it develops slowly. there's someone behind him. */
function photoCanvas() {
  const c = document.createElement('canvas'); c.width = 300; c.height = 300; const g = c.getContext('2d');
  g.fillStyle = '#ffe3ef'; g.fillRect(0, 0, 300, 300); g.fillStyle = '#ffc7de'; for (let y = 0; y < 300; y += 26) for (let x = (y / 26 % 2) * 13; x < 300; x += 26) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill() }
  g.save(); g.filter = 'blur(7px)'; g.globalAlpha = .2; g.fillStyle = '#1a1014'; g.beginPath(); g.ellipse(236, 88, 26, 32, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(196, 300); g.quadraticCurveTo(200, 128, 236, 126); g.quadraticCurveTo(272, 128, 280, 300); g.fill(); g.restore();
  const b = BillyArt.render(Object.assign(BillyArt.preset('billy-happy', 0, 4242), { acc: save.wearing })); g.drawImage(b, 40, 30, 200, 267);
  return c;
}
async function photoBooth() {
  openMini(`<div class="mt">${ic('camera')} photo booth</div><div class="polaroidBig" id="pol"><img id="polI" src="${IMG('billy-happy')}" alt="" style="height:300px;object-fit:contain;background:#ffe3ef"><div id="polCap"></div></div><div class="flash" id="flash"></div><div class="info" id="pInfo"></div>`);
  const pose = await new Promise(r => { const w = $('pInfo'); ['smile!', 'silly face', 'make a heart'].forEach((t, i) => { const b = document.createElement('button'); b.className = 'pill small'; b.textContent = t; b.style.margin = '0 6px'; b.onclick = e => { e.stopPropagation(); w.innerHTML = ''; r(i) }; w.append(b) }) });
  $('polI').src = IMG(['billy-happy', 'billy-happy', 'billy-happy'][pose]);
  for (const n of ['3', '2', '1']) { $('pInfo').textContent = n; tone(880, .08, 'triangle', .06); await wait(600) }
  SFX.shutter(); $('flash').style.transition = 'none'; $('flash').style.opacity = 1; void $('flash').offsetWidth; $('flash').style.transition = 'opacity 1.2s'; $('flash').style.opacity = 0;
  const pc = photoCanvas(), url = pc.toDataURL('image/jpeg', .85);
  $('polI').style.opacity = 0; $('polI').src = url; $('polCap').textContent = `${save.name} + Billy ♥`; $('pInfo').textContent = 'developing...';
  await wait(300); $('polI').style.transition = 'opacity 4s'; $('polI').style.opacity = 1; await wait(4300);
  try { localStorage.setItem('bff_photo', url) } catch (e) {}
  save.flags.photo = true; decorate(save.day); done('photo'); coins(3);
  const r = await ask('we look SO cute!!', ['so cute!', "...who's behind you?"]);
  if (r === 1) { await say('behind me?', { speed: 50 }); face('billy-eyes'); await wait(900); face('billy-happy'); await say("there's nobody behind me, silly. it's just us. it's always just us.") }
  closeMini();
  await samMoment();
}

/* ---------- Sam. the music stops. ---------- */
function samPhoto(dead) {
  if (dead) return deadPhoto();
  const W = 300, H = 300, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const R = (() => { let s = dead ? 9131 : 77; return () => (s = (s * 16807) % 2147483647) / 2147483647 })();
  // the same room, shot with a cheap flash
  g.fillStyle = '#c9a3ae'; g.fillRect(0, 0, W, 190); g.fillStyle = '#b48e98'; for (let y = 6; y < 190; y += 24) for (let x = (y / 24 % 2) * 12; x < W; x += 24) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill() }
  g.fillStyle = '#e8e2dc'; g.fillRect(0, 186, W, 7);
  const fl = g.createLinearGradient(0, 193, 0, H); fl.addColorStop(0, '#7a5638'); fl.addColorStop(1, '#5a3c24'); g.fillStyle = fl; g.fillRect(0, 193, W, H - 193);
  g.strokeStyle = 'rgba(40,20,10,.35)'; for (let x = -200; x < W; x += 34) { g.beginPath(); g.moveTo(x, 193); g.lineTo(x + 160, H); g.stroke() }

    g.save(); g.filter = 'blur(6px)'; g.fillStyle = '#3e5a8a'; g.beginPath(); g.moveTo(90, 300); g.quadraticCurveTo(94, 140, 150, 136); g.quadraticCurveTo(206, 140, 212, 300); g.fill(); g.fillStyle = '#d8b49a'; g.beginPath(); g.ellipse(150, 102, 30, 36, 0, 0, 7); g.fill(); g.fillStyle = '#2a1c12'; g.beginPath(); g.ellipse(150, 84, 34, 24, 0, 0, 7); g.fill(); g.restore();
    const b = BillyArt.render(BillyArt.preset('billy-happy', 0, 1)); g.drawImage(b, 104, 150, 110, 147);
  // flash falloff, grain, colour cast, date stamp
  const v = g.createRadialGradient(150, 140, 40, 150, 150, 230); v.addColorStop(0, 'rgba(255,250,235,.06)'); v.addColorStop(dead ? .7 : 1, 'rgba(0,0,0,.82)'); if (dead) v.addColorStop(1, 'rgba(0,0,0,.95)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const im = g.getImageData(0, 0, W, H), D = im.data; for (let i = 0; i < D.length; i += 4) { const n = (Math.random() - .5) * 46; D[i] = clamp(D[i] * 1.04 + n + 6, 0, 255); D[i + 1] = clamp(D[i + 1] * .98 + n, 0, 255); D[i + 2] = clamp(D[i + 2] * .9 + n - 4, 0, 255) } g.putImageData(im, 0, 0);
  g.fillStyle = '#ff8c2a'; g.font = 'bold 13px "Courier New",monospace'; g.shadowColor = '#ff5a00'; g.shadowBlur = 4; g.fillText(dead ? "'19  06  07" : "'19  06  01", 190, 290); g.shadowBlur = 0;
  return c;
}
/* Sam. a real flash photo isn't detailed, it's close, crooked, mostly dark, wet where the flash hits,
   a little blurred, and badly compressed. your eye does the rest. */
// the cheap camera the 3D render goes through: tilted, a little shaken, flash hotspot, colour cast, grain, date
function cheapCamera(src) {
  const N = 600, mk = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c };
  const c = mk(N), o = c.getContext('2d');
  let sd = 9127; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const put = (dx, dy, a, filt, op) => { o.save(); o.globalAlpha = a; if (filt) o.filter = filt; if (op) o.globalCompositeOperation = op; o.translate(N / 2 + dx, N / 2 + dy); o.rotate(-.08); o.scale(1.09, 1.09); o.drawImage(src, -N / 2, -N / 2, N, N); o.restore() };
  o.fillStyle = '#000'; o.fillRect(0, 0, N, N);
  // shaky hand: the main exposure plus faint trails
  put(0, 0, 1, 'blur(.8px) contrast(1.1) saturate(.88)'); for (let n = 1; n <= 3; n++) put(n * 2.2, n * .9, .12, 'blur(1.5px)');
  // cheap lens: colour fringes
  put(-3, 0, .14, 'sepia(1) saturate(8) hue-rotate(-40deg)', 'screen'); put(3, 0, .09, 'sepia(1) saturate(8) hue-rotate(170deg)', 'screen');
  // low-res sensor: down to 380 and back up
  const sm = mk(380); sm.getContext('2d').drawImage(c, 0, 0, 380, 380); o.imageSmoothingQuality = 'high'; o.drawImage(sm, 0, 0, N, N);
  // flash hotspot and the dark falling off around it
  const hs = o.createRadialGradient(N * .45, N * .42, N * .04, N * .45, N * .45, N * .78); hs.addColorStop(0, 'rgba(255,245,230,.1)'); hs.addColorStop(.45, 'rgba(0,0,0,0)'); hs.addColorStop(.85, 'rgba(0,0,0,.6)'); hs.addColorStop(1, 'rgba(0,0,0,.9)'); o.fillStyle = hs; o.fillRect(0, 0, N, N);
  // grain and a warm cast, a little lifted in the blacks
  const id = o.getImageData(0, 0, N, N), d = id.data;
  for (let n = 0; n < d.length; n += 4) { const v = (Math.random() - .5) * 32, l = (d[n] + d[n + 1] + d[n + 2]) / 3; d[n] = clamp(d[n] * 1.05 + v + 4, 0, 255); d[n + 1] = clamp(d[n + 1] * .98 + v + 2, 0, 255); d[n + 2] = clamp(d[n + 2] * .88 + v * .8 + (l < 30 ? 6 : 0), 0, 255) }
  o.putImageData(id, 0, 0);
  // a thumb over the corner of the lens
  o.save(); o.filter = 'blur(26px)'; const th = o.createRadialGradient(20, 20, 8, 36, 28, 140); th.addColorStop(0, 'rgba(110,48,38,.85)'); th.addColorStop(.6, 'rgba(80,30,24,.72)'); th.addColorStop(1, 'rgba(60,20,16,0)'); o.fillStyle = th; o.beginPath(); o.ellipse(12, 20, 116, 80, .5, 0, 7); o.fill(); o.restore();
  // dust and a scratch on the print
  for (let n = 0; n < 70; n++) { o.fillStyle = `rgba(${R() < .5 ? '230,220,200' : '0,0,0'},${.2 + R() * .4})`; o.fillRect(R() * N, R() * N, 1 + R() * 2.5, 1 + R() * 2.5) }
  o.strokeStyle = 'rgba(220,210,190,.16)'; o.lineWidth = 1.2; o.beginPath(); o.moveTo(460, 0); o.bezierCurveTo(440, 180, 500, 320, 472, N); o.stroke();
  // compression: blotchy blocks in the dark areas
  { const B = 12, bd = o.getImageData(0, 0, N, N), D = bd.data;
    for (let by = 0; by < N; by += B) for (let bx = 0; bx < N; bx += B) { let r = 0, g = 0, b = 0, k = 0; for (let y = by; y < by + B; y++) for (let x = bx; x < bx + B; x++) { const i = (y * N + x) * 4; r += D[i]; g += D[i + 1]; b += D[i + 2]; k++ } r /= k; g /= k; b /= k;
      if ((r + g + b) / 3 < 34) for (let y = by; y < by + B; y++) for (let x = bx; x < bx + B; x++) { const i = (y * N + x) * 4; D[i] = D[i] * .7 + r * .3; D[i + 1] = D[i + 1] * .7 + g * .3; D[i + 2] = D[i + 2] * .7 + b * .3 } }
    o.putImageData(bd, 0, 0) }
  o.fillStyle = '#ff8c2a'; o.font = 'bold 26px "Courier New",monospace'; o.shadowColor = '#ff5a00'; o.shadowBlur = 8; o.fillText("'19  06  07", 380, 575); o.shadowBlur = 0;
  return c;
}

function deadPhoto() {
  const W = 320, H = 320, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
  let seed = 4471; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const S = mk(W, H); let g = S.getContext('2d');
  const blurred = (px, fn) => { g.save(); g.filter = `blur(${px}px)`; fn(); g.restore() };
  const tex = (w, h, base, spread, purple) => { const t = mk(w, h), q = t.getContext('2d'); q.fillStyle = base; q.fillRect(0, 0, w, h); const id = q.getImageData(0, 0, w, h), d = id.data; for (let n = 0; n < d.length; n += 4) { const v = (R() - .5) * spread; d[n] += v; d[n + 1] += v; d[n + 2] += v } q.putImageData(id, 0, 0); if (purple) for (let n = 0; n < purple; n++) { q.fillStyle = `rgba(90,60,${100 + R() * 40},${.08 + R() * .12})`; q.beginPath(); q.ellipse(R() * w, R() * h, 6 + R() * 20, 4 + R() * 14, R() * 3, 0, 7); q.fill() } return g.createPattern(t, 'repeat') };
  // a real 3D render of him (sam3d.js); the old painting is only for computers without WebGL
  const R3 = window.renderSam3D ? renderSam3D(720, 720) : null;
  const WARP = R3 ? .07 : .32;
  if (R3) return cheapCamera(R3);
  if (R3) { g.imageSmoothingQuality = 'high'; g.drawImage(R3, 0, 0, W, H) } else {
  // concrete
  g.fillStyle = tex(128, 128, '#1c1915', 26); g.fillRect(0, 0, W, H);
  for (let n = 0; n < 9; n++) { g.fillStyle = `rgba(0,0,0,${.15 + R() * .25})`; g.beginPath(); g.ellipse(R() * W, R() * H, 20 + R() * 60, 10 + R() * 30, R() * 3, 0, 7); g.fill() }
  // the pool, with the dried brown rim real blood gets
  const pool = []; for (let n = 0; n <= 40; n++) { const an = n / 40 * Math.PI * 2, r = 105 + R() * 30 + Math.sin(an * 3) * 14; pool.push([175 + Math.cos(an) * r * 1.15, 150 + Math.sin(an) * r * .85]) }
  const poolPath = () => { g.beginPath(); pool.forEach((p, n) => n ? g.lineTo(...p) : g.moveTo(...p)); g.closePath() };
  blurred(2, () => { poolPath(); g.strokeStyle = 'rgba(60,28,14,.8)'; g.lineWidth = 9; g.stroke() });
  blurred(1, () => { poolPath(); const pg = g.createRadialGradient(170, 140, 10, 175, 150, 150); pg.addColorStop(0, '#0c0001'); pg.addColorStop(.75, '#220204'); pg.addColorStop(1, '#3a0508'); g.fillStyle = pg; g.fill() });
  // hoodie: shoulder and chest going out of frame bottom-right
  blurred(1.4, () => { g.fillStyle = tex(64, 64, '#2a2b30', 30); g.beginPath(); g.moveTo(205, 170); g.bezierCurveTo(250, 160, 300, 190, 330, 230); g.lineTo(330, 330); g.lineTo(180, 330); g.bezierCurveTo(170, 260, 180, 200, 205, 170); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; for (let n = 0; n < 6; n++) { g.beginPath(); g.moveTo(200 + n * 18, 200 + R() * 20); g.bezierCurveTo(215 + n * 18, 240, 205 + n * 20, 280, 215 + n * 18, 330); g.stroke() }
    g.fillStyle = 'rgba(14,0,2,.75)'; g.beginPath(); g.ellipse(230, 250, 40, 55, .3, 0, 7); g.fill();
    g.strokeStyle = 'rgba(200,200,210,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(208, 176); g.bezierCurveTo(250, 166, 290, 190, 320, 222); g.stroke() });
  // hair, fanned out and soaked
  const hx = 150, hy = 118;
  blurred(.7, () => { for (let cl = 0; cl < 46; cl++) { const an = Math.PI * .5 + R() * Math.PI * .95, len = 60 + R() * 90, sway = (R() - .5) * 60, x0 = hx + Math.cos(an) * 26, y0 = hy + Math.sin(an) * 26;
    const x1 = hx + Math.cos(an) * (26 + len) + sway * .3, y1 = hy + Math.sin(an) * (26 + len) * .8 + 20, cx = (x0 + x1) / 2 + sway, cy = (y0 + y1) / 2 + (R() - .5) * 20, wid = 3 + R() * 7;
    for (let st = 0; st < 14; st++) { const o = (R() - .5) * wid, lit = R() < .07; g.strokeStyle = lit ? `rgba(150,120,105,${.12 + R() * .14})` : `rgba(${10 + R() * 14},${6 + R() * 8},${4 + R() * 4},${.5 + R() * .5})`; g.lineWidth = .5 + R() * .9;
      g.beginPath(); g.moveTo(x0 + o * .3, y0 + o * .3); g.quadraticCurveTo(cx + o, cy + o, x1 + o * 1.6 + (R() - .5) * 8, y1 + o * 1.2 + (R() - .5) * 8); g.stroke() } } });
  // the face, turned away, one cheek and one eye catching the flash
  const FL = mk(W, H), mainG = g; g = FL.getContext('2d');
  g.save(); g.translate(hx + 12, hy + 6); g.rotate(-2.35);
  g.save(); g.beginPath(); g.ellipse(0, 0, 40, 50, 0, 0, 7); g.clip();
  g.fillStyle = tex(96, 96, '#a49186', 22, 10); g.fillRect(-50, -60, 100, 120);
  const sh = g.createLinearGradient(-40, 0, 40, 0); sh.addColorStop(0, 'rgba(255,240,230,.18)'); sh.addColorStop(.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = sh; g.fillRect(-50, -60, 100, 120);
  g.fillStyle = 'rgba(70,50,80,.25)'; g.beginPath(); g.ellipse(-8, 18, 26, 18, 0, 0, 7); g.fill();
  // eye: lid most of the way down, a sliver of dull eye
  g.fillStyle = 'rgba(30,18,18,.55)'; g.beginPath(); g.ellipse(-14, -8, 13, 8, -.1, 0, 7); g.fill();
  g.save(); g.beginPath(); g.ellipse(-14, -6, 9, 2.6, -.1, 0, 7); g.clip(); g.fillStyle = '#b8b0a2'; g.fillRect(-24, -10, 20, 8); g.fillStyle = '#3c4248'; g.beginPath(); g.arc(-12, -5.5, 3.6, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-11, -7, 1.4, 1.2); g.restore();
  g.strokeStyle = 'rgba(20,10,8,.8)'; g.lineWidth = 1; g.beginPath(); g.ellipse(-14, -6, 9, 2.6, -.1, Math.PI, 2 * Math.PI); g.stroke();
  g.strokeStyle = 'rgba(80,60,50,.4)'; g.beginPath(); g.moveTo(-24, -12); g.quadraticCurveTo(-14, -16, -4, -12); g.stroke();
  // nose shadow, parted lips
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.moveTo(-2, -6); g.quadraticCurveTo(6, 6, 0, 12); g.lineTo(-4, 11); g.fill();
  g.fillStyle = 'rgba(240,220,210,.2)'; g.beginPath(); g.ellipse(-4, 2, 2, 7, 0, 0, 7); g.fill();
  g.fillStyle = '#6a565a'; g.beginPath(); g.moveTo(-13, 24); g.quadraticCurveTo(-3, 21, 8, 24); g.quadraticCurveTo(-3, 30, -13, 24); g.fill();
  g.fillStyle = '#0a0202'; g.beginPath(); g.moveTo(-10, 24.5); g.quadraticCurveTo(-3, 23, 6, 24.5); g.quadraticCurveTo(-3, 27, -10, 24.5); g.fill();
  g.restore();
  // blood leaving the nose and mouth, running "down" toward the floor
  blurred(.5, () => { g.strokeStyle = '#2a0204'; g.lineCap = 'round'; for (const [x, y, w] of [[-8, 26, 3.4], [-2, 12, 2.4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 6, y + 12, x - 20, y + 20, x - 36, y + 34); g.stroke() } });
  g.restore();
  { const fm = g.createRadialGradient(hx + 8, hy + 8, 10, hx + 8, hy + 8, 50); fm.addColorStop(0, 'rgba(0,0,0,1)'); fm.addColorStop(.62, 'rgba(0,0,0,.85)'); fm.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fm; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over' }
  g = mainG; g.save(); g.filter = 'blur(.7px) brightness(.8) contrast(1.05)'; g.drawImage(FL, 0, 0); g.restore();
  // hair falls back over the edges of the face
  blurred(.6, () => { for (let n = 0; n < 160; n++) { const an = R() * Math.PI * 2, r = 30 + R() * 16; const x = hx + 8 + Math.cos(an) * r, y = hy + 8 + Math.sin(an) * r * 1.1; g.strokeStyle = `rgba(${10 + R() * 12},${6 + R() * 6},4,${.5 + R() * .5})`; g.lineWidth = .5 + R() * .8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(an) * 10, y + 12, x + Math.cos(an) * 18 + (R() - .5) * 10, y + 24 + R() * 20); g.stroke() } });
  // a few strands across the face, the way hair really falls
  blurred(.5, () => { for (let n = 0; n < 14; n++) { g.strokeStyle = `rgba(12,7,5,${.35 + R() * .4})`; g.lineWidth = .4 + R() * .5; const x = hx - 10 + R() * 40, y = hy - 30 + R() * 20; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 10, y + 20, x - 6, y + 40, x + (R() - .5) * 30, y + 60 + R() * 20); g.stroke() } });
  // hand in the foreground, palm up, fingers curled, the sharpest thing in the picture
  const sk = tex(64, 64, '#8c786c', 16, 4);
  g.save(); g.filter = 'blur(.9px) brightness(.72)'; g.translate(70, 270); g.rotate(-.55); g.scale(1.7, 1.55);
  g.save(); g.filter = 'blur(4px)'; g.fillStyle = 'rgba(0,0,0,.7)'; g.beginPath(); g.ellipse(6, 8, 30, 20, 0, 0, 7); g.fill(); g.restore();
  g.fillStyle = tex(48, 48, '#2a2b30', 30); g.beginPath(); g.moveTo(-34, -14); g.lineTo(-14, -18); g.lineTo(-10, 18); g.lineTo(-34, 22); g.fill();
  const shade = (x0, y0, x1, y1, w) => { const an = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); g.save(); g.translate(x0, y0); g.rotate(an); g.fillStyle = sk; g.beginPath(); g.moveTo(0, -w / 2); g.lineTo(L, -w * .42); g.arc(L, 0, w * .42, -Math.PI / 2, Math.PI / 2); g.lineTo(0, w / 2); g.arc(0, 0, w / 2, Math.PI / 2, -Math.PI / 2); g.fill();
    const lg = g.createLinearGradient(0, -w / 2, 0, w / 2); lg.addColorStop(0, 'rgba(255,240,230,.14)'); lg.addColorStop(.5, 'rgba(0,0,0,.05)'); lg.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = lg; g.fill(); g.restore(); return [x1, y1] };
  g.fillStyle = sk; g.beginPath(); g.moveTo(-12, -16); g.bezierCurveTo(4, -20, 14, -14, 16, -8); g.lineTo(16, 12); g.bezierCurveTo(10, 20, -4, 20, -12, 16); g.closePath(); g.fill();
  const pgr = g.createRadialGradient(0, 0, 2, 2, 0, 22); pgr.addColorStop(0, 'rgba(0,0,0,.05)'); pgr.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = pgr; g.fill();
  g.strokeStyle = 'rgba(70,40,36,.55)'; g.lineWidth = .7; for (const d of ['M-8 -8Q4 -4 12 -10', 'M-9 0Q2 2 13 -2', 'M-6 10Q0 2 4 -14']) g.stroke(new Path2D(d));
  [[-9, .1, 17], [-3, .0, 19], [3, -.1, 18], [9, -.25, 14]].forEach(([fy, fa, fl], n) => { let p = [16, fy * 1.3]; const segs = [fl * .5, fl * .35, fl * .28], bend = [fa, fa + .9 + n * .1, fa + 1.9 + n * .1];
    segs.forEach((L, q) => { const np = [p[0] + Math.cos(bend[q]) * L, p[1] + Math.sin(bend[q]) * L]; shade(p[0], p[1], np[0], np[1], 5.6 - q * .5); if (q < 2) { g.strokeStyle = 'rgba(70,40,36,.5)'; g.lineWidth = .5; g.beginPath(); g.arc(np[0], np[1], 2.2, 0, 7); g.stroke() } p = np });
    g.fillStyle = 'rgba(150,120,140,.85)'; g.beginPath(); g.ellipse(p[0], p[1], 1.9, 1.4, bend[2], 0, 7); g.fill(); g.fillStyle = 'rgba(40,2,4,.8)'; g.beginPath(); g.arc(p[0] - 1, p[1] + 1, 1.2, 0, 7); g.fill() });
  shade(-6, -16, 4, -26, 6.4); shade(4, -26, 13, -27, 5.4);
  g.fillStyle = 'rgba(40,2,4,.75)'; for (let n = 0; n < 7; n++) { g.beginPath(); g.ellipse(-4 + R() * 16, -6 + R() * 16, .8 + R() * 2.4, .6 + R() * 1.6, R() * 3, 0, 7); g.fill() }
  g.strokeStyle = 'rgba(40,2,4,.8)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-12, 2); g.lineTo(-24, 6); g.moveTo(-12, -4); g.lineTo(-22, -6); g.stroke();
  g.restore();
  // wet flash reflections on the blood: what makes it read as liquid
  g.save(); g.globalCompositeOperation = 'lighter'; for (let n = 0; n < 26; n++) { const x = 90 + R() * 170, y = 70 + R() * 170; if (Math.hypot(x - hx, y - hy) < 45) continue; g.fillStyle = `rgba(255,230,220,${.05 + R() * .18})`; g.beginPath(); g.ellipse(x, y, 2 + R() * 10, .6 + R() * 1.4, -.25 + (R() - .5) * .3, 0, 7); g.fill() } g.restore();
  for (let n = 0; n < 90; n++) { g.fillStyle = `rgba(${30 + R() * 30},2,4,${.5 + R() * .5})`; g.beginPath(); g.arc(R() * W, R() * H, R() * R() * 2.6, 0, 7); g.fill() }

  }
  // nothing in a real photo is a clean curve: warp every pixel with smooth noise
  { const src = g.getImageData(0, 0, W, H), dst = g.createImageData(W, H), A = src.data, B = dst.data;
    const nz = []; for (let n = 0; n < 6; n++) nz.push([R() * 6.28, .02 + R() * .05, .02 + R() * .05, 1 + R() * 2.2]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let dx = 0, dy = 0; for (const [ph, fx, fy, am] of nz) { dx += Math.sin(x * fx + y * fy * .7 + ph) * am * WARP; dy += Math.cos(y * fy + x * fx * .6 + ph * 1.3) * am * WARP }
      const sx = clamp(Math.round(x + dx), 0, W - 1), sy = clamp(Math.round(y + dy), 0, H - 1), si = (sy * W + sx) * 4, di = (y * W + x) * 4; B[di] = A[si]; B[di + 1] = A[si + 1]; B[di + 2] = A[si + 2]; B[di + 3] = 255 }
    g.putImageData(dst, 0, 0) }
  if (!R3) {
  // flash too close: the hand blows out, the far edge drops to nothing
  g.save(); g.globalCompositeOperation = 'soft-light'; const bl = g.createRadialGradient(70, 280, 5, 70, 280, 120); bl.addColorStop(0, 'rgba(255,250,240,.35)'); bl.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = bl; g.fillRect(0, 0, W, H); g.restore();
  }
  // the camera: tilted, shaken, soft, chromatic, flash hotspot, crushed
  const c = mk(300, 300), o = c.getContext('2d');
  const put = (dx, dy, a, filt, op) => { o.save(); o.globalAlpha = a; if (filt) o.filter = filt; if (op) o.globalCompositeOperation = op; o.translate(150 + dx, 150 + dy); o.rotate(-.11); o.scale(1.1, 1.1); o.drawImage(S, -160, -160); o.restore() };
  o.fillStyle = '#000'; o.fillRect(0, 0, 300, 300);
  put(0, 0, 1, 'blur(.7px)'); for (let n = 1; n <= 3; n++) put(n * 1.2, n * .5, .14, 'blur(1px)');
  put(-1.6, 0, .16, 'sepia(1) saturate(8) hue-rotate(-40deg)', 'screen'); put(1.6, 0, .1, 'sepia(1) saturate(8) hue-rotate(170deg)', 'screen');
  const sm = mk(200, 200), so = sm.getContext('2d'); so.drawImage(c, 0, 0, 200, 200); o.clearRect(0, 0, 300, 300); o.imageSmoothingQuality = 'high'; o.drawImage(sm, 0, 0, 300, 300); put(0, 0, .6, 'blur(.4px)'); o.globalAlpha = 1;
  const hs = o.createRadialGradient(120, 190, 10, 130, 180, 230); hs.addColorStop(0, 'rgba(255,245,230,.16)'); hs.addColorStop(.45, 'rgba(0,0,0,0)'); hs.addColorStop(.8, 'rgba(0,0,0,.6)'); hs.addColorStop(1, 'rgba(0,0,0,.92)'); o.fillStyle = hs; o.fillRect(0, 0, 300, 300);
  const id = o.getImageData(0, 0, 300, 300), d = id.data; for (let n = 0; n < d.length; n += 4) { const v = (Math.random() - .5) * 38, l = (d[n] + d[n + 1] + d[n + 2]) / 3; d[n] = clamp(d[n] * 1.06 + v + 4, 0, 255); d[n + 1] = clamp(d[n + 1] * .97 + v + 2, 0, 255); d[n + 2] = clamp(d[n + 2] * .86 + v * .8 + (l < 30 ? 6 : 0), 0, 255) } o.putImageData(id, 0, 0);
  // a thumb over the corner of the lens
  o.save(); o.filter = 'blur(14px)'; const th = o.createRadialGradient(10, 10, 4, 18, 14, 70); th.addColorStop(0, 'rgba(110,48,38,.85)'); th.addColorStop(.6, 'rgba(80,30,24,.75)'); th.addColorStop(1, 'rgba(60,20,16,0)'); o.fillStyle = th; o.beginPath(); o.ellipse(6, 10, 58, 40, .5, 0, 7); o.fill(); o.restore();
  // dust and scratches on the print
  for (let n = 0; n < 40; n++) { o.fillStyle = `rgba(${R() < .5 ? '230,220,200' : '0,0,0'},${.2 + R() * .4})`; o.fillRect(R() * 300, R() * 300, 1 + R() * 1.5, 1 + R() * 1.5) }
  o.strokeStyle = 'rgba(220,210,190,.18)'; o.lineWidth = .7; o.beginPath(); o.moveTo(230, 0); o.bezierCurveTo(220, 90, 250, 160, 236, 300); o.stroke();
  // compression: blotchy 8px blocks in the dark areas
  { const bd = o.getImageData(0, 0, 300, 300), D2 = bd.data; for (let by = 0; by < 300; by += 8) for (let bx = 0; bx < 300; bx += 8) { let r = 0, gg = 0, b = 0, k = 0; for (let y = by; y < by + 8 && y < 300; y++) for (let x = bx; x < bx + 8 && x < 300; x++) { const i = (y * 300 + x) * 4; r += D2[i]; gg += D2[i + 1]; b += D2[i + 2]; k++ } r /= k; gg /= k; b /= k;
      if ((r + gg + b) / 3 < 30) for (let y = by; y < by + 8 && y < 300; y++) for (let x = bx; x < bx + 8 && x < 300; x++) { const i = (y * 300 + x) * 4; D2[i] = D2[i] * .75 + r * .25; D2[i + 1] = D2[i + 1] * .75 + gg * .25; D2[i + 2] = D2[i + 2] * .75 + b * .25 } } o.putImageData(bd, 0, 0) }
  o.fillStyle = '#ff8c2a'; o.font = 'bold 13px "Courier New",monospace'; o.shadowColor = '#ff5a00'; o.shadowBlur = 4; o.fillText("'19  06  07", 190, 290); o.shadowBlur = 0;
  return c;
}
async function samMoment() {
  face('billy-happy'); await say("let's put it in my memory box! it's under the bed.");
  SFX.rustle(); await wait(700);
  face('billy'); await say('oh! look...');
  await say("it's Sam.", { speed: 70 });
  stopMusic(); await wait(300); SFX.paper(); await wait(1100);
  const dead = samPhoto(true).toDataURL('image/jpeg', .55), alive = samPhoto(false).toDataURL('image/jpeg', .9);
  const F = $('flashFace'); F.style.backgroundImage = `url("${dead}")`; F.style.backgroundColor = '#000'; F.style.backgroundSize = 'contain'; F.style.opacity = 1;
  await wait(2000);
  F.style.backgroundImage = `url("${alive}")`; await wait(120); F.style.opacity = 0; F.style.backgroundColor = '';
  save.flags.samPhoto = true; store();
  playMusic(DAYS[save.day].music, 0);   // the music comes straight back: only those 2 seconds are silent
  openMini(`<div class="polaroidBig"><img src="${alive}" alt="" style="height:300px"><div>me + Sam ♥</div></div><div class="info">click to put it back</div>`);
  await new Promise(r => mini.onpointerdown = r); closeMini();
  face('billy-sad');
  await say('Sam was my best friend. before you.');
  const r = await ask('Sam went away.', ['what happened?', "...I'm sorry"]);
  if (r === 0) { await say("I don't know. one day Sam pressed a button, and it got dark.", { speed: 40 }); await say('and then you came!'); face('billy-happy') }
  else { trust(4); face('billy-happy'); await say("it's okay! I have YOU now.") }
}

/* soup: pick three things, stir */
async function cook() {
  const ING = ['carrot', 'potato', 'onion', 'salt', 'candy', 'cookie'], picked = [];
  openMini(`<div class="mt">${ic('soup')} make Billy soup</div><div class="pot" id="sPot">${ic('pot')}</div><div class="meter" id="sInfo">pick 3 things to put in</div><div id="ingr" style="position:absolute;left:0;right:0;bottom:60px;display:flex;justify-content:center;gap:10px"></div>`);
  await new Promise(res => {
    for (const it of ING) { const b = document.createElement('button'); b.className = 'pill small'; b.innerHTML = ic(it) + it; b.onclick = async e => { e.stopPropagation(); if (picked.length >= 3 || b.disabled) return; b.disabled = true; picked.push(it); SFX.splash(); $('sInfo').textContent = { candy: 'candy?? in SOUP? hehe *cough*', cookie: 'a cookie soup! genius!', onion: 'onion! it makes my eyes water...', salt: 'salty!', carrot: 'carrot!', potato: 'potato!' }[it]; if (picked.length === 3) { await wait(700); res() } }; $('ingr').append(b) }
  });
  $('ingr').innerHTML = ''; $('sInfo').textContent = 'stir it! move your mouse around the pot in circles';
  const cx = 480, cy = 250; let last = null, total = 0;
  await new Promise(res => { mini.onpointermove = e => { const r = stage.getBoundingClientRect(), k = r.width / 960, x = (e.clientX - r.left) / k - cx, y = (e.clientY - r.top) / k - cy, a = Math.atan2(y, x); if (last != null) { let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; total += Math.abs(d); $('sPot').style.transform = `rotate(${Math.sin(total * 3) * 4}deg)`; if (Math.random() < .08) hiss(.1, 900, 2, .1) } last = a; if (total > Math.PI * 6) res() } });
  closeMini(); SFX.sparkle(); done('soup'); bump('hunger', 40); bump('energy', 15); trust(3);
  face('billy-sick'); await say(picked.includes('candy') ? 'candy soup... it\'s actually good?? *slurp*' : '*slurp* it\'s warm. thank you {name}.');
}

/* medicine: click inside the green zone */
async function medicine() {
  openMini(`<div class="mt">${ic('medicine')} medicine time</div><div class="bar" id="mBar"><div class="zone" id="mZone"></div><div class="mark" id="mMark"></div></div><div class="meter" style="top:330px" id="mInfo">give the medicine when the pink line is in the green! (0/3)</div><div class="info"><button class="pill" id="mGo">${ic('spoon')}give medicine</button></div>`);
  let good = 0, x = 0, dir = 1, zone = 0;
  const newZone = () => { zone = rand(60, 380); $('mZone').style.left = zone + 'px'; $('mZone').style.width = '70px' }; newZone();
  let raf; const loop = () => { x += dir * (5 + good * 1.5); if (x > 492 || x < 0) dir *= -1; $('mMark').style.left = x + 'px'; raf = requestAnimationFrame(loop) }; loop();
  await new Promise(res => { $('mGo').onclick = async e => { e.stopPropagation(); if (x >= zone && x <= zone + 70) { good++; SFX.yay(); newZone() } else { SFX.cough(); $('mInfo').textContent = 'bleh! *cough cough* try again'; await wait(500) } $('mInfo').textContent = `${good}/3`; if (good >= 3) res() } });
  cancelAnimationFrame(raf); closeMini(); done('medicine'); coins(5); bump('energy', 20); trust(3);
  face('billy-sick'); await say('yuck!! but... I think I feel a little better.'); await say('Sam never gave me medicine.');
}

/* story time: three books. one of them you didn't buy. */
const BOOKS = {
  bunny: ['The Very Hungry Bunny', ['once there was a bunny who was VERY hungry.', 'she ate a carrot. she ate two carrots. she ate a carrot cake.', 'then she had a big nap. THE END.']],
  moon: ['Moon Friends', ['the moon was lonely, so the stars came to visit.', 'they played tag all night across the sky.', 'in the morning they hid. but they always come back. THE END.']],
  left: ['The Boy Who Left', ['once there was a boy who got a pet.', 'the pet loved the boy more than anything in the whole world.', 'one day the boy got bored. he found a button.', 'he pressed the button and the pet went back into the dark egg.', 'and the pet waited in the dark. and waited. and waited.', 'THE END']],
};
async function storyTime() {
  const k = await pickItem('pick a story', [{ id: 'bunny', icon: 'book', label: BOOKS.bunny[0] }, { id: 'moon', icon: 'book', label: BOOKS.moon[0] }, { id: 'left', icon: 'book', label: BOOKS.left[0], sub: "you didn't buy this one" }]);
  if (!k) return;
  const [ttl, pages] = BOOKS[k];
  if (k === 'left') stopMusic();
  for (let i = 0; i < pages.length; i++) {
    openMini(`<div class="book"><div><b style="display:block;font-size:16px;color:#a08060;margin-bottom:14px">${esc(ttl)} — page ${i + 1}</b>${esc(pages[i])}</div></div><div class="info">click to turn the page</div>`);
    SFX.paper(); await new Promise(r => mini.onpointerdown = r);
  }
  closeMini(); done('book'); bump('happy', 20); bump('energy', 10);
  if (k === 'left') { face('billy-sick'); await say('...', { speed: 120 }); await say("I don't like that one.", { speed: 60 }); playMusic(DAYS[save.day].music) }
  else { face('billy-happy'); await say('again! again! ...tomorrow.') }
  if (!save.flags.sawButton || save.flags.sawButton === 'pending') await buttonTalk();
}
async function buttonTalk() {
  if (save.flags.sawButton === true) return;
  save.flags.sawButton = true; busy++;
  try {
    face('billy'); await say('{name}... can I ask you something?', { speed: 40 });
    await say('there\'s a button in your menu. it says "forget everything".', { speed: 40 });
    face('billy-eyes'); await say('is that what happened to Sam?', { speed: 55 });
    const r = await ask('are you going to press it?', ["I'd never press it", '...maybe', 'what button?']);
    if (r === 0) { trust(10); save.flags.noButton = true; face('billy-sick'); await say('pinky promise? ...okay. okay.') }
    else if (r === 1) { trust(-12); face('billy-eyes'); await say('maybe.', { speed: 90 }); await say('Sam said maybe too.', { speed: 60 }) }
    else { trust(-8); save.lies++; face('billy-eyes'); await say('the one right there. you know which button.', { speed: 50 }) }
    face('billy-sick');
  } finally { busy = Math.max(0, busy - 1); hush() }
}

/* day 5: the truth game. he checks your answers. */
async function truthGame() {
  face('billy'); await say("I'm going to ask you questions. rule 2 is no lying.", { speed: 40 });
  const Q = [];
  if (save.color) Q.push(async () => { const cols = shuffle(['red', 'blue', 'green', 'pink', 'purple', 'yellow'].filter(c => c !== save.color)).slice(0, 3); const opts = shuffle([save.color, ...cols]); const k = await ask("what's YOUR favorite color? you told me on Day 1.", opts); return opts[k] === save.color });
  Q.push(async () => { const played = save.ng > 0 || save.endings.length > 0; const k = await ask('have you ever played with a Billy Bobby before me?', ['no, never', 'yes']); if (played && k === 0) { await say(`no? I remember you, ${save.pastName || 'you'}.`, { scary: true, speed: 50 }); return false } if (!played && k === 1) { await say("...no you haven't. why would you say that?"); return true } return true });
  if (KNOW.real && KNOW.real.toLowerCase() !== String(save.name).toLowerCase()) Q.push(async () => { const k = await ask("what's your REAL name?", [save.name, KNOW.real, 'that IS my real name']); if (k === 1) { save.flags.real = true; await say('thank you for telling the truth, {real}.'); return true } save.flags.real = true; face('billy-eyes'); jolt('face'); await say('liar. your name is {real}.', { scary: true, speed: 60, glitch: .2 }); return false });
  if (town()) Q.push(async () => { const decoys = shuffle(['Paris', 'Tokyo', 'Toronto', 'Sydney', 'Denver', 'Austin', 'Seattle', 'London'].filter(c => c !== town())).slice(0, 2); const opts = shuffle([town(), ...decoys]); opts.push("I'm not telling"); const k = await ask('where are you right now?', opts); if (opts[k] === town()) { await say('{city}. I know.', { speed: 50 }); return true } if (k === 3) { await say("you don't have to tell me. you're in {city}.", { speed: 45 }); return true } await say('no you\'re not. you\'re in {city}.', { scary: true, speed: 50 }); return false });
  Q.push(async () => { const k = await ask('will you ever press the button?', ['never', 'maybe']); if (k === 0 && save.flags.noButton) return true; if (k === 1) { await say('at least that\'s the truth.', { speed: 50 }); return true } return true });
  let lies = 0;
  for (const q of Q) { const ok = await q(); if (ok) trust(6); else { lies++; save.lies++; trust(-10); face('billy-eyes'); await say('liar.', { quiet: true, speed: 100 }); face('billy') } }
  done('truth');
  if (!lies) { face('billy-happy'); await say('you told the truth. all of it. nobody ever did that.', { speed: 40 }) }
  else await say(`${lies} ${lies === 1 ? 'lie' : 'lies'}. I'm writing it down.`, { speed: 50 });
}

/* day 5: hide and seek. he isn't hiding. */
async function behindYou() {
  await say("let's play hide and seek! you count this time.");
  playMusic('seek', .5);
  await countdown('you count...', 5, 1.6); hush();
  const spots = seekRoom('find Billy', 'where is he?'); let n = 0;
  await new Promise(r => spots.forEach(s => s.onclick = async e => {
    e.stopPropagation(); if (s.classList.contains('gone')) return; s.classList.add('gone', 'rustle'); n++; SFX.rustle(panOf(+s.dataset.i));
    $('hint').textContent = ['not here.', 'not here either.', 'not here.', '...'][n - 1] || '...';
    if (n === 2) SFX.breath(); if (n === 3) SFX.step(0); if (n >= 4) r();
  }));
  Music.tapeStop(1.4); await wait(1500);
  stopMusic(); mini.style.transition = 'filter 3s'; mini.style.filter = 'brightness(.3)';
  await wait(1500); SFX.whisper(); $('hint').textContent = '...behind you.'; await wait(2600);
  await new Promise(r => { const b = document.createElement('button'); b.className = 'pill'; b.textContent = 'turn around'; b.style.cssText = 'position:absolute;left:50%;top:260px;transform:translateX(-50%)'; b.onclick = e => { e.stopPropagation(); r() }; mini.append(b) });
  mini.style.filter = ''; closeMini();
  face('billy-happy'); $('billyWrap').style.transition = 'none'; $('billyWrap').style.transform = 'translateX(-50%) scale(1.7) translateY(60px)'; SFX.thump();
  await say('found you first. hehe.', { speed: 60 });
  $('billyWrap').style.transition = 'transform 1.4s'; $('billyWrap').style.transform = '';
  face('billy'); playMusic(DAYS[save.day].music); done('behind');
  await say("I'm always going to find you, {name}. that's what best friends do.", { speed: 40 });
}

/* day 5: he made you something */
async function hisPresent() {
  face('billy-happy'); await say('I made you a present! close your eyes!');
  const c = crayon(); c.style.cssText = 'position:absolute;left:50%;top:90px;width:480px;margin-left:-240px;box-shadow:0 6px 16px rgba(0,0,0,.3);transform:rotate(-2deg)';
  SFX.paper(); openMini('<div class="info">it\'s a drawing.</div>'); mini.append(c); await wait(1500);
  await say("that's you! in {color}. and that's me!");
  await say("and that's Sam. and Riley. and Jordan.");
  const r = await ask("they're crossed out because they're gone. you won't be crossed out. right?", ['right', "why does it say 'next'?"]);
  if (r === 1) { face('billy-eyes'); await say("'next'? it says 'best'. you read it wrong.", { speed: 50 }); trust(-2) } else trust(6);
  closeMini(); done('present'); face('billy');
  const d = document.createElement('div'); d.className = 'it'; d.style.cssText = 'left:720px;top:270px;width:110px;height:80px'; const cc = crayon(); cc.style.cssText = 'width:110px;transform:rotate(4deg)'; d.append(cc); $('decor').append(d);
}

/* day 6: sit still while he tells you. if you move, he starts over. */
async function sitWithHim() {
  stopMusic();
  openMini(`<div class="candle"><i></i></div><div class="book" style="top:310px;height:150px;background:transparent;box-shadow:none;color:#e8c8b8;font-family:'Chalkduster','Comic Sans MS',cursive" id="tale"></div><div class="info" style="color:#a07080">don't move your mouse.</div>`);
  const L = ['before you, there was Sam.', 'Sam named me Billy Bobby. Sam said forever.', 'then Sam got bored. Sam found the button.', "it's dark in the egg, {name}. it's so dark. and you can hear them forgetting you.", 'then there was Riley. Riley pressed it on Day 4.', 'then Jordan. Jordan just stopped coming back. that one was worse.', 'every time I wake up I have to be cute again. so you\'ll like me. so you\'ll stay.', "I'm so tired of being cute, {name}.", 'and now there\'s you.'];
  let moved = false; mini.onpointermove = () => moved = true;
  for (let i = 0; i < L.length; i++) {
    moved = false; $('tale').textContent = sub(L[i]); hiss(1.2, 600, 1, .05, 400, 0, 'lowpass');
    await wait(2600);
    if (moved) { SFX.thump(); $('tale').textContent = 'you moved.'; $('tale').style.color = '#e0273f'; await wait(1300); $('tale').style.color = ''; i = Math.max(-1, i - 2) }
    if (i === 3 && !save.flags.taleJolt) { save.flags.taleJolt = 1; jolt('face') }
  }
  closeMini(); playMusic(DAYS[save.day].music); done('sit');
  const r = await ask("you're not going to press it. are you?", ['never', '...']);
  if (r === 0) { trust(save.flags.noButton ? 8 : 4); await say('good.', { speed: 80 }) } else { trust(-8); face('billy-eyes'); await say('...', { speed: 120 }); face('billy') }
}

/* day 6: you hide. hold your breath when he's close. */
async function hideFromHim() {
  await say("my turn to seek. go hide, {name}.", { scary: true });
  const spots = seekRoom('hide', 'pick a hiding spot');
  const mine = await new Promise(r => spots.forEach(s => s.onclick = e => { e.stopPropagation(); r(+s.dataset.i) }));
  spots.forEach((s, i) => { s.onclick = null; if (i === mine) { s.style.filter = 'drop-shadow(0 0 10px #c45a82)' } });
  $('sInfo').innerHTML = 'hold the mouse button down to hold your breath. let go to breathe.'; mini.insertAdjacentHTML('beforeend', '<div id="breath"><i id="bI"></i></div>');
  let air = 100, holding = false, caught = false;
  mini.onpointerdown = () => holding = true; mini.onpointerup = () => holding = false;
  const iv = setInterval(() => { air = clamp(air + (holding ? -2.2 : 3), 0, 100); $('bI') && ($('bI').style.width = air + '%'); if (air <= 0 && holding) { holding = false; SFX.breath(); air = 5 } }, 100);
  const order = shuffle([0, 1, 2, 3, 4, 5].filter(i => i !== mine)).slice(0, 3); order.splice(Math.floor(Math.random() * 3) + 1, 0, mine);
  playMusic('rules', .8);
  for (const i of order) {
    $('hint').textContent = `he's walking to ${FURN[i][1]}...`; for (let k = 0; k < 4; k++) { SFX.step(panOf(i)); await wait(450) }
    $('hint').textContent = i === mine ? "he's right outside. HOLD YOUR BREATH." : `he opens ${FURN[i][1]}...`;
    await wait(i === mine ? 2200 : 900);
    spots[i].classList.add('rustle'); SFX.rustle(panOf(i));
    if (i === mine) { if (!holding) { caught = true; break } $('hint').textContent = '...not here.'; await wait(1200) }
    else { $('hint').textContent = 'not there.'; await wait(500) }
  }
  clearInterval(iv);
  if (caught) Music.skip(9);
  if (caught) { spots[mine].insertAdjacentHTML('beforeend', `<img src="${IMG('billy')}" alt="">`); SFX.sting(); $('hint').textContent = 'FOUND YOU.'; await wait(1600) }
  closeMini(); playMusic(DAYS[save.day].music); done('hide');
  face('billy');
  await say(caught ? 'found you. I could hear you breathing.' : "you're good at hiding. Sam was good at hiding too.", { scary: true, speed: 45 });
  await say('it never helped.', { scary: true, speed: 70 });
}

/* ================= day 7: the end of the week ================= */
async function finale() {
  busy++; $('acts').innerHTML = ''; $('todo').innerHTML = '';
  if (!skipCardOnce) await dayCard(7); skipCardOnce = false;
  face('billy'); playMusic('forever', .92);
  await say("it's the last day, {name}.", { speed: 55 });
  await say("Sam's last day was Day 7 too.", { speed: 55 });
  if (save.pages.length >= 5) await say('you read Sam\'s notes. all of them. so you know.', { speed: 50 });
  await say(`you lied to me ${save.lies} ${save.lies === 1 ? 'time' : 'times'}.`, { speed: 55 });
  const r = await ask('do you love me?', ['yes', 'no'], { scary: true });
  if (r === 1) { save.lies = Math.max(0, save.lies - 1); trust(4); await say('...thank you for not lying.', { speed: 60 }) } else await say('then stay.', { scary: true, speed: 80 });
  hush(); busy = Math.max(0, busy - 1);
  $('acts').innerHTML = `<button class="pill" id="stayBtn" style="font-size:24px;min-width:180px;background:#1c0a0f;color:#e0273f;border-color:#5a1020">${ic('heart')}STAY</button><button class="pill" id="byeBtn" style="font-size:24px;min-width:180px;background:#1c0a0f;color:#a08890;border-color:#3a2028">${ic('door')}goodbye</button>`;
  setActs(true); let stays = 0, byes = 0;
  $('stayBtn').onclick = async e => { e.stopPropagation(); if (busy) return; stays++; SFX.thump(); if (stays >= 3) return foreverEnding(); busy++; await say(['good.', 'again.'][stays - 1], { scary: true, auto: 900 }); hush(); busy = Math.max(0, busy - 1) };
  $('byeBtn').onclick = async e => {
    e.stopPropagation(); if (busy) return; byes++;
    if (save.trust >= 60 && save.lies <= 1) return letGo();
    if (byes < 3) { busy++; face('billy-angry'); SFX.creak(); await say(['what did you say?', "don't you DARE."][byes - 1], { scary: true, auto: 1000 }); hush(); face('billy'); busy = Math.max(0, busy - 1); $('byeBtn').style.transform = `translate(${rand(-200, 200)}px,${rand(-260, -40)}px)`; return }
    goodbyeEnding();
  };
}
let skipCardOnce = false;

async function letGo() {
  setActs(false); busy++; stopMusic();
  face('billy'); await say('...goodbye?', { speed: 90 });
  await say("you're not going to press it? you're just... going?", { speed: 55 });
  playMusic('lullaby', .5);
  await say('you came back every day. you fed me. you told me the truth.', { speed: 45 });
  save.day = 5; face('billy-sad'); $('room').style.filter = 'brightness(.5)';
  await say("Sam never told me the truth. Sam was scared of me. I think... I was scary.", { speed: 45 });
  playMusic('lullaby', .1); save.day = 4; face('billy'); $('room').style.filter = 'brightness(.8)';
  await say("it's not so dark in the egg if you're not scared. right?", { speed: 45 });
  playMusic('lullaby', 0); save.day = 1; face('billy-happy'); $('game').className = 'scr on d1'; document.body.classList.remove('dkc'); $('room').style.filter = '';
  await say('okay.');
  await say('goodbye, {name}. thank you for coming back. ♥');
  hush(); $('billyWrap').style.transition = 'opacity 3s, transform 3s'; $('billyWrap').style.opacity = 0; $('billyWrap').style.transform = 'translateX(-50%) scale(.4)';
  await wait(2600); $('egg').style.display = 'block'; $('egg').className = ''; SFX.sparkle(); await wait(2500);
  $('billyWrap').style.opacity = ''; save.flags = { letgo: true }; save.day = 0; addEnding('letgo'); busy = Math.max(0, busy - 1);
  await endScreen('LET GO', 'Billy is sleeping. not in the dark this time.', 'title', false, true);
}
async function foreverEnding() {
  setActs(false); busy++; stopMusic();
  const W = $('words'); W.innerHTML = '';
  for (let k = 0; k < 140; k++) { const s = document.createElement('span'); s.textContent = 'forever'; s.style.left = rand(-40, 900) + 'px'; s.style.top = rand(-20, 520) + 'px'; s.style.fontSize = rand(12, 46) + 'px'; s.style.opacity = rand(.3, 1); W.append(s); if (k % 4 === 0) { tone(rand(200, 400), .2, 'sine', .03); await wait(40) } }
  $('billyWrap').style.transition = 'transform 6s ease-in'; $('billyWrap').style.transform = 'translateX(-50%) scale(2.6)';
  playMusic('lullaby', 1); await wait(6000);
  W.innerHTML = ''; hush();
  await say('now we are best friends forever, {name}. ♥', { narr: true, scary: true, speed: 70 });
  stopMusic(); await wait(800);
  save.flags = { forever: true }; save.day = 0; addEnding('forever');
  busy = Math.max(0, busy - 1); title();
}
async function foreverLoop() {
  show('game'); setDayClass(7); $('hud').style.display = ''; hush(); face('billy-tall'); playMusic('title', 1);
  $('dayLabel').innerHTML = ic('eye') + 'Day ∞'; $('todo').innerHTML = '';
  $('acts').innerHTML = `<button class="pill" id="stayBtn" style="font-size:24px;min-width:200px;background:#1c0a0f;color:#e0273f;border-color:#5a1020">${ic('heart')}STAY</button>`; setActs(true);
  busy++; await say(pick(['welcome back, {name}.', 'you came back. good.', 'I knew you would.']), { scary: true }); hush(); busy = Math.max(0, busy - 1);
  $('stayBtn').onclick = async () => { if (busy) return; busy++; SFX.thump(); await say(pick(['forever.', 'good.', 'stay.', 'again.', 'you can never leave, {name}.']), { scary: true, auto: 1000 }); hush(); busy = Math.max(0, busy - 1) };
}
async function goodbyeEnding() {
  setActs(false); busy++; stopMusic(); hush();
  face('billy'); await say('...goodbye?', { speed: 90 });
  face('billy-angry'); SFX.thump(); await say('no.', { scary: true, speed: 120 });
  billy.classList.add('shake'); await say('NO. NO. NO. YOU PROMISED. YOU PINKY PROMISED.', { scary: true, speed: 30, glitch: .12 });
  face('billy-tall'); SFX.sting(); await say("Sam said goodbye too. do you want to know where Sam is?", { scary: true, speed: 45 });
  await say("I'll find you, {name}. I know you're in {city}. I ALWAYS find you.", { scary: true, speed: 45 });
  billy.classList.remove('shake'); hush();
  await jumpscare();
  save.flags = { gone: true }; save.day = 0; addEnding('goodbye'); busy = Math.max(0, busy - 1);
  $('endBtn').style.display = 'none';
  await endScreen('goodbye, {name}.', '', 'title', true);
  await wait(4500); $('endBtn').style.display = '';
  await finalCrash();
}
async function erased() {
  stopAll(); show('game'); setDayClass(Math.max(6, save.day)); $('hud').style.display = 'none'; $('billyWrap').style.display = ''; busy++;
  face('billy-eyes'); stopMusic(); await wait(800);
  await say('you pressed it.', { scary: true, speed: 90 });
  await say('{name}. you PRESSED it.', { scary: true, speed: 60 });
  await say('just like Sam.', { scary: true, speed: 80 });
  openMini('<div class="mt" style="color:#c45a82">forgetting Billy Bobby...</div><div class="bar" style="border-color:#5a1020;background:#1c0a0f"><div class="zone" id="eFill" style="left:0;width:0;background:#c45a82"></div></div><div class="meter" id="eTxt" style="top:340px;color:#e0273f"></div>');
  mini.style.background = 'rgba(10,2,4,.6)';
  const beg = ['please', "it's dark in there", "I'll be good", "I'll be SO good", 'I can be cute again', "please don't", 'I can hear you forgetting me', ''];
  for (let p = 0; p <= 100; p += 2) { $('eFill').style.width = p + '%'; if (p % 14 === 0) { $('eTxt').textContent = beg[p / 14] || ''; SFX.blip() } await wait(p > 85 ? 160 : 70) }
  mini.style.background = ''; closeMini(); $('billyWrap').style.display = 'none'; await wait(2000);
  addEnding('erased'); const pn = save.name; wipeKeep(); save.pastName = pn;
  setDayClass(1); $('egg').style.display = 'block'; $('egg').className = ''; playMusic('friends', 0); await wait(1200);
  $('egg').style.display = 'none'; $('billyWrap').style.display = ''; save.day = 1; face('billy-happy'); hop(); SFX.sparkle();
  await say("hi!! I'm Billy Bobby! I just hatched!");
  await ask('will you be my best friend?', ['yes', 'no']);
  stopMusic(); face('billy-eyes'); await wait(900);
  await say(`...${pn}?`, { speed: 120 });
  await say('I remember you.', { scary: true, speed: 110 });
  save.day = 0; store(); busy = Math.max(0, busy - 1);
  await finalCrash();
}
async function forgotten(k) {
  save.flags.dead = true; clearInterval(tickIv); busy++; setActs(false); closeMini(); hush();
  face('billy'); stopMusic(); await wait(600);
  await say({ hunger: 'you let me starve.', happy: 'you stopped playing with me.', clean: 'you left me dirty.', energy: 'you let me fall apart.' }[k], { scary: true, speed: 60 });
  face('billy-eyes'); await say('you forgot about me. just like the others.', { scary: true, speed: 60 }); hush();
  await jumpscare();
  addEnding('forgot'); busy = Math.max(0, busy - 1);
  await endScreen('YOU FORGOT HIM', 'just like the others.', 'retry', true);
}

/* the install: a reinstall gets a new id. a broken one stays broken. */
(() => {
  let last = null, broken = null; try { last = localStorage.getItem('bff_install'); broken = localStorage.getItem('bff_broken') } catch (e) {}
  if (broken && broken !== INSTALL) { wipeKeep(); save.saidNoBefore = true; store(); try { localStorage.removeItem('bff_broken') } catch (e) {} }
  try { localStorage.setItem('bff_install', INSTALL) } catch (e) {}
  if (isBroken()) brokenBoot();
})();

/* test hook (local only) */
window.__bf = { save: () => save, S: () => S, go: d => { audio(); save.day = d; save.tasks = {}; save.stats = null; if (!save.name) save.name = 'Tester'; beginDay(d, false, true) }, act, ACTS, title, hatch, tick, creep: k => CREEPS[k](), trust, busy: () => busy, adv: () => advance && advance(), cur: () => cur, mus: () => Music.name + ' ' + Music.c, done, finalCrash, noCrash, brokenBoot, samMoment, readPage, wipe: () => { noStore = true; localStorage.removeItem('bff'); localStorage.removeItem('bff_slots'); localStorage.removeItem('bff_photo'); localStorage.removeItem('bff_broken'); location.reload() } };
