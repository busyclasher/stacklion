/**
 * Original pixel-art sprites for Deep Dive, written as palette-indexed strings.
 * '.' is transparent. Every row of a sprite must have the same width (checked in makeSprite).
 * Asset metadata is recorded in assets/manifest.json.
 */
export type Palette = Record<string, string>;
export interface SpriteDef {
  rows: string[];
  pal: Palette;
}

const OUT = '#141826';

const DIVER_PAL: Palette = {
  k: OUT,
  h: '#e3a83e',
  H: '#ffe08a',
  d: '#a0682a',
  g: '#8ff0ea',
  G: '#2a8a96',
  w: '#ffffff',
  s: '#f0703c',
  S: '#b4452a',
  t: '#39c6bc',
  T: '#1f7f7a',
  f: '#2b3550',
  F: '#5a6a96',
  y: '#fff3a0',
};

const DIVER_TOP = [
  '.....kkkkkk.....',
  '...kkhhhHHhkk...',
  '..khhhhhhHHhyk..',
  '.khhhhhkkkkkhdk.',
  '.khhhhkgggwgkdk.',
  '.khhhhkggggGkdk.',
  '.khhhhkgggGGkdk.',
  '.kdhhhhkkkkkddk.',
  'ttkddhhhhhhddk..',
  'tTkkkddddddkk...',
  'tTkssssssssk....',
  'tTkssssssssSkk..',
  'tTksssssssSSksk.',
  'tTkssssssSSkkssk',
  '.kkssssSSSSk.kk.',
  '..kSkkkkkkSk....',
];

export const DIVER_FRAMES: SpriteDef[] = [
  {
    pal: DIVER_PAL,
    rows: [...DIVER_TOP, '..kssk..kssk....', '..kssk..kssk....', '.kffFk..kffFk...', 'kfffk..kfffk....'],
  },
  {
    pal: DIVER_PAL,
    rows: [...DIVER_TOP, '..kssk...kssk...', '.kssk....kssk...', 'kffFk....kfFk...', 'ffk.......kffk..'],
  },
];
/** Helmet lamp position, relative to the sprite's top-left corner. */
export const DIVER_LAMP = { x: 12, y: 2 };

export const FISH_A: SpriteDef = {
  pal: { o: '#ff9a3c', w: '#fff4e0', e: OUT },
  rows: ['o..ooo..', 'oooowoo.', 'ooowooeo', 'oooowoo.', 'o..ooo..'],
};
export const FISH_B: SpriteDef = {
  pal: { b: '#3f7bff', y: '#ffd84a', e: OUT },
  rows: ['...bb..', 'y.bbbb.', 'yybbbeb', 'yybbbbb', 'y.bbbb.', '...bb..'],
};
export const FISH_C: SpriteDef = {
  pal: { p: '#ff6fae', P: '#ffc2dc', e: OUT },
  rows: ['p.pp..', 'ppPPpe', 'p.pp..'],
};

export const TURTLE: SpriteDef = {
  pal: { k: '#0e2a2a', c: '#4f9a4a', C: '#2f6b3a', l: '#a8c97a', e: OUT },
  rows: [
    '......kkkk......',
    '....kkcCcCkk....',
    '..lkcCcCcCcCk...',
    '.llkcCcCcCcCkll.',
    '..kcCcCcCcCcklle',
    '..kkkkkkkkkkkll.',
    '..ll......ll....',
    '.ll........ll...',
  ],
};

export const JELLY_FRAMES: SpriteDef[] = [
  {
    pal: { p: '#c77dff', P: '#f1d3ff', q: '#8a5cc2' },
    rows: [
      '..ppppp..',
      '.pPPppppp',
      'pPPpppppp',
      'ppppppppp',
      'pqpqpqpqp',
      '.q.q.q.q.',
      '.q..q..q.',
      'q..q..q..',
      '.q..q..q.',
      '..q..q..q',
    ],
  },
  {
    pal: { p: '#c77dff', P: '#f1d3ff', q: '#8a5cc2' },
    rows: [
      '.........',
      '..ppppp..',
      '.pPPpppp.',
      'pPPpppppp',
      'pqpqpqpqp',
      '.q.q.q.q.',
      '..q.q.q..',
      '.q..q..q.',
      '..q..q...',
      '.q..q..q.',
    ],
  },
];

export const LANTERNFISH: SpriteDef = {
  pal: { f: '#3a4f7a', g: '#7ff7ff', e: '#dff' },
  rows: ['f.fff.', 'ffgfge', 'f.fff.'],
};

export const SQUID: SpriteDef = {
  pal: { s: '#7a2f4a', S: '#a84a6a', b: '#7ff7ff' },
  rows: ['..ss..', '.sSSs.', '.sbss.', '.ssss.', '.ssbs.', '.ssss.', '.sbss.', 's.ss.s', 's.s.s.', '.s..s.', 's..s..'],
};

