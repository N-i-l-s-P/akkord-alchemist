import { pick } from './theory.js';

const upTok = /^[x0-3.-]{8}$/;
const bassTok = /^[RFOA.-]{8}$/;

export const CHARACTERS = [
  { id: 'zufall', label: 'Zufall' },
  { id: 'funk', label: 'Funk' },
  { id: 'soul', label: 'Soul' },
  { id: 'latin', label: 'Latin' },
  { id: 'offbeat', label: 'Offbeat' },
  { id: 'shuffle', label: 'Shuffle' },
  { id: 'elektronisch', label: 'Elektronisch' },
  { id: 'ballade', label: 'Ballade' },
  { id: 'filmisch', label: 'Filmisch' },
];

export const SPIELWEISEN = [
  { id: 'gemischt', label: 'Gemischt' },
  { id: 'anschlaege', label: 'Akkordanschläge' },
  { id: 'gebrochen', label: 'Gebrochen' },
  { id: 'arpeggio', label: 'Arpeggio' },
];

export const BASS_STYLES = [
  { id: 'familie', label: 'Zur Familie' },
  { id: 'schlicht', label: 'Schlicht' },
  { id: 'pulsierend', label: 'Pulsierend' },
  { id: 'laufend', label: 'Laufend' },
  { id: 'synkopiert', label: 'Synkopiert' },
  { id: 'oktav', label: 'Oktavsprünge' },
];

const CHAR_IDS = new Set(CHARACTERS.map((c) => c.id));
const SPIEL_IDS = new Set(SPIELWEISEN.map((s) => s.id));
const BASS_IDS = new Set(BASS_STYLES.map((s) => s.id));
const MOVE_IDS = new Set(['mix', 'ruhig', 'mittel', 'lebhaft']);

// 8 slots per bar. x = chord, 0-3 = single chord tone, - = hold, . = rest
// Bass: R root, F fifth, O octave, A approach note to the next bar
export const GROOVES = {
  ruhig: {
    up: [
      'x---x---',
      'x-----x-',
      'x---.x--',
      '.x----x-',
      'x--.---x',
      'x-.----x',
      '--x-----',
      'x-----.-',
      'x--x----',
      '.x--x---',
      'x---x-.x',
      '..x---x-',
      'x-.-x---',
      'x----x.-',
      '.x-----x',
      'x--.--x-',
      '-x---x--',
      '0-2-1---',
      '3---1-2-',
      'x---0-2-',
      '0---2---',
    ],
    bass: [
      'R---R---',
      'R-----R-',
      'R---.--.',
      '.R--.R--',
      'R--R----',
      'R-----A-',
      'R---F---',
      'R--.R---',
      '.R---R--',
      'R-----F-',
      'R-R-----',
      'R---O-A-',
    ],
  },
  mittel: {
    up: [
      'x--x--x-',
      '.x--x-x-',
      'x--x.x--',
      'x.x--x.-',
      '..x-x--x',
      'x---x.x-',
      '.x-x--x.',
      'x--.x--x',
      '.x.x--x-',
      'x-x-x---',
      'x-.x-x..',
      'x--012x-',
      '.x-.x-x.',
      'x-x--x-x',
      '..x-x-x-',
      'x--x-.x-',
      '.x--x.x-',
      'x.x-x--x',
      '.x-x.x-.',
      '0-2-1-3-',
      'x-0-2-1-',
    ],
    bass: [
      'R--.R--.',
      'R.R-R.R-',
      'R---R-F-',
      'R--R--F-',
      '.R--F.-A',
      'R-R---F-',
      'R..R--F-',
      'R---F-A-',
      'R--RF---',
      'R-F-O-F-',
      'R..R..F-',
      'R--F--A-',
    ],
  },
  lebhaft: {
    up: [
      '.x.x.x.x',
      'x.xx.x.x',
      'xx.x.xx.',
      '.x.xx.x.',
      'x.x.xx.x',
      'x-x.x-x.',
      '.xx.x.xx',
      'x.xx.x-x',
      'x.x.x.xx',
      'xx.xx.x.',
      'x.x01.23',
      '01230123',
      'x0x1x2x3',
      '.x.x.xx.',
      'x.xx.xx.',
      'xx.x.x.x',
      '.xx.xx.x',
      '0.x.2.x.',
      'x.x-x.x.',
      '02130213',
    ],
    bass: [
      'R.R.F.FA',
      'RORORORO',
      'R--R.FOA',
      'R.FR.OF.',
      'R.R.R.R.',
      'R.F.R.FA',
      'R.R-F.R.',
      '.R.R.F.A',
      'R-R.F-R.',
      'R.FR.OFA',
      'R.R.F.R.',
      'R.F.O.FA',
    ],
  },
};

