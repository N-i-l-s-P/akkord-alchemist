import { sym } from './theory.js';

const INSTRUMENTS = {
  0: 'Piano',
  4: 'E-Piano',
  24: 'Gitarre',
  33: 'E-Bass',
  38: 'Synthbass',
  43: 'Kontrabass',
  48: 'Streicher',
  89: 'Pad',
};

const STYLE_LABEL = {
  pop: 'Pop',
  jazz: 'Jazz',
  neo: 'Neo-Soul',
  film: 'Filmmusik',
  folk: 'Folk',
  blues: 'Blues',
  rock: 'Rock',
  ambient: 'Ambient',
  latin: 'Latin',
};

const EXT = new Set(['maj7', 'maj9', 'm7', 'm9', 'add9', 'madd9', '9', '13', '7', '7b9', 'maj7#11', '7#11', 'm7b5']);
const SUS = new Set(['sus2', 'sus4', '7sus4']);
const TRIAD = new Set(['', 'm', 'dim']);

const DYN_ENERGY = { '!p!': 'ruhig', '!mf!': 'mittel', '!f!': 'lebhaft' };

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickAt(seed, list) {
  return list[(seed >>> 0) % list.length];
}

function flatChords(bars) {
  return bars.flatMap((bar) => bar.map(sym));
}

function patternHits(pattern) {
  let hits = 0,
    rests = 0;
  for (const ch of pattern || '') {
    if (ch === '.') rests += 1;
    else if (ch !== '-') hits += 1;
  }
  return { hits, rests, len: (pattern || '').length || 1 };
}

/** Tempo band → brief energy (BPM is usually static; groove may still vary). */
export function energyFromBpm(bpm) {
  const n = +bpm || 72;
  if (n < 80) return 'ruhig';
  if (n > 110) return 'lebhaft';
  return 'mittel';
}

function grooveStats(groove) {
  if (!Array.isArray(groove) || !groove.length) {
    return { density: 0.35, arc: [], arpeggio: false, held: false };
  }
  let hits = 0,
    rests = 0,
    arpeggio = 0,
    held = 0;
  const arc = [];
  for (const sec of groove) {
    arc.push(DYN_ENERGY[sec.dyn] || 'mittel');
    for (const key of ['up', 'alt', 'bass', 'fill']) {
      const p = sec[key] || '';
      const s = patternHits(p);
      hits += s.hits;
      rests += s.rests;
      if (/[0-3]{3,}/.test(p)) arpeggio += 1;
      if (/^x-{3,}/.test(p) || /x-{4,}/.test(p)) held += 1;
    }
  }
  const density = hits / Math.max(1, hits + rests);
  return {
    density,
    arc,
    arpeggio: arpeggio >= 2,
    held: held >= 2,
  };
}

/** Stable musical facts from the current Alchemist snapshot. */
export function fingerprint(snap) {
  const bars = snap.variant?.bars || [];
  const chords = flatChords(bars);
  const qualities = bars.flat().map((c) => c.q);
  const n = Math.max(1, qualities.length);
  const triadN = qualities.filter((q) => TRIAD.has(q)).length;
  const extN = qualities.filter((q) => EXT.has(q)).length;
  const susN = qualities.filter((q) => SUS.has(q)).length;
  const slashN = bars.flat().filter((c) => c.bass != null && c.bass !== c.root).length;
  const first = bars[0]?.[0];
  const q0 = first?.q || '';
  const mode = !first ? 'offen' : q0 === 'm' || (q0.startsWith('m') && !q0.startsWith('maj')) ? 'moll' : 'dur';
  const g = grooveStats(snap.groove);
  const movement = snap.movement || 'mix';
  const bpm = +snap.bpm || 72;
  return {
    progression: chords.join(' '),
    tonic: first ? sym(first) : '',
    mode,
    bars: bars.length,
    hasExtensions: extN > 0,
    hasSus: susN > 0,
    hasSlash: slashN > 0,
    triadShare: triadN / n,
    extensionShare: extN / n,
    grooveDensity: g.density,
    energy: energyFromBpm(bpm),
    arc: g.arc,
    arpeggio: g.arpeggio,
    held: g.held,
    style: snap.style || 'pop',
    mut: +snap.mut || 2,
    program: String(snap.program ?? '0'),
    bassProgram: snap.bassProgram == null || snap.bassProgram === '' ? 'same' : String(snap.bassProgram),
    lage: snap.lage || 'kompakt',
    bpm,
    movement,
    variantName: snap.variant?.name || 'Original',
    variantText: snap.variant?.text || '',
  };
}

