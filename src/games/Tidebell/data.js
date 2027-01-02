// TIDEBELL — words, wares and numbers.

export const NAMES = { marrow: 'Marrow', tansy: 'Tansy', odd: 'Odd', quill: 'Quill', bricket: 'Bricket', hob: 'Old Hob', fenn: 'Fenn', ione: 'Ione', wren: 'Wren', nell: 'Nell' }

export const CHARMS = {
    feather: { name: 'Gull Feather', text: 'Rolls cost half the breath.' },
    pearl: { name: 'Moon Pearl', text: 'The bell is ready again twice as fast.' },
    tooth: { name: 'Lamprey Tooth', text: 'Every sixth foe you fell gives back half a heart.' },
    coral: { name: 'Coral Ring', text: 'The third swing hits half again as hard.' },
    whisker: { name: "Cat's Whisker", text: 'You are hit less hard while wading.' },
}

export const STRIKERS = [
    { name: 'Driftwood Striker', dmg: 0 },
    { name: 'Brass Striker', dmg: 1, glim: 60, ore: 1 },
    { name: 'Stormglass Striker', dmg: 3, glim: 140, ore: 2 },
]

export const SHOP = [
    { id: 'tonic', label: 'Kelp tonic', text: 'Three hearts, when you need them.', cost: 20 },
    { id: 'coral', label: 'Coral Ring', text: CHARMS.coral.text, cost: 90, once: true },
    { id: 'heart', label: 'Heart of glass', text: 'One more heart, for good.', cost: 120, once: true },
]

export const FOES = {
    crab: { hp: 5, xp: 6, dmg: 1, r: 0.42, sp: 0.03, name: 'Skitter' },
    drownling: { hp: 8, xp: 9, dmg: 1, r: 0.36, sp: 0.026, name: 'Drownling' },
    jaw: { hp: 5, xp: 8, dmg: 1, r: 0.4, sp: 0.045, name: 'Lanternjaw' },
    gull: { hp: 4, xp: 8, dmg: 1, r: 0.4, sp: 0.05, name: 'Stormgull' },
    jelly: { hp: 6, xp: 9, dmg: 1, r: 0.42, sp: 0.014, name: 'Glass Jelly' },
    knight: { hp: 18, xp: 26, dmg: 2, r: 0.46, sp: 0.027, name: 'Shell Knight' },
    anemone: { hp: 6, xp: 7, dmg: 1, r: 0.45, sp: 0, name: 'Spitting Anemone' },
    pinch: { hp: 80, xp: 80, dmg: 2, r: 1.25, sp: 0.032, boss: true, name: 'Old Pinch', title: 'who wears the first bell tower' },
    choir: { hp: 170, xp: 110, dmg: 2, r: 1.05, sp: 0.07, boss: true, name: 'The Choir', title: 'three mouths, one hymn' },
    galvane: { hp: 190, xp: 150, dmg: 2, r: 1.0, sp: 0.06, boss: true, name: 'Galvane', title: 'the heron that swallowed a storm' },
    hush: { hp: 300, xp: 0, dmg: 2, r: 1.1, sp: 0.03, boss: true, name: 'The Hush', title: 'the quiet that grew where the bell was' },
}

export const TONGUES = [
    { flag: 'keepDone', name: 'the Tongue of Ebb', boss: 'pinch' },
    { flag: 'kelpDone', name: 'the Tongue of Flood', boss: 'choir' },
    { flag: 'forgeDone', name: 'the Tongue of Deep', boss: 'galvane' },
]

const n = (s) => TONGUES.filter((t) => s.flags[t.flag]).length