export const FILLS = [
  'x-x-0123',
  '0123x---',
  'x--x3210',
  'x---..01',
  '3.2.1.0.',
  'x.x.0123',
  '..x-3210',
  'x--x.x-x',
  '0.1.2.3.',
  'x-0123x-',
  '.x.x3210',
  '3-2-1-0-',
  'x-x-x---',
  'x--x--x-',
  'x.x-x.x-',
  'x---x-x-',
];

export const ARCS = [
  ['ruhig', 'mittel', 'lebhaft', 'mittel'],
  ['mittel', 'mittel', 'lebhaft', 'ruhig'],
  ['ruhig', 'ruhig', 'mittel', 'lebhaft'],
  ['lebhaft', 'mittel', 'ruhig', 'lebhaft'],
];

export const BASS_POOLS = {
  schlicht: ['R-------', 'R---R---', 'R-----R-', 'R---F---', 'R-----F-', 'R--R----'],
  pulsierend: ['R-R-R-R-', 'R.R.R.R.', 'R-R-R-F-', 'R-R-F-R-', 'RRRR----', 'R-R-R---'],
  laufend: ['R-F-R-F-', 'R-R-F-A-', 'R-F-O-F-', 'RF-R-F-A', 'R-F-R-A-', 'RFR-F-R-'],
  synkopiert: ['R..R.R.-', '.R--R.R-', 'R-.R--R.', 'R..R--F-', '.R.R-.R-', 'R.--R.F-'],
  oktav: ['R-O-R-O-', 'RORORORO', 'R---O---', 'R-O-R-OA', 'RO-R-O-R', 'R--OR-O-'],
};