function harmonyClause(fp, seed) {
  if (fp.extensionShare >= 0.5) {
    return pickAt(seed, [
      `Die Harmonie bleibt bewusst farbig (${fp.progression}) mit erweiterten Akkorden`,
      `Tragende Akkordfarben: ${fp.progression} — maj/min-Erweiterungen sollen hörbar bleiben`,
      `Offene Jazz-/Soul-Harmonie über ${fp.progression}, Erweiterungen nicht zu Dreiklängen glätten`,
    ]);
  }
  if (fp.hasSus || fp.hasSlash) {
    return pickAt(seed, [
      `Die Folge ${fp.progression} lebt von ${fp.hasSus ? 'Sus-Spannungen' : 'Bassläufen'}; diese Bewegung beibehalten`,
      `Akkordgerüst ${fp.progression} mit ${fp.hasSlash ? 'wechselnden Bässen' : 'Sus-Farben'} als Leitfaden`,
      `Harmonisch an ${fp.progression} gekoppelt — ${fp.hasSus ? 'Sus-Auflösungen' : 'Slash-Bass'} nicht einebnen`,
    ]);
  }
  if (fp.triadShare >= 0.75) {
    return pickAt(seed, [
      `Klare Dreiklangsfolge ${fp.progression} — schlicht, singbar, ohne unnötige Jazz-Extensions`,
      `Direkte Harmonik ${fp.progression}; die Einfachheit ist Absicht`,
      `Folk-/Pop-Gerüst ${fp.progression} mit unverzierten Akkorden`,
    ]);
  }
  return pickAt(seed, [
    `Akkordfolge ${fp.progression} als festes Gerüst`,
    `Die Harmonie folgt exakt ${fp.progression}`,
    `Auf dem Progressionskern ${fp.progression} aufbauen`,
  ]);
}

function energyClause(fp, seed) {
  if (fp.movement === 'mix' && fp.arc.length >= 2) {
    const path = fp.arc.join(' → ');
    return pickAt(seed, [
      `Der Groove-Bogen läuft ${path}`,
      `Dynamik in Abschnitten: ${path}`,
      `Energie wechselt entlang ${path}`,
    ]);
  }
  const grooveFeel = fp.movement !== 'mix' ? fp.movement : fp.energy;
  if (grooveFeel === 'ruhig') {
    return pickAt(seed, [
      fp.held
        ? 'Groove eher gehalten und luftig, lange Akkorde, wenig Bewegung'
        : 'Ruhiger, getragener Pulse mit Raum zwischen den Anschlägen',
      'Spielweise ruhig und getragen, keine hektischen Fills',
    ]);
  }
  if (grooveFeel === 'lebhaft') {
    return pickAt(seed, [
      fp.arpeggio
        ? 'Lebhafter, dichter Groove mit arpeggierten Figuren und kurzem Atem'
        : 'Getriebener, dichter Groove — synkopierte Anschläge, wenig Leerlauf',
      'Energie lebhaft und vorwärts, rhythmisch dicht',
    ]);
  }
  return pickAt(seed, [
    'Groove im mittleren Tempo-Feel, klarer Pocket',
    'Rhythmisch ausgeglichen: weder Ballade noch Raserei',
  ]);
}

function variantClause(fp, seed) {
  if (fp.variantName === 'Mehr Farbe' || fp.variantName === 'Farbe') {
    return pickAt(seed, [
      'Variante Mehr Farbe: dieselbe Richtung, mehr Schattierungen und geliehene Akkorde',
      'Als farbige Umdeutung der Grundfolge lesen, nicht als neuen Song',
    ]);
  }
  if (fp.variantName === 'Mehr Spannung' || fp.variantName === 'Spannung') {
    return pickAt(seed, [
      'Variante Mehr Spannung: kurze Zwischenakkorde ziehen zum nächsten Ziel — Dominanten dürfen knacken',
      'Spannungs-Brücken zwischen den Zielen hörbar lassen',
    ]);
  }
  if (fp.variantName === 'Abenteuer') {
    return pickAt(seed + fp.mut, [
      fp.mut >= 4
        ? 'Variante Abenteuer: mutiger Tonartsprung — den Bruch nicht glätten'
        : 'Variante Abenteuer: der Schluss oder Mittelteil öffnet eine neue Klangwelt',
      'Abenteuer-Harmonie: Sprungstelle markieren, dann wieder landen',
    ]);
  }
  return pickAt(seed, [
    'Variante Original: der Progression treu bleiben',
    'Originalfolge ohne harmonische Umwege',
  ]);
}