export const ANGLER: SpriteDef = {
  pal: { a: '#2a1e3a', A: '#4a3566', w: '#f2efe0', e: '#ffcc4d', L: '#4a3566' },
  rows: [
    '...........L..',
    '..........L...',
    '.....aaaaaL...',
    'a..aaAAaaaaa..',
    'aaaAAaaaaaeaa.',
    'aaAaaaaaaaaawa',
    'aaaaaaaaawawaw',
    'a.aAaaaaaaaaa.',
    '...aaaaaaaaa..',
    '.....aa..aa...',
  ],
};
export const ANGLER_LURE = { x: 11, y: 0 };

// ── static decorations (anchored at bottom centre) ──
export const CORAL_BRANCH: SpriteDef = {
  pal: { r: '#ff6f91', R: '#c2456a' },
  rows: ['r...r...r', 'r.r.r.r.r', '.rr.r.rr.', '..rrrrr..', 'r..rRr..r', '.r.rRr.r.', '..rrRrr..', '...rRr...', '...rRr...', '..RRRRR..'],
};
export const CORAL_BRAIN: SpriteDef = {
  pal: { o: '#ffa65c', O: '#c9733a' },
  rows: ['..oooo..', '.oOoOoo.', 'oOoOoOoo', 'oooooooo', '.OOOOOO.'],
};
export const SPONGE_TUBE: SpriteDef = {
  pal: { v: '#a77bff', V: '#6f4bc2', k: '#2a1a4a' },
  rows: ['vk..vk', 'vV..vV', 'vV.vkV', 'vVvVvV', 'vVvVvV', 'vVvVvV', 'vVvVvV', '.VVVV.'],
};
export const ANEMONE: SpriteDef = {
  pal: { a: '#ffd166', A: '#ff8c42' },
  rows: ['a.a.a.a', '.a.a.a.', 'aAaAaAa', '.AAAAA.', '..AAA..'],
};
export const SEA_FAN: SpriteDef = {
  pal: { f: '#a8456a', F: '#6e2a48' },
  rows: ['f.f..f.f..', '.f.ff.f.f.', 'f.f.f.f.ff', '.ff.ff.f..', '..f.f.ff..', '...fFf....', '....F.....', '....F.....', '...FFF....'],
};
export const STARFISH: SpriteDef = {
  pal: { s: '#e8a39a' },
  rows: ['..s..', 'sssss', '.sss.', 's...s'],
};
export const TUBE_WORMS: SpriteDef = {
  pal: { r: '#ff3b4f', w: '#e9e4d8', W: '#a9a396' },
  rows: ['r..r...', 'rr.rr.r', 'w..w.rr', 'w..w.w.', 'w.wW.w.', 'wWwW.wW', 'wWwWwWW', 'WWWWWWW'],
};
export const VENT: SpriteDef = {
  pal: { k: '#0b0e18', r: '#2a2f45', R: '#3d4466', o: '#ff7a2f', O: '#ffcf5a' },
  rows: [
    '..oOOo..',
    '.kooook.',
    '.krrRrk.',
    '.krRrrk.',
    '..krRk..',
    '..kRrk..',
    '.krrRrk.',
    '.krRrrrk',
    'krrrRrrk',
    'krRrrRrk',
    'krrRrrrk',
    'kkrrrrkk',
  ],
};
export const CRYSTAL: SpriteDef = {
  pal: { c: '#6f5cff', C: '#b8adff', d: '#3a2c99' },
  rows: ['..C..', '.cCc.', '.cCc.', 'ccCcd', 'cCccd', 'cCcdd', 'cCcd.', '.ccd.', '.dd..'],
};
export const CHEST: SpriteDef = {
  pal: { k: '#1a0f08', b: '#7a4a22', B: '#a5672e', g: '#ffcc4d', G: '#fff2a8' },
  rows: [
    '..kkkkkkkk..',
    '.kBBBBBBBBk.',
    'kBbbbbbbbbBk',
    'kggggGGggggk',
    'kbbbbgGbbbbk',
    'kBbbbggbbbBk',
    'kbbbbbbbbbbk',
    'kggggggggggk',
    'kkkkkkkkkkkk',
  ],
};
export const BOAT: SpriteDef = {
  pal: { k: '#1b2233', w: '#f4f1e6', W: '#c9c4b4', r: '#e2483a', R: '#a32f28', b: '#5fd0ff', f: '#ffcc4d' },
  rows: [
    '..........kff...........',
    '..........kf............',
    '........kkkkkkk.........',
    '........kwwbbwk.........',
    '..kkkkkkkwwwwwWkkkkkkk..',
    '.kwwwwwwwwwwwwwwwwwwwwk.',
    'krrrrrrrrrrrrrrrrrrrrrrk',
    '.krrrrrrrrrrrrrrrrrrrrk.',
    '..kRRRRRRRRRRRRRRRRRRk..',
    '...kkkkkkkkkkkkkkkkkk...',
  ],
};
/** Row of the boat sprite that sits at the waterline. */
export const BOAT_WATERLINE = 7;
