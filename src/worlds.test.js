import { describe, expect, it } from 'vitest';
import { toABC } from './arrange.js';
import { createSession, nextIdeaName, parseSessionFile, serializeSessionFile } from './session.js';
import { addKeeper, keeperStatus, pushThrow } from './keeper.js';
import { keepDiscovery } from './discovery.js';
import { groove, normalizeGrooveOpts } from './groove.js';
import { parse, sym, withSpelling } from './theory.js';
import { loopCost, similarOpening } from './quality.js';
import { rememberWorlds, WORLDS, rollWorld } from './worlds.js';

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

describe('curated first click', () => {
  it('keeps the exact numbered loop without adopting it or inheriting a previous edit', () => {
    const s = createSession();
    const options = { random: seeded(753), nameFor: world => nextIdeaName(s, world) };
    s.live = rollWorld('neonregen', options);
    s.origin = s.live;
    const heard = rollWorld('mitternacht', options);
    s.discovering = true;
    s.throws = pushThrow([], heard);
    s.keepers = addKeeper([], keepDiscovery(heard, 'one'));
    const next = rollWorld('mitternacht', options);
    s.throws = pushThrow(s.throws, next);
    const restored = parseSessionFile(serializeSessionFile(s));
    const [saved] = restored.keepers;
    expect(saved.name).toBe('Mitternacht 01');
    expect(saved.variants[0].name).toBe(saved.name);
    expect(saved.abc).toContain('T:Mitternacht 01\n');
    expect(saved.abc).toBe(heard.abc);
    expect(saved.origin.abc).toBe(heard.abc);
    expect(saved.origin.origin).toBeUndefined();
    expect(saved.groove).toEqual(heard.groove);
    expect(saved.briefText).toBeTruthy();
    expect(saved.ideaText).toBeTruthy();
    expect(keeperStatus(restored.keepers, heard)).toBe('saved');
    expect(keeperStatus(restored.keepers, next)).toBe('new');
    expect(restored.throws[0].name).toBe('Mitternacht 02');
    expect(restored.discovering).toBe(true);
    expect(restored.live.abc).toBe(s.live.abc);
    expect(restored.origin.abc).toBe(s.live.abc);
    expect(restored.previous).toBeNull();
  });

  it('offers six distinct profiles and avoids repeating a surprise', () => {
    expect(WORLDS.map(w => w.label)).toEqual(['Mitternacht', 'Aufbruch', 'Neonregen', 'Sommerlicht', 'Caféhaus', 'Kinomoment']);
    expect(WORLDS.find(w => w.id === 'cafehaus').program).toBe('0');
    // Wide piano voicing sounds hollow; Kinomoment stays compact and strong.
    expect(WORLDS.find(w => w.id === 'kinomoment').lage).toBe('kompakt');
    // No two worlds share a full signature of instruments and groove character.
    // Clear attacks only: no double bass, strings or pads blur the changes.
    for (const world of WORLDS) {
      expect(['0', '4', '24']).toContain(world.program);
      expect(['33', '38']).toContain(world.bassProgram);
    }
    const signatures = WORLDS.map(w => [w.program, w.bassProgram, w.grooveSettings.character].join('/'));
    expect(new Set(signatures).size).toBe(WORLDS.length);
    for (const world of WORLDS) {
      expect(world.phrases).toHaveLength(8);
      expect(new Set(world.phrases.map(phrase => phrase.join(','))).size).toBe(8);
    }
    for (const world of WORLDS) {
      const next = rollWorld(null, { previousId: world.id, random: () => 0 });
      expect(next.variants[0].worldId).not.toBe(world.id);
    }
  });

  it('keeps more than three opening figures in each world', () => {
    for (const world of WORLDS) {
      expect(new Set(world.patterns.map(p => p.up)).size).toBeGreaterThan(3);
    }
  });

  it.each(WORLDS.map(w => w.id))('%s avoids the last figure, key and phrase of that world', (id) => {
    const random = seeded(401);
    let lastByWorld = {};
    let prev;
    for (let i = 0; i < 24; i++) {
      const idea = rollWorld(id, { random, lastByWorld, previous: prev?.original ?? [] });
      if (prev) {
        expect(idea.original[0].root).not.toBe(prev.original[0].root);
        expect(idea.groove[0].up).not.toBe(prev.groove[0].up);
        const phraseOf = take => take.original.map(c => (c.root - take.original[0].root + 12) % 12).join(',');
        expect(phraseOf(idea)).not.toBe(phraseOf(prev));
      }
      lastByWorld = rememberWorlds([idea]);
      prev = idea;
    }
  });

  it('keeps a pinned key even when that world just used it', () => {
    const idea = rollWorld('aufbruch', {
      tonicPc: 0,
      lastByWorld: { aufbruch: { tonic: 0, up: 'x--x--x-' } },
      random: () => 0,
    });
    expect(idea.original[0].root).toBe(0);
  });

  it.each([
    ['mitternacht', 64, 78, '4', '33', 'ballade', 'schlicht'],
    ['aufbruch', 106, 124, '24', '33', 'soul', 'pulsierend'],
    ['neonregen', 86, 100, '4', '38', 'funk', 'synkopiert'],
    ['sommerlicht', 90, 106, '24', '33', 'latin', 'laufend'],
    ['cafehaus', 82, 98, '0', '33', 'shuffle', 'laufend'],
    ['kinomoment', 70, 86, '0', '33', 'filmisch', 'pulsierend'],
  ])('%s keeps its sound across varying, playable eight-bar ideas', (id, min, max, program, bassProgram, character, bass) => {
    const random = seeded(934);
    const openings = new Set();
    let previous = [];
    for (let i = 0; i < 40; i++) {
      const idea = rollWorld(id, { random, previous });
      const chords = parse(idea.chordsText);
      expect(chords).toHaveLength(8);
      openings.add(chords.slice(0, 4).map(c => (c.root - chords[0].root + 12) % 12).join());
      expect(idea).toMatchObject({ program, bassProgram, grooveSettings: { character, bass } });
      expect(idea.bpm).toBeGreaterThanOrEqual(min);
      expect(idea.bpm).toBeLessThanOrEqual(max);
      expect(normalizeGrooveOpts(idea.grooveSettings)).toMatchObject(idea.grooveSettings);
      expect(idea.groove).toHaveLength(4);
      for (const part of idea.groove) {
        for (const pattern of [part.up, part.alt, part.fill]) expect(pattern).toMatch(/^[x0-3][x0-3.-]{7}$/);
        expect(part.bass).toMatch(/^R[RFOA.-]{7}$/);
      }
      const world = WORLDS.find(entry => entry.id === id);
      expect(chords[0].q.startsWith('m') && !chords[0].q.startsWith('maj')).toBe(world.mode === 'minor');
      expect(similarOpening(chords, previous)).toBe(false);
      expect(chords.at(-1).root).not.toBe(chords[0].root);
      const [base] = idea.variants;
      expect(base.worldId).toBe(id);
      expect(base.bars).toEqual(chords.map(c => [c]));
      const abc = toABC(base, idea);
      expect(abc).toContain(`Q:1/4=${idea.bpm}`);
      expect(abc).toContain(`%%MIDI program ${program}\n`);
      expect(abc).toContain(`%%MIDI program ${bassProgram}\n`);
      expect(abc.match(/"[^"]+"/g)).toEqual(chords.map(c => `"${sym(c)}"`));
      expect(abc).not.toMatch(/undefined|NaN/);
      previous = chords;
    }
    expect(openings.size).toBeGreaterThanOrEqual(3);
  });

  it('honors pinned tempo and key without touching the active groove or spelling', () => {
    const before = structuredClone(groove);
    const [sharp] = parse('C/G#');
    const idea = rollWorld('aufbruch', { bpm: 83, tonicPc: 10, random: () => 0 });
    expect(idea.bpm).toBe(83);
    expect(idea.chordsText).toMatch(/^Bb/);
    expect(sym(sharp)).toBe('C/G#');
    expect(groove).toEqual(before);
    const previous = withSpelling(idea.chordsText, () => parse(idea.chordsText));
    expect(rollWorld('aufbruch', { previous, tonicPc: 10, random: () => 0 }).chordsText).not.toBe(idea.chordsText);
  });

  it('opens on the curated take and roundtrips with editable alternatives', () => {
    const idea = rollWorld('neonregen', { random: seeded(21) });
    expect(idea).toMatchObject({ loop: true, current: 0, movement: 'mittel' });
    const session = createSession();
    session.live = idea;
    const { live } = parseSessionFile(serializeSessionFile(session));
    expect(live.variants.map(v => v.name)).toEqual(['Neonregen', 'Mehr Farbe', 'Mehr Spannung', 'Abenteuer']);
    expect(live.chordsText).toBe(idea.chordsText);
    expect(live.abc).toBe(toABC(live.variants[0], live));
    expect(live.groove).toEqual(idea.groove);
  });
});

describe('loop selection', () => {
  it('recognizes a transposed near-copy despite new chord colors and a different ending', () => {
    expect(similarOpening(parse('C G Am F'), parse('Dadd9 A Bm7 Gmaj7'))).toBe(true);
    expect(similarOpening(parse('C G Am F'), parse('C G Am Dm'))).toBe(true);
    expect(similarOpening(parse('C G Am F'), parse('D Bm G A'))).toBe(false);
  });

  it('penalizes a jarring return to bar one and unbroken repetition', () => {
    const smooth = loopCost(parse('C Am F G'), 'kompakt');
    expect(loopCost(parse('C Am F F#'), 'kompakt')).toBeGreaterThan(smooth);
    expect(loopCost(parse('C C C C'), 'kompakt')).toBeGreaterThan(smooth);
  });
});