export const FAMILIES = {
  funk: {
    up: {
      ruhig: ['x.x-.x.-', 'x--x.x-.', '.x-x-.x-', 'x.x---x-', 'x.0-.2.-', 'x---0.2-'],
      mittel: ['x.x-.x.-', 'x--x.x-.', '.x-x-.x-', 'x.x-x.x-', 'x.0-.2.-', '0.2-.1.3'],
      lebhaft: ['x.xx.x.-', 'x.x-.xx-', '.xx-.x.x', 'x.x.x-.x', 'x.012.3-', '01.23.x.'],
    },
    fills: ['x.x-0123', 'x--x.x-x', '.x-x3210', 'x.x-x.x-', '0123x.x-', 'x.x-.x.-'],
    bassFamily: ['R..R.R.-', '.R--R.R-', 'R-.R--R.', 'R.R-.R.A', 'R..R--F-', '.R.R-.R-'],
  },
  soul: {
    up: {
      ruhig: ['x---x---', 'x--.x---', 'x-x---x-', 'x-----x-', 'x---0-2-', '0---2---'],
      mittel: ['x---x---', 'x--.x-x-', 'x-x---x-', 'x---x.x-', 'x-0-2---', '0-2-1---'],
      lebhaft: ['x--x--x-', 'x-x-x--x', 'x--x.x-x', 'x.x--x-x', 'x-012-3-', '0123x---'],
    },
    fills: ['x---0123', 'x--x3210', 'x-x-x---', '0123x---', 'x---x-x-', 'x--0123-'],
    bassFamily: ['R-------', 'R---R---', 'R-----R-', 'R---F---', 'R-----A-', 'R--R----'],
  },
  latin: {
    up: {
      ruhig: ['x--x--x-', 'x--x-x--', 'x-x--x--', 'x--x----', 'x--0--2-', '0--2--1-'],
      mittel: ['x--x--x-', 'x--x-x--', 'x-x--x-x', 'x--x--x.', 'x--0--2-', '0--2-1-3'],
      lebhaft: ['x--x--x-', 'x-xx--x-', 'x--x-xx-', 'xx-x--x-', 'x-012-3-', '0123--x-'],
    },
    fills: ['x--x--x-', 'x--x0123', 'x-x--x-x', '0123--x-', 'x--x3210', 'x--x--x.'],
    bassFamily: ['R--R--R-', 'R--R-F--', 'R-F--R-A', 'R--R--F-', 'R-R--R--', 'R--F--A-'],
  },
  offbeat: {
    up: {
      ruhig: ['.x.x.x.-', '.x---x.-', '--x-.x.-', '.x.x----', '.0.2.1.-', '.x.0.2.-'],
      mittel: ['.x.x.x.x', '.x.x.x.-', '.x.x.-x.', '.x.-.x.x', '.0.2.1.3', '.x.0.2.x'],
      lebhaft: ['.x.x.x.x', '.xx.x.xx', 'x.x.x.x.', '.x.xx.x.', '.0.2.1.3', '0.x.2.x.'],
    },
    fills: ['.x.x.x.x', '.x.x0123', '.x.x3210', '.0.1.2.3', '.x.x--x-', '.x.x.x.-'],
    bassFamily: ['.R.R.R.R', '.R.R.F.A', '.R--.R.-', 'R.R.R.R.', '.R.F.R.A', '.R.R-.R-'],
  },
  shuffle: {
    up: {
      ruhig: ['x-x---x-', 'x-x-x---', 'x--x-x--', 'x-x-----', 'x-0-2---', '0-2---1-'],
      mittel: ['x-x-x-x-', 'x-x--x-x', 'x--x-x--', 'x-x-x---', 'x-0-2-1-', '0-2-1-3-'],
      lebhaft: ['x-x-x-x-', 'x-xx-x-x', 'xx-x-x-x', 'x-x-xx-x', 'x-012-3-', '01-23-x-'],
    },
    fills: ['x-x-x-x-', 'x-x-0123', 'x-x-3210', '0-1-2-3-', 'x-x--x-x', 'x-x-x---'],
    bassFamily: ['R-R-R-R-', 'R-R-F-R-', 'R-R-R-A-', 'R-R-R---', 'R-F-R-F-', 'R-R---R-'],
  },
  elektronisch: {
    up: {
      ruhig: ['x-x-x-x-', 'x.x.x.x.', 'x---x-x-', 'x-x---x-', '0-2-1-3-', 'x-0-2-1-'],
      mittel: ['x.x.x.x.', 'x-x-x-x-', 'xxxxxxxx', 'x.x-x.x.', '0.2.1.3.', 'x.0.2.1.'],
      lebhaft: ['xxxxxxxx', 'x.x.x.x.', 'xx.xxxxx', 'x.xxxxxx', '01230123', 'x0x1x2x3'],
    },
    fills: ['xxxxxxxx', 'x.x.x.x.', '01230123', 'x-x-x-x-', 'x0x1x2x3', 'x.x.0123'],
    bassFamily: ['R-R-R-R-', 'R.R.R.R.', 'RRRRRRRR', 'R-R-R-F-', 'R.R.R.R-', 'R-R-R-R.'],
  },
  ballade: {
    up: {
      ruhig: ['x-------', 'x---x---', 'x-----x-', '-x------', '0-------', 'x-------'],
      mittel: ['x-------', 'x---x---', 'x-----x-', 'x--x----', '0---2---', 'x---0---'],
      lebhaft: ['x---x---', 'x--x----', 'x-x-----', 'x---x-x-', '0-2-1---', 'x-0-2---'],
    },
    fills: ['x-------', 'x---x---', '0-2-1---', 'x-----x-', '0123----', 'x---0-2-'],
    bassFamily: ['R-------', 'R---R---', 'R-----R-', 'R-------', 'R---F---', 'R-----F-'],
  },
  filmisch: {
    up: {
      ruhig: ['x-------', 'x-----x-', 'x---.---', '-x----x-', '0-------', 'x-----0-'],
      mittel: ['x-------', 'x-----x-', 'x---x---', '-x----x-', '0---2---', 'x---.0--'],
      lebhaft: ['x---x---', 'x--x--x-', 'x-----x-', 'x-x-----', '0-2---1-', 'x---012-'],
    },
    fills: ['x-------', 'x-----x-', '0-2-1-0-', 'x---x---', '0123----', 'x---.x--'],
    bassFamily: ['R-------', 'R-----R-', 'R---R---', 'R-------', 'R-----F-', 'R---.R--'],
  },
};

