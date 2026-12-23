import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const playbar = html.slice(html.indexOf('id="playbar"'), html.indexOf('<footer'));
const fineTune = html.slice(html.indexOf('id="fineTune"'), html.indexOf('id="playbar"'));

describe('playbar restore actions', () => {
  it('keeps listening controls in the playbar and hides the restore actions', () => {
    expect(playbar).toContain('id="hearOrigin"');
    expect(playbar).toContain('id="hearEdit"');
    expect(playbar).toContain('id="remember"');
    expect(playbar).toContain('id="bpm"');
    expect(playbar).toContain('id="tempoSlider"');
    expect(playbar).not.toContain('>Expert</button>');
    expect(playbar).not.toContain('id="editIdea"');
    expect(html).toContain('<h2>Weiterverwenden</h2>');
    expect(html).not.toContain('id="abcsave"');
    expect(html).not.toContain('id="abcDetails"');
    expect(html).toContain('id="abc"');
    expect(html).toContain('id="briefs"');
    expect(html).toMatch(/id="editSequence"[^>]*disabled|disabled[^>]*id="editSequence"/);
    expect(html).toContain('Coming Soon');
    expect(html).toContain('id="composer"');
    expect(html.indexOf('id="emotionPanel"')).toBeLessThan(html.indexOf('id="tiles"'));
    expect(html.indexOf('id="tiles"')).toBeLessThan(html.indexOf('id="scoreToggle"'));
    expect(html.indexOf('id="scoreToggle"')).toBeLessThan(html.indexOf('id="paper"'));
    expect(html.indexOf('id="paper"')).toBeLessThan(html.indexOf('id="fineTune"'));
    expect(html).toContain('<summary>Expert</summary>');
    expect(html).toMatch(/id="variant"[^>]*hidden|hidden[^>]*id="variant"/);
    expect(html).toMatch(/id="tabHarmony"[^>]*hidden|hidden[^>]*id="tabHarmony"/);
    expect(html).toContain('id="tabSound"');
    expect(html).toContain('id="tabGroove"');
    expect(html).not.toContain('Neuer Groove');
    expect(html).not.toContain('id="regroove"');
    expect(html).toContain('id="midiIn"');
    const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    expect(css).not.toMatch(/#fineTune[^{]*\{[^}]*display:\s*none/);
    expect(playbar).not.toContain('id="restoreStart"');
    expect(playbar).not.toContain('id="previousTake"');
    expect(fineTune).toMatch(/class="[^"]*restore-row[^"]*"[^>]*hidden|hidden[^>]*class="[^"]*restore-row/);
  });

  it('opens Meine Ideen from the playbar as its own dialog', () => {
    expect(playbar).toContain('id="openKeepersBar"');
    expect(html).toContain('id="keeperDialog"');
    const dialog = html.slice(html.indexOf('id="keeperDialog"'), html.indexOf('id="playbar"'));
    expect(dialog).toContain('id="keeperSection"');
    expect(dialog).toContain('id="keeperMore"');
    expect(dialog).toContain('id="keeperDialogClose"');
  });
});
