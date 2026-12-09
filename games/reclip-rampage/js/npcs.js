// Cast list. Lines are Atlas's original dialogue from RECLIP: RAMPAGE.
import { SKIN } from './humans.js';

const pick = (a, r) => a[Math.floor(r() * a.length)];

export function look(type, r = Math.random, extra = {}) {
  const skins = Object.values(SKIN);
  const hairs = [0x1b120c, 0x2a1c12, 0x4a3020, 0x6b4a2a, 0xb08a4a, 0x111111, 0x7a7a7a];
  const base = { skin: pick(skins, r), hair: pick(hairs, r), eyes: pick([0x3b2716, 0x2a4a6a, 0x3d5a2a, 0x1c1410], r), seed: Math.floor(r() * 1e6) };
  const L = {
    alex: { skin: SKIN.light, hair: 0x1f150e, hairStyle: 'short', beard: 0.75, top: 'tshirt', topColor: 0x34383e, pants: 'jeans', pantsColor: 0x283754, shoes: 0x3a2a1c, eyes: 0x4a3420, build: 1.05 },
    civilian: { hairStyle: pick(['short', 'buzz', 'short', 'bald', 'cap'], r), beard: r() < 0.3 ? r() : 0, top: pick(['tshirt', 'hoodie', 'jacket', 'tshirt'], r), topColor: pick([0x5a2a2a, 0x2a4a5a, 0x4a4a4a, 0x6a5a3a, 0x2a2a3a, 0x7a6a5a, 0x3a5a3a], r), top2: pick([0xd8d0c0, 0x333333, 0x884444], r), pants: pick(['jeans', 'cargo', 'slacks'], r), pantsColor: pick([0x283754, 0x3a3a3a, 0x4a3f30, 0x1e1e22], r), shoes: pick([0x1a1a1a, 0x3a2a1c, 0xdddddd], r), hatColor: pick([0x1a1a1a, 0x8a1a1a, 0x1a3a6a], r), belly: r() < 0.25 ? 0.03 : 0 },
    lady: { female: true, hairStyle: pick(['long', 'long', 'bun'], r), hair: pick([0x1b120c, 0x6b4a2a, 0xc9a35a, 0x8a2a1a, 0x111111], r), top: pick(['dress', 'jacket', 'tshirt'], r), topColor: pick([0x8a1a3a, 0x1a1a1a, 0x3a1a5a, 0xc0b0a0, 0x1a4a5a], r), top2: 0xd8d0c0, pants: pick(['jeans', 'skirt', 'slacks'], r), pantsColor: pick([0x283754, 0x1a1a1a, 0x5a1a2a], r), shoes: 0x111111 },
    police: { hairStyle: 'cap', hatColor: 0x121a2e, top: 'police', topColor: 0x1d2b4c, pants: 'slacks', pantsColor: 0x161c2c, shoes: 0x0a0a0a, build: 1.05, badge: true },
    swat: { hairStyle: 'helmet', hatColor: 0x14161a, top2: 0x14161a, top: 'police', topColor: 0x1a1c20, pants: 'cargo', pantsColor: 0x1a1c20, shoes: 0x0a0a0a, build: 1.12, glasses: true, gloves: 0x111111 },
    businessman: { hairStyle: pick(['short', 'short', 'buzz'], r), top: 'suit', topColor: pick([0x1d2027, 0x2b2b2b, 0x23283a, 0x3a3530], r), top2: 0xe8e6e0, tie: pick([0x8a1020, 0x1a3a7a, 0x2a2a2a, 0x6a5a1a], r), pants: 'suit', pantsColor: 0x1d2027, shoes: 0x0b0b0b, glasses: r() < 0.3, belly: r() < 0.3 ? 0.035 : 0 },
    homeless: { hairStyle: 'beanie', hatColor: 0x5a2a24, beard: 1, top: 'rags', topColor: 0x4a3f33, pants: 'cargo', pantsColor: 0x3a3328, shoes: 0x2a2018, skin: SKIN.tan },
    fighter: { hairStyle: 'buzz', top: 'hoodie', topColor: 0x16161a, pants: 'jeans', pantsColor: 0x1f2633, shoes: 0x111111, build: 1.2, beard: 0.55, skin: 0x8d5a3b }, // original: dark hoodie + jeans, knows the fight scene
    clubber: { hairStyle: 'short', top: 'jacket', topColor: 0x141414, top2: 0x9a1a3a, pants: 'jeans', pantsColor: 0x161616, shoes: 0xeeeeee, sneakers: true, glasses: true },
    racer: { hairStyle: 'helmet', hatColor: 0xc8141e, top2: 0xffffff, top: 'jacket', topColor: 0x9a1418, pants: 'jeans', pantsColor: 0x1a1a1a, shoes: 0xdddddd, sneakers: true, glasses: true, gloves: 0x111111 },
    dealer: { hairStyle: 'short', top: 'hoodie', topColor: 0x1d1b26, pants: 'cargo', pantsColor: 0x141414, shoes: 0x0e0e0e, glasses: true, skin: SKIN.tan },
    gunsmith: { hairStyle: 'buzz', hair: 0x8a8a8a, beard: 0.9, top: 'apron', topColor: 0x4a4f44, pants: 'cargo', pantsColor: 0x2e2a24, shoes: 0x2a1c12, glasses: true, belly: 0.04, build: 1.05 },
    tech: { hairStyle: 'short', top: 'jacket', topColor: 0x2a3a4a, top2: 0x9ac8e8, pants: 'slacks', pantsColor: 0x23282e, shoes: 0x111111, glasses: true },
    worker: { hairStyle: 'cap', hatColor: 0xd07a1a, top: 'jacket', topColor: 0xc66a14, top2: 0x2a2a2a, pants: 'jeans', pantsColor: 0x283754, shoes: 0x3a2a1c },
    enemy: { mask: 0x1a64ff, top: pick(['hoodie', 'jacket', 'tshirt'], r), topColor: pick([0x16171b, 0x1e2026, 0x24201c], r), top2: 0x111111, pants: 'cargo', pantsColor: pick([0x1a1b1e, 0x22261e], r), shoes: 0x0a0a0a, build: 1.02 + r() * 0.12, gloves: 0x0e0e0e },
    brute: { mask: 0x1a64ff, top: 'tank', topColor: 0x111214, pants: 'cargo', pantsColor: 0x1a1b1e, shoes: 0x0a0a0a, build: 1.45, gloves: 0x0e0e0e },
  }[type] || {};
  if (type === 'alex') return Object.assign({}, L, extra);
  return Object.assign(base, L, extra);
}

