import { describe, expect, it } from 'vitest';
import { parse } from './theory.js';
import { buildSimpleBrief, buildSongIdeaSeed, fingerprint } from './brief.js';

const grooveRuhig = [
  { up: 'x-------', alt: 'x---x---', bass: 'R-------', fill: 'x---..01', dyn: '!p!' },
  { up: 'x-------', alt: '0-1-2-3-', bass: 'R---F---', fill: 'x---..01', dyn: '!p!' },
  { up: 'x-----x-', alt: '.x------', bass: 'R-----F-', fill: 'x---..01', dyn: '!p!' },
  { up: 'x-------', alt: '3---1-2-', bass: 'R---O-A-', fill: 'x---..01', dyn: '!p!' },
];

const grooveLebhaft = [
  { up: '.x.x.x.x', alt: '01230123', bass: 'R.R.F.FA', fill: '0123x---', dyn: '!f!' },
  { up: 'xx.xx.x.', alt: 'x0x1x2x3', bass: 'RORORORO', fill: 'x--x3210', dyn: '!f!' },
  { up: '02130213', alt: '32103210', bass: 'R--R.FOA', fill: '3.2.1.0.', dyn: '!f!' },
  { up: '.x.x.x.x', alt: 'x.x01.23', bass: 'R.FR.OF.', fill: 'x-x-0123', dyn: '!f!' },
];

function input(overrides = {}) {
  const bars = parse('Am, F, C, G').map((c) => [c]);
  return {
    variant: { name: 'Original', text: 'Deine Folge ohne Änderungen.', bars },
    style: 'pop',
    mut: 2,
    program: '0',
    bpm: 96,
    movement: 'ruhig',
    groove: grooveRuhig,
    ...overrides,
  };
}

describe('fingerprint', () => {
  it('names the flat progression and tonic quality', () => {
    const fp = fingerprint(input());
    expect(fp.progression).toBe('Am F C G');
    expect(fp.tonic).toBe('Am');
    expect(fp.mode).toBe('moll');
    expect(fp.bars).toBe(4);
  });

  it('flags extensions and slash basses from the active bars', () => {
    const bars = parse('Cmaj7, Am9, F/A, G7sus4').map((c) => [c]);
    const fp = fingerprint(input({ variant: { name: 'Mehr Farbe', text: '…', bars }, style: 'jazz' }));
    expect(fp.progression).toBe('Cmaj7 Am9 F/A G7sus4');
    expect(fp.hasExtensions).toBe(true);
    expect(fp.hasSus).toBe(true);
    expect(fp.hasSlash).toBe(true);
    expect(fp.triadShare).toBeLessThan(0.5);
  });

  it('scores groove density from patterns', () => {
    const quiet = fingerprint(input({ groove: grooveRuhig, movement: 'ruhig' }));
    const lively = fingerprint(input({ groove: grooveLebhaft, movement: 'lebhaft' }));
    expect(lively.grooveDensity).toBeGreaterThan(quiet.grooveDensity);
  });

  it('derives energy from BPM bands, not groove movement', () => {
    expect(fingerprint(input({ bpm: 72, movement: 'lebhaft', groove: grooveLebhaft })).energy).toBe(
      'ruhig',
    );
    expect(fingerprint(input({ bpm: 96, movement: 'ruhig', groove: grooveRuhig })).energy).toBe(
      'mittel',
    );
    expect(fingerprint(input({ bpm: 128, movement: 'ruhig', groove: grooveRuhig })).energy).toBe(
      'lebhaft',
    );
  });
});