// What each person says, given everything that has happened. Returns lines, and may name an
// effect ('do') the sim applies when the last line is dismissed.
export function talk(who, s) {
    const f = s.flags, it = s.items
    switch (who) {
        case 'marrow':
            if (!f.bell) return { lines: ['You slept through it, Wren. The great bell cracked in the night.', 'Forty years the sea came and went when we rang. Now it has come, and it will not go.', 'It will not hear me. My ears are gone, and it knows. But you have small hands and a good arm.', 'Take the hand bell. Ring it like you mean it.'], do: 'bell' }
            if (!f.rung) return { lines: ['Go on. Ring it.'] }
            if (n(s) === 0) return { lines: ['There. It listens to you.', 'The great bell had three tongues, and all three were stolen. That is why it cracked.', 'The first is in Barnacle Keep, west over the marsh. Walk the tide road while it is dry.'] }
            if (n(s) < 3) return { lines: ['I felt that from here. ' + (n(s) === 1 ? 'One tongue home, two to find.' : 'Two home. One left.'), n(s) === 1 ? 'The second went north, over the broken bridge. You have something for gaps now.' : 'The last is in the Foundry on Stormglass Head. Swim the strait. The seal skin will hold you up.'] }
            if (!f.won) return { lines: ['All three. Then you can ask it for the big one.', 'Hold the bell, do not tap it. Hold it until your teeth hum. The whole sea will go.', 'Walk down past the east landing. The old belfry is on the bottom, and something is sitting in it.'] }
            return { lines: ['Listen. In, and out. All by itself.', 'It never needed us to order it about. It just wanted somebody to say good morning.'] }
        case 'tansy': return { menu: 'shop', lines: ['Tonics, rings, one glass heart. The glims you find on the beach spend fine here.'] }
        case 'odd': return { menu: 'smith', lines: [s.items.striker >= 2 ? 'That is the best thing I have ever made. Do not drop it in the sea.' : 'Bring me ore and glims and I will put a better head on that striker.'] }
        case 'quill':
            if (f.bottlesDone) return { lines: ['Five letters, forty years late. I have delivered three. Two of them cried.'] }
            if (it.bottles >= 5) return { lines: ['All five! That one is addressed to my mother.', 'Take this. It was in the oldest one.'], do: 'bottles' }
            return { lines: ['The post used to come by bottle. Five never got here.', 'They are lying where the flood hides them. Look when the sea is out. You have ' + (it.bottles || 0) + '.'] }
        case 'bricket':
            if (f.catDone) return { lines: ['Biscuit says you smell of crab. That is good. That is the best thing she says.'] }
            if (f.cat) return { lines: ['BISCUIT! You found her!', 'She wants you to have a whisker. She has loads.'], do: 'cat' }
            return { lines: ['My cat went to look at the lamp on the east rock. Then the sea came up.', 'She is called Biscuit. She is orange. She is not sorry.'] }
        case 'hob':
            if (f.lampsDone) return { lines: ['Three lamps lit. Reminds me of when we had ships.'] }
            if (f.l1 && f.l2 && f.l3) return { lines: ['I can see all three from here. Well, two and a glow.', 'I kept this for whoever did it.'], do: 'lamps' }
            return { lines: ['Three shore lamps, all dark. Southwest corner of town, north corner, and one up on the Cairn.', 'Give each a good knock with that striker and it will catch.'] }
        case 'fenn':
            if (!it.cloak) return { lines: ['That is the strait. Too deep at any tide, and it pulls.', 'You would have to be a seal.'] }
            if (n(s) < 3) return { lines: ['You ARE a seal. Well, go on. Straight across, Stormglass Head.'] }
            return { lines: ['When you ring the long one, the road down starts right here at the landing.'] }
        case 'nell':
            return { lines: ['Nell, post. The pier goes out as far as the letters want.', 'The tide takes it twice a day. Nobody has ever lost one on it.', 'Quill writes the most. Bottles? … If a letter wants to swim, who am I to stop it.'] }
        case 'ione':
            if (!it.cloak) return { lines: ['You came over the gap. Nobody comes over the gap.', 'My other skin is in the Cathedral, past the tide gates. Wear it if you find it. I am done with swimming.'] }
            return { lines: ['It suits you. Mind the knees.'] }
    }
    return { lines: ['...'] }
}

export const GRANTS = {
    harpoon: ['The Harpoon', 'Aim at an iron post and press TOOL: it pulls you across. It drags small foes to you, too.'],
    cloak: ['The Seal Cloak', 'Deep water holds you up now. Walk straight in.'],
    anchor: ['The Storm Anchor', 'Press TOOL to bring it down. It breaks cracked stone and any guard.'],
    bell: ['The Hand Bell', 'Press BELL. The sea goes out, or comes in. Mind where you are standing.'],
    key: ['A key', 'It fits one door in here.'], bigkey: ["The keeper's key", 'It fits the great door.'],
    heart: ['A glass heart', 'One more heart, for good.'], ore: ['Stormglass ore', 'Odd the smith will want this.'], glim20: ['Twenty glims', 'Sea glass. It spends.'],
}

// The next thing the story wants, and where. Used by the compass, and by the guide that plays.
export function objective(s) {
    const f = s.flags, it = s.items
    if (!f.bell) return { text: 'Talk to Marrow', map: 'sea', ent: 'marrow' }
    if (!f.rung) return { text: 'Ring the bell', map: s.map, ring: true }
    if (!f.keepDone) return { text: 'Find the first tongue: Barnacle Keep, west over the marsh', map: 'sea', ent: 'w-keep', in: 'keep' }
    if (!f.kelpDone) return { text: 'Find the second tongue: north, over the broken bridge', map: 'sea', ent: 'w-kelp', in: 'kelp' }
    if (!f.forgeDone) return { text: 'Find the third tongue: swim east to Stormglass Head', map: 'sea', ent: 'w-forge', in: 'forge' }
    if (!f.won && s.map === 'belfry') return { text: 'The Hush waits in the high room. Ring the bell in its face.', map: 'belfry', ent: 'hush', in: 'belfry', great: true }
    if (!f.won) return { text: s.map === 'sea' && s.level !== 2 ? 'Hold BELL until the whole sea leaves' : 'Go down to the Drowned Belfry', map: 'sea', ent: 'w-belfry', in: 'belfry', great: true }
    return { text: 'The tide keeps its own time now', map: 'sea', ent: 'marrow', done: true, it }
}