function styleTexture(fp, seed) {
  const label = STYLE_LABEL[fp.style] || fp.style;
  const modeWord = fp.mode === 'moll' ? 'molligen' : fp.mode === 'dur' ? 'durigen' : 'offenen';
  return pickAt(seed, [
    `${label}-Färbung über einem ${modeWord} Zentrum auf ${fp.tonic}`,
    `${modeWord.charAt(0).toUpperCase() + modeWord.slice(1)} ${label}-Kontext mit Tonika ${fp.tonic}`,
    `Klangwelt ${label}, tonal um ${fp.tonic}`,
  ]);
}

function instrumentLead(fp) {
  return INSTRUMENTS[fp.program] || 'Piano';
}

function klangLead(fp) {
  const bits = [];
  if (fp.bassProgram === 'off') bits.push('Bass aus');
  else if (fp.bassProgram && fp.bassProgram !== 'same' && fp.bassProgram !== fp.program) {
    bits.push(INSTRUMENTS[fp.bassProgram] || 'eigener Bass');
  }
  if (fp.lage === 'weit') bits.push('Lage weit');
  if (fp.lage === 'luftig') bits.push('Lage luftig');
  return bits.length ? ' ' + bits.join(', ') + '.' : '';
}

function uploadClause(seed) {
  return pickAt(seed, [
    'Nutze die hochgeladene WAV als harmonische und rhythmische Referenz: Arrangement und Klang menschlich neu interpretieren, den Synth-MIDI-Charakter nicht kopieren',
    'Die WAV ist nur Gerüst — gleiche Akkorde und Groove-Energie, aber Band-Realismus statt steifer Synthesizer-Begleitung',
    'Auf der WAV-Referenz aufbauen: Harmonie und Pulse übernehmen, Instrumentierung und Raum frisch gestalten',
  ]);
}

function closingClause(fp, seed) {
  const bits = [];
  if (fp.hasExtensions) bits.push('Erweiterungen hörbar lassen');
  if (fp.energy === 'ruhig') bits.push('viel Luft zwischen den Anschlägen');
  if (fp.energy === 'lebhaft') bits.push('dichten Groove nicht ausdünnen');
  if (fp.mode === 'moll') bits.push('mollige Grundfarbe halten');
  const hint = bits.length
    ? pickAt(seed, bits)
    : pickAt(seed, ['klare Stimmenführung', 'kein zweites chaotisches Begleitnetz']);
  return `Fokus: ${hint}.`;
}

/** Deterministic Suno Simple Mode brief from an Alchemist snapshot. */
export function buildSimpleBrief(snap) {
  const fp = fingerprint(snap);
  const seed = hash(
    [fp.progression, fp.style, fp.variantName, fp.energy, fp.program, fp.bassProgram, fp.lage, fp.bpm, fp.movement, fp.mut].join('|'),
  );
  const inst = instrumentLead(fp);
  const tempoFeel =
    fp.bpm < 80 ? 'eher langsam' : fp.bpm > 110 ? 'eher zügig' : 'im mittleren Tempo';
  const opening = `Ein ${STYLE_LABEL[fp.style] || fp.style}-Entwurf bei ${fp.bpm} BPM (${tempoFeel}) mit ${inst} als Ausgangsklang.${klangLead(fp)} ${styleTexture(fp, seed)}.`;
  const body = `${harmonyClause(fp, seed >>> 3)}. ${energyClause(fp, seed >>> 7)}. ${variantClause(fp, seed >>> 11)}.`;
  const upload = `${uploadClause(seed >>> 15)}.`;
  const end = closingClause(fp, seed >>> 19);
  return [opening, body, upload, end].join(' ').replace(/\s+/g, ' ').trim();
}

