// Tags to narrow down parts while building a top. They can be tapped, or typed into the search with a name:
// "attack", "defense shark", "stamina free".

import { partMatches } from './catalog';
import type { Part } from './types';

export type Tag = 'Attack' | 'Defense' | 'Stamina' | 'Balance' | 'Left spin' | 'Free';
export const TAGS: Tag[] = ['Attack', 'Defense', 'Stamina', 'Balance', 'Left spin', 'Free'];

/** `free`: a copy isn't in another deck. */
export function hasTag(p: Part, t: Tag, free: boolean): boolean {
  return t === 'Free' ? free : t === 'Left spin' ? !!p.left : p.type === t;
}

function tagOf(word: string, allowed: Tag[]): Tag | undefined {
  const w = word.toLowerCase();
  return allowed.find((t) => (t === 'Free' ? w === 'free' : t === 'Left spin' ? /^left(y|-?spin)?$/.test(w) : w.length > 2 && t.toLowerCase().startsWith(w)));
}

/** Splits a search into the tags in it and whatever is left to match by name. */
export function readTags(q: string, allowed: Tag[]): { tags: Tag[]; rest: string } {
  const tags: Tag[] = [];
  const rest: string[] = [];
  let after = false;
  for (const w of q.split(/[\s,]+/).filter(Boolean)) {
    const t = tagOf(w, allowed);
    if (t) tags.push(t);
    // "left spin", "attack type"
    else if (!(after && /^(spin|types?)$/i.test(w))) rest.push(w);
    after = !!t;
  }
  return { tags: [...new Set(tags)], rest: rest.join(' ') };
}

/** The search with one tag taken out, for tapping off a tag that was typed. */
export function dropTag(q: string, tag: Tag, allowed: Tag[]): string {
  const { tags, rest } = readTags(q, allowed);
  return [...tags.filter((t) => t !== tag), rest].filter(Boolean).join(' ');
}

/** Any of the types, and every other tag. */
function fits(p: Part, tags: Tag[], free: boolean): boolean {
  const types: Tag[] = tags.filter((t) => t !== 'Free' && t !== 'Left spin');
  return (!types.length || types.some((t) => hasTag(p, t, free))) && tags.every((t) => types.includes(t) || hasTag(p, t, free));
}

/** 0: no match, otherwise higher is better. A name always counts too, so "free ball" still finds Free Ball. */
export function tagMatches(p: Part, q: string, tapped: Tag[], allowed: Tag[], free: boolean): number {
  const byName = fits(p, tapped, free) ? partMatches(p, q) : 0;
  const { tags, rest } = readTags(q, allowed);
  // A whole type word means the type, even when a part's other name has it ("Attack Mode").
  const plainly = /^(?:(?:attack|defense|stamina|balance|types?)[\s,]*)+$/i.test(q.trim());
  if (!tags.length || byName === 3 || (byName && !plainly)) return byName;
  return fits(p, [...tapped, ...tags], free) ? partMatches(p, rest) : 0;
}