describe('buildSimpleBrief', () => {
  it('is deterministic for the same snapshot', () => {
    const a = buildSimpleBrief(input());
    const b = buildSimpleBrief(input());
    expect(a).toBe(b);
  });

  it('embeds bpm, instrument, chords and upload guidance', () => {
    const text = buildSimpleBrief(input({ program: '48', bpm: 84 }));
    expect(text).toMatch(/84\s*BPM/);
    expect(text).toMatch(/Streicher/);
  });

  it('names a separate bass instrument when present', () => {
    const text = buildSimpleBrief(input({ program: '0', bassProgram: '33', lage: 'weit' }));
    expect(text).toMatch(/E-Bass/);
    expect(text.toLowerCase()).toMatch(/weit/);
    expect(text).toContain('Am F C G');
    expect(text.toLowerCase()).toMatch(/wav|upload|referenz|hochgeladen/);
    expect(text).not.toMatch(/undefined/);
    expect(text.length).toBeLessThan(3000);
  });

  it('stays complete for high hash seeds (film/pad/moll)', () => {
    const text = buildSimpleBrief(
      input({
        style: 'film',
        program: '89',
        bpm: 72,
        variant: {
          name: 'Mehr Farbe',
          text: '…',
          bars: parse('Bbm, Gb, Fm, Bbm').map((c) => [c]),
        },
      }),
    );
    expect(text).not.toMatch(/undefined/);
    expect(text).toContain('Bbm Gb Fm Bbm');
    expect(text).toMatch(/Pad/);
  });

  it('changes wording when harmony fingerprint changes', () => {
    const plain = buildSimpleBrief(input({ style: 'folk' }));
    const lush = buildSimpleBrief(
      input({
        style: 'jazz',
        variant: {
          name: 'Mehr Farbe',
          text: '…',
          bars: parse('Cmaj9, Am9, Dm9, G13').map((c) => [c]),
        },
      }),
    );
    expect(plain).not.toBe(lush);
    expect(lush).toMatch(/maj9|9|13|Jazz|farbig|erweitert/i);
    expect(plain).toMatch(/Am F C G/);
  });

  it('opens with BPM tempo feel, not mittlerer-Entwurf; no vocal cue', () => {
    const calm = buildSimpleBrief(input({ bpm: 68, movement: 'mix', groove: grooveRuhig }));
    const mid = buildSimpleBrief(input({ bpm: 96 }));
    const wild = buildSimpleBrief(
      input({
        bpm: 132,
        movement: 'lebhaft',
        groove: grooveLebhaft,
        mut: 3,
        variant: {
          name: 'Abenteuer',
          text: 'Die Folge springt in eine neue Klangwelt.',
          bars: parse('Am, F, C, G').map((c) => [c]),
        },
      }),
    );
    expect(calm).toMatch(/68\s*BPM/);
    expect(calm).toMatch(/eher langsam/i);
    expect(mid).toMatch(/96\s*BPM/);
    expect(mid).toMatch(/im mittleren Tempo/i);
    expect(mid).not.toMatch(/mittlerer\s+\w+-Entwurf/i);
    expect(wild).toMatch(/132\s*BPM/);
    expect(wild).toMatch(/eher zügig/i);
    expect(wild).toMatch(/Abenteuer|dicht|getrieben|sprung/i);
    expect(calm.toLowerCase()).not.toMatch(/gesang/);
    expect(wild.toLowerCase()).not.toMatch(/gesang/);
  });
});

describe('buildSongIdeaSeed', () => {
  it('is deterministic, musical-only, no title/WAV/metaphor blocks', () => {
    const a = buildSongIdeaSeed(input());
    const b = buildSongIdeaSeed(input());
    expect(a).toBe(b);
    expect(a).toMatch(/\[Genre\]/);
    expect(a).toMatch(/\[Tempo\]/);
    expect(a).toMatch(/\[Energie\]/);
    expect(a).not.toMatch(/\[Titel\]/);
    expect(a).not.toMatch(/\[Kernidee\]/);
    expect(a.toLowerCase()).not.toMatch(/\bwav\b/);
    expect(a).not.toContain('Am F C G');
    expect(a).not.toMatch(/\b[A-G][#b]?(maj7|m7|sus|add9|dim)\b/);
    expect(a.toLowerCase()).not.toMatch(/\bprogression\b/);
    expect(a).not.toMatch(/\b[A-G][#b]?(?:m(?!it)\b|(?:maj|min|sus|add|dim))/);
  });

  it('still carries style, tempo and instrument', () => {
    const text = buildSongIdeaSeed(input({ style: 'film', program: '89', bpm: 72 }));
    expect(text).toMatch(/Filmmusik/);
    expect(text).toMatch(/72\s*BPM/);
    expect(text).toMatch(/Pad/);
  });
});