function assertPools() {
  for (const level of Object.keys(GROOVES)) {
    GROOVES[level].up.forEach((p) => {
      if (!upTok.test(p)) throw new Error(`bad up ${p}`);
    });
    GROOVES[level].bass.forEach((p) => {
      if (!bassTok.test(p)) throw new Error(`bad bass ${p}`);
    });
  }
  FILLS.forEach((p) => {
    if (!upTok.test(p)) throw new Error(`bad fill ${p}`);
  });
  for (const fam of Object.values(FAMILIES)) {
    for (const level of Object.keys(fam.up)) {
      fam.up[level].forEach((p) => {
        if (!upTok.test(p)) throw new Error(`bad family up ${p}`);
      });
    }
    fam.fills.forEach((p) => {
      if (!upTok.test(p)) throw new Error(`bad family fill ${p}`);
    });
    fam.bassFamily.forEach((p) => {
      if (!bassTok.test(p)) throw new Error(`bad family bass ${p}`);
    });
  }
  for (const pool of Object.values(BASS_POOLS)) {
    pool.forEach((p) => {
      if (!bassTok.test(p)) throw new Error(`bad bass pool ${p}`);
    });
  }
}
assertPools();

export function normalizeGrooveOpts(arg = {}) {
  if (typeof arg === 'string' || arg == null) {
    return {
      movement: MOVE_IDS.has(arg) ? arg : 'mix',
      character: 'zufall',
      spielweise: 'gemischt',
      bass: 'familie',
      lockFigure: false,
      lockBass: false,
    };
  }
  return {
    movement: MOVE_IDS.has(arg.movement) ? arg.movement : 'mix',
    character: CHAR_IDS.has(arg.character) ? arg.character : 'zufall',
    spielweise: SPIEL_IDS.has(arg.spielweise) ? arg.spielweise : 'gemischt',
    bass: BASS_IDS.has(arg.bass) ? arg.bass : 'familie',
    lockFigure: !!arg.lockFigure,
    lockBass: !!arg.lockBass,
  };
}

function matchesSpiel(pattern, spiel) {
  if (spiel === 'gemischt') return true;
  const tones = [...pattern].filter((ch) => 'x0123'.includes(ch));
  if (!tones.length) return spiel === 'anschlaege';
  const chords = tones.filter((ch) => ch === 'x').length;
  const singles = tones.length - chords;
  if (spiel === 'anschlaege') return singles === 0;
  if (spiel === 'arpeggio') return singles > 0 && singles >= chords;
  if (spiel === 'gebrochen') return chords > 0 && singles > 0;
  return true;
}

function filterSpiel(list, spiel) {
  const hit = list.filter((p) => matchesSpiel(p, spiel));
  return hit.length ? hit : list;
}

function pickAvoid(list, avoid) {
  if (!list.length) return avoid;
  if (list.length === 1 || avoid == null) return pick(list);
  const rest = list.filter((p) => p !== avoid);
  return pick(rest.length ? rest : list);
}

function figurePools(opts, level) {
  if (opts.character === 'zufall') {
    return {
      up: filterSpiel(GROOVES[level].up, opts.spielweise),
      fill: filterSpiel(FILLS, opts.spielweise),
    };
  }
  const fam = FAMILIES[opts.character];
  return {
    up: filterSpiel(fam.up[level], opts.spielweise),
    fill: filterSpiel(fam.fills, opts.spielweise),
  };
}

function bassPool(opts, level) {
  if (opts.bass !== 'familie') return BASS_POOLS[opts.bass];
  if (opts.character === 'zufall') return GROOVES[level].bass;
  return FAMILIES[opts.character].bassFamily;
}

const DYN = { ruhig: '!p!', mittel: '!mf!', lebhaft: '!f!' };

export let groove;

export function restoreGroove(next) {
  if (!next?.length) return groove;
  groove = next.map((sec) => ({ ...sec }));
  return groove;
}

export function newGroove(arg) {
  const opts = normalizeGrooveOpts(arg);
  const prev = groove;
  const arc = pick(ARCS);
  groove = arc.map((a, i) => {
    const level = opts.movement === 'mix' ? a : opts.movement;
    const prevSec = prev?.[i];
    const holdFigure = opts.lockFigure && prevSec;
    const holdBass = opts.lockBass && prevSec;
    if (holdFigure && holdBass) return { ...prevSec };
    const pools = figurePools(opts, level);
    const bass = bassPool(opts, level);
    return {
      up: holdFigure ? prevSec.up : pickAvoid(pools.up, prevSec?.up),
      alt: holdFigure ? prevSec.alt : pickAvoid(pools.up, prevSec?.alt),
      bass: holdBass ? prevSec.bass : pickAvoid(bass, prevSec?.bass),
      fill: holdFigure ? prevSec.fill : pickAvoid(pools.fill, prevSec?.fill),
      dyn: holdFigure ? prevSec.dyn : DYN[level],
    };
  });
  return groove;
}
