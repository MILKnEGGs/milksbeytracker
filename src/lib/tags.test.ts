import { describe, expect, it } from 'vitest';
import { PARTS, part } from './catalog';
import { dropTag, readTags, tagMatches, TAGS, type Tag } from './tags';

const find = (kind: string, q: string, tapped: Tag[] = [], free = true) => PARTS.filter((p) => p.kind === kind && tagMatches(p, q, tapped, TAGS, free));

describe('tags', () => {
  it('reads tags out of a search, even half typed', () => {
    expect(readTags('attack shark', TAGS)).toEqual({ tags: ['Attack'], rest: 'shark' });
    expect(readTags('Def', TAGS)).toEqual({ tags: ['Defense'], rest: '' });
    expect(readTags('left spin stamina type dran', TAGS)).toEqual({ tags: ['Left spin', 'Stamina'], rest: 'dran' });
    expect(readTags('free ball', ['Attack'])).toEqual({ tags: [], rest: 'free ball' });
  });

  it('finds the same parts typed or tapped', () => {
    const typed = find('blade', 'attack');
    expect(typed.length).toBeGreaterThan(10);
    expect(typed.every((p) => p.type === 'Attack')).toBe(true);
    expect(find('blade', '', ['Attack'])).toEqual(typed);
  });

  it('combines types with or, and everything else with and', () => {
    const two = find('blade', 'attack', ['Defense']);
    expect(new Set(two.map((p) => p.type))).toEqual(new Set(['Attack', 'Defense']));
    const left = find('blade', '', ['Attack', 'Left spin']);
    expect(left.length).toBeGreaterThan(0);
    expect(left.every((p) => p.left && p.type === 'Attack')).toBe(true);
    expect(find('blade', 'attack shark').map((p) => p.name)).toContain('Keel Shark');
    expect(find('blade', 'defense keel shark')).toEqual([]);
    expect(find('blade', '', ['Free'], false)).toEqual([]);
  });

  it('never hides a part whose name looks like a tag', () => {
    expect(tagMatches(part('bit-free-ball'), 'free ball', [], TAGS, false)).toBeGreaterThan(0);
    expect(find('bit', 'bal').map((p) => p.name)).toContain('Gear Ball');
    for (const p of PARTS) expect(tagMatches(p, p.name, [], TAGS, false), p.id).toBeGreaterThan(0);
  });

  it('takes a typed tag back out', () => {
    expect(dropTag('attack shark', 'Attack', TAGS)).toBe('shark');
    expect(dropTag('left spin attack', 'Left spin', TAGS)).toBe('Attack');
  });
});