// mission ids follow the original game
export const CAST = [
  { id: 'civilian1', type: 'civilian', name: 'Worried Citizen', where: 'plaza', line: "I saw Tribe Blue heading towards the warehouse district. They looked heavily armed and dangerous. I heard gunshots coming from that direction earlier." },
  { id: 'police1', type: 'police', name: 'Officer Martinez', where: 'plaza', mission: 'weapon_hunt', line: "We've been tracking these criminals for weeks. If you're planning to go after them, you'll need proper weapons. I know where they stash some gear in the alleyways. Want me to mark the locations for you?" },
  { id: 'businessman1', type: 'businessman', name: 'Corporate Executive', where: 'hotel', mission: 'hotel_assault', line: "Tribe Blue ransacked our corporate headquarters and stole classified files worth millions! I'll pay you handsomely if you can infiltrate their hotel hideout and retrieve our data. Are you willing to take on this dangerous mission?" },
  { id: 'informant', type: 'civilian', look: 'dealer', name: 'Street Informant', where: 'warehouse', mission: 'warehouse_fight', line: "Looking for some real action? There's an underground fighting ring in the old warehouse where these criminals hang out. It's a bloodbath in there - waves of armed thugs. Think you can handle the heat and take them all down?" },
  { id: 'fighter', type: 'fighter', name: 'Underground Fighter', where: 'fightclub', mission: 'fight_club', line: "Hey, you look tough. There's an underground fight club in the basement - hand-to-hand combat only, no weapons allowed. You fight 20 muscular guys, then face the boss with his sledgehammer. You strip down to just jeans and fight with your fists. Think you got what it takes, or are you too scared?" },
  { id: 'clubber', type: 'clubber', name: 'Clubber', where: 'club', mission: 'nightclub', line: "Yo! Looking for a good time? I know the hottest nightclub in the city - amazing music, beautiful people, killer drinks! The dance floor is packed with gorgeous ladies just waiting to meet someone like you. Want me to get you VIP access to Club Neon? It's where all the action happens!" },
  { id: 'homeless', type: 'homeless', name: 'Homeless Man', where: 'basement', mission: 'basement_mission', line: "Hey friend, I know these streets better than anyone. There's a steamy basement level underground where the worst of them hide. It's dangerous down there - long hallway full of enemies, and at the end there's a boss who's killed many good people. I'll come with you if you want to take them down, but I gotta warn you... I might not make it out alive. You willing to risk it?" },
  { id: 'racer', type: 'racer', name: 'Street Racer', where: 'garage', mission: 'street_racing', line: "Yo! You look like someone who appreciates speed! I organize underground street races on the old racing circuit outside the city. It's 3 laps, 4 cars total including you, and only the fastest driver wins! Think you can handle some real competition? The track is intense and these other racers don't mess around!" },
  { id: 'detective', type: 'police', look: 'businessman', name: 'Detective Johnson', where: 'police', line: "We have reports of a major shootout at the downtown hotel. Multiple suspects with automatic weapons. This is extremely dangerous - proceed with maximum caution if you're going in there." },
  { id: 'officemgr', type: 'businessman', name: 'Office Manager', where: 'bank', line: "My entire office building was ransacked by Tribe Blue. They destroyed everything and terrorized my employees. Someone needs to make them pay for what they've done." },
  { id: 'resident', type: 'lady', name: 'Local Resident', where: 'any', line: "This neighborhood used to be safe for families. Now there are armed thugs patrolling the streets every night. I just want my kids to feel safe again." },
  { id: 'shopowner', type: 'civilian', name: 'Shop Owner', where: 'gunshop', line: "They robbed my store last week! Took everything and scared away all my customers. Someone needs to stop Tribe Blue!" },
  { id: 'officer2', type: 'police', name: 'Officer Smith', where: 'any', line: "We're doing our best to patrol these streets, but there are too many of them. Stay safe out there, citizen." },
  { id: 'taxi', type: 'worker', name: 'Taxi Driver', where: 'any', line: "I've been driving these streets for 20 years. Never seen it this bad. Tribe Blue is everywhere!" },
  { id: 'banker', type: 'businessman', name: 'Bank Manager', where: 'bank', line: "They tried to rob our bank yesterday! Security held them off, but they'll be back. We need someone to stop them permanently." },
  { id: 'vendor', type: 'civilian', name: 'Street Vendor', where: 'plaza', sells: 'beer', line: "Business has been terrible since Tribe Blue started terrorizing the neighborhood. People are too scared to come out! ...You want a cold one? Ten bucks." },
  { id: 'nightshift', type: 'worker', name: 'Night Shift Worker', where: 'warehouse', line: "I work the graveyard shift at the factory. These streets are getting more dangerous every night. I've seen Tribe Blue setting up operations in the industrial district." },
  { id: 'captain', type: 'police', name: 'Captain Rodriguez', where: 'police', line: "We're coordinating a major operation against these criminals. If you're serious about helping, we could use someone with your... particular skills. The situation is getting out of hand." },
  { id: 'insurance', type: 'businessman', name: 'Insurance Investigator', where: 'any', line: "I'm investigating millions in damages caused by Tribe Blue. Every business in the city has filed claims. This is organized crime on a massive scale." },
  { id: 'parent', type: 'lady', name: 'Concerned Parent', where: 'any', line: "My kids can't even walk to school safely anymore. These criminals have taken over entire neighborhoods. Someone needs to do something before it gets worse!" },
  { id: 'guard', type: 'police', look: 'worker', name: 'Security Guard', where: 'any', line: "I work security at the mall. We've had three attempted robberies this week alone. Tribe Blue are getting bolder and more violent." },
  { id: 'swat', type: 'police', look: 'swat', name: 'SWAT Commander', where: 'police', line: "We've been tracking their movements across the city. They have safe houses, weapons caches, and a sophisticated network. This isn't just random crime - it's warfare." },
  { id: 'delivery', type: 'worker', name: 'Delivery Driver', where: 'any', line: "I drive all over the city for work. I've seen their operations expanding into new territories every week. They're taking over block by block." },
  { id: 'eddie', type: 'dealer', name: 'Shady Eddie', where: 'alley', sells: 'drugs', line: "Psst... looking for something to enhance your day? I've got the good stuff - pills, powder, whatever you need to take life to the next level. First taste is free, my friend..." },
  { id: 'council', type: 'businessman', name: 'City Councilman', where: 'hotel', line: "The mayor is considering declaring martial law if this crime wave doesn't stop. The entire city government is under pressure to find a solution." },
  { id: 'techie', type: 'tech', name: 'Security Technician', where: 'tech', mission: 'laser_dodge', line: "I used to work on the laser security system at the high-tech facility downtown. The place is crawling with automated laser defenses now - it's like a deadly obstacle course! Think you can dodge your way through all those laser beams and reach the end? It's pure reflex and timing!" },
  { id: 'joe', type: 'gunsmith', name: 'Gunsmith Joe', where: 'gunshopdoor', sells: 'guns', line: "Welcome to my gun shop! I've got the finest weapons money can buy. Looking for something with more firepower? I've got SMGs, sniper rifles, grenade launchers, and even bazookas! Each weapon has its price, but they're worth every penny." },
];

