import { describe, expect, it } from 'vitest';
import { TUTORIAL_LESSONS } from './tutorial.js';

describe('tutorial lessons', () => {
  it('covers the three levels in order', () => {
    expect(TUTORIAL_LESSONS).toHaveLength(8);
    expect(TUTORIAL_LESSONS[0].id).toBe('klangwelt');
    expect(TUTORIAL_LESSONS.at(-1).id).toBe('speichern');
    for (const lesson of TUTORIAL_LESSONS) {
      expect(lesson.title.length).toBeGreaterThan(3);
      expect(lesson.text.length).toBeGreaterThan(80);
      expect(lesson.tryLabel.length).toBeGreaterThan(3);
    }
  });
});