function energyLabel(fp) {
  return { ruhig: 'ruhig', mittel: 'mittel', lebhaft: 'lebhaft' }[fp.energy] || 'mittel';
}

function feelClause(fp, seed) {
  if (fp.energy === 'ruhig') {
    return pickAt(seed, [
      'getragener Groove, wenig Dichte',
      'lange Töne, klare Pausen',
      'zurückhaltende Dynamik',
    ]);
  }
  if (fp.energy === 'lebhaft') {
    return pickAt(seed, [
      'antriebsstark, synkopiert',
      'hohe rhythmische Dichte',
      'kräftige Akzente im Groove',
    ]);
  }
  return pickAt(seed, [
    'stabiler mittlerer Puls',
    'ausgewogene Dynamik mit klarem Höhepunkt',
  ]);
}

function mutClause(fp, seed) {
  if (fp.mut >= 4) {
    return pickAt(seed, [
      'starke harmonische Abweichungen erlaubt',
      'Form und Wendungen dürfen abrupt wechseln',
    ]);
  }
  if (fp.mut >= 3) {
    return pickAt(seed, ['deutliche Reibung in den Wendungen', 'kühne Akkordwechsel, Kern erkennbar']);
  }
  if (fp.mut <= 1) {
    return pickAt(seed, ['vertraute Wendungen, wenig Experiment', 'eingängige Bögen, stabile Form']);
  }
  return pickAt(seed, [
    'leichte Varianten in Farbe und Bewegung',
    'vertrautes Gerüst mit wenigen Schattierungen',
  ]);
}

function variantMood(fp, seed) {
  if (fp.variantName === 'Mehr Farbe' || fp.variantName === 'Farbe')
    return pickAt(seed, ['mehr Akkordfarbe und Extensions', 'weichere harmonische Schattierungen']);
  if (fp.variantName === 'Mehr Spannung' || fp.variantName === 'Spannung')
    return pickAt(seed, ['mehr Zwischenakkorde und Dominanten', 'kurze Spannungsbögen vor der Auflösung']);
  if (fp.variantName === 'Abenteuer')
    return pickAt(seed, ['stärkerer tonaler Sprung in der zweiten Hälfte', 'neue harmonische Region, gleicher Puls']);
  return pickAt(seed, ['direkte harmonische Linie', 'wenig Ablenkung vom Kernsatz']);
}

/**
 * Song-idea seed for Mastermind: musical parameters only — no title, metaphors, or WAV.
 */
export function buildSongIdeaSeed(snap) {
  const fp = fingerprint(snap);
  const seed = hash(
    ['idea', fp.style, fp.variantName, fp.energy, fp.program, fp.bassProgram, fp.lage, fp.bpm, fp.movement, fp.mut, fp.mode, fp.bars].join('|'),
  );
  const inst = instrumentLead(fp);
  const label = STYLE_LABEL[fp.style] || fp.style;
  const tempoFeel =
    fp.bpm < 80 ? 'eher langsam' : fp.bpm > 110 ? 'eher zügig' : 'im mittleren Tempo';
  const modeFeel =
    fp.mode === 'moll' ? 'Moll-Grundfarbe' : fp.mode === 'dur' ? 'Dur-Grundfarbe' : 'offene Grundfarbe';
  const lines = [
    `[Genre] ${label}`,
    `[Tempo] ${fp.bpm} BPM (${tempoFeel})`,
    `[Energie] ${energyLabel(fp)} — ${feelClause(fp, seed >>> 7)}`,
    `[Harmonie] ${modeFeel}; ${mutClause(fp, seed >>> 11)}`,
    `[Instrumente] ${inst} führt${fp.bassProgram === 'off' ? ', Bass aus' : fp.bassProgram && fp.bassProgram !== 'same' && fp.bassProgram !== fp.program ? ', Bass ' + (INSTRUMENTS[fp.bassProgram] || 'eigen') : ''}${fp.lage === 'weit' || fp.lage === 'luftig' ? ', Lage ' + fp.lage : ''}; Begleitung und Texturen neu setzen`,
    `[Arrangement] ${variantMood(fp, seed >>> 19)}`,
  ];
  return lines.join('\n');
}