export const EDDIE_HIGH = "Whoa, you're already flying high! How are those effects treating you? Want to go even higher with something stronger?";

export const MISSIONS = {
  weapon_hunt: { title: 'WEAPON HUNT', brief: 'Search the alleyways for weapons to prepare for the assault.' },
  hotel_assault: { title: 'HOTEL ASSAULT', brief: 'Infiltrate the hotel and wipe out Tribe Blue.', dest: 'hotel' },
  warehouse_fight: { title: 'WAREHOUSE SHOWDOWN', brief: 'Enter the warehouse and face waves of enemies.', dest: 'warehouse' },
  fight_club: { title: 'FIGHT CLUB', brief: 'Enter the fight club and defeat 20 fighters plus the sledgehammer boss.', dest: 'fightclub' },
  nightclub: { title: 'CLUB NEON', brief: 'Enter the hottest nightclub in the city and socialize with the party crowd.', dest: 'club' },
  basement_mission: { title: 'STEAMY BASEMENT', brief: 'Descend into the underground basement with your homeless companion to face the ultimate threat.', dest: 'basement' },
  street_racing: { soon: true, title: 'STREET RACE', brief: 'Race against 3 opponents for 3 laps on the underground racing circuit.', dest: 'garage' },
  laser_dodge: { soon: true, title: 'LASER FACILITY', brief: 'Navigate through the high-tech facility dodging deadly laser beams.', dest: 'tech' },
};

export const SHOP = [
  { id: 'smg', name: 'SMG', price: 200, desc: 'Rapid-fire submachine gun with high rate of fire' },
  { id: 'sniper', name: 'SNIPER RIFLE', price: 400, desc: "Long-range precision rifle with a scope" },
  { id: 'launcher', name: 'GRENADE LAUNCHER', price: 600, desc: 'Explosive launcher for maximum destruction' },
  { id: 'bazooka', name: 'BAZOOKA', price: 800, desc: 'Military rocket launcher with massive explosion radius' },
  { id: 'ammo', name: 'AMMO RESUPPLY', price: 60, desc: 'Fill every gun you own' },
];
