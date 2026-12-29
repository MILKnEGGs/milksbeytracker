import { describe, expect, it } from 'vitest';
import { PARTS, TOPS } from './catalog';
import { hear } from './speech';

const say = (text: string) => hear(text).map((h) => (h.problem ? `? ${h.label}` : (h.n > 1 ? h.n + ' × ' : '') + h.label));

describe('quick add', () => {
  it('hears several tops with no punctuation at all', () => {
    expect(say('sword dran 3-60 flat helm knight 3-80 needle arrow wizard 4-80 ball')).toEqual(['Sword Dran 3-60F', 'Helm Knight 3-80N', 'Arrow Wizard 4-80B']);
  });

  it('hears ratchets however the phone writes them', () => {
    for (const r of ['3-60', '360', '3:60', '3 60', 'three sixty', 'three 60', '3.60', '3 dash 60', 'three-sixty'])
      for (const f of ['F', 'flat', 'eff']) expect(say(`Sword Dran ${r} ${f}`), `${r} ${f}`).toEqual(['Sword Dran 3-60F']);
    expect(say('cobalt drake to 60 F')).toEqual(['Cobalt Drake 2-60F']);
    expect(say('four fifty five ratchet and zero seventy and M 85')).toEqual(['4-55 Ratchet', '0-70 Ratchet', 'M-85 Ratchet']);
    expect(say('Sword Dran 3-16 flat')).toEqual(['Sword Dran 3-60F']);
  });

  it('gets past misheard names and flags them', () => {
    expect(say('sword drain 360 F')).toEqual(['Sword Dran 3-60F']);
    expect(hear('sword drain 360 F')[0].guess).toBe(true);
    expect(hear('sword dran 360 F')[0].guess).toBeUndefined();
    expect(say('helm night 380 needle')).toEqual(['Helm Knight 3-80N']);
    expect(say('talon terra 380 ball')).toEqual(['Talon Ptera 3-80B']);
    expect(say('one wizard 570 disc ball')).toEqual(['Wand Wizard 5-70DB']);
    expect(say('scythe in cendio 460 taper')).toEqual(['Scythe Incendio 4-60T']);
    expect(say('courage drain S 660 V')).toEqual(['Courage Dran S 6-60V']);
  });

  it('takes Japanese names and box codes', () => {
    expect(say('wizard rod 960 ball and dran sword 360 flat')).toEqual(['Wand Wizard 9-60B', 'Sword Dran 3-60F']);
    expect(say('one wizard rod')).toEqual(['Wand Wizard Blade']);
    expect(say('BX 01')).toHaveLength(1);
    expect(hear('F9580')[0].parts).toEqual(['blade-sword-dran', 'ratchet-3-60', 'bit-flat']);
  });

  it('counts', () => {
    expect(say('two sword drans')).toEqual(['2 × Sword Dran Blade']);
    expect(say('I have two sword dran 360 flat and 3 4-60s')).toEqual(['2 × Sword Dran 3-60F', '3 × 4-60 Ratchet']);
    expect(say('a couple of 460 ratchets, three low flats')).toEqual(['2 × 4-60 Ratchet', '3 × Low Flat Bit']);
    expect(say('low flat times two')).toEqual(['2 × Low Flat Bit']);
    expect(say('two 260')).toEqual(['2 × 2-60 Ratchet']);
    // The count belongs to what it was said with.
    expect(say('two sword dran, 3-60')).toEqual(['2 × Sword Dran Blade', '3-60 Ratchet']);
  });

  it('hears loose parts and custom line pieces', () => {
    expect(say('low flat, gear ball, 9-60 and LF')).toEqual(['Low Flat Bit', 'Gear Ball Bit', '9-60 Ratchet', 'Low Flat Bit']);
    expect(say('dran lock chip and slash assist blade and flame main blade')).toEqual(['Dran Lock Chip', 'Slash Assist Blade', 'Flame Main Blade']);
    expect(say('blitz bahamut break knuckle 1-50 ignition')).toEqual(['Blitz Bahamut BK 1-50I']);
    expect(say('Rocket Griffon H, Arc Wizard round 4-55 low orb')).toEqual(['Rocket Griffon H', 'Arc Wizard R 4-55LO']);
  });

  it('tells the Spike bit from a plural', () => {
    expect(say('horn rhino 380 S and two 380s')).toEqual(['Horn Rhino 3-80S', '2 × 3-80 Ratchet']);
  });

  it('joins a top the phone put commas in', () => {
    expect(say('Sword Dran, 3-60, flat. Helm Knight, 3-80, needle.')).toEqual(['Sword Dran 3-60F', 'Helm Knight 3-80N']);
  });

  it('shows what it could not place, and ignores chatter', () => {
    expect(say('um so I have the sword dran and a purple bandana')).toEqual(['Sword Dran Blade', '? purple bandana']);
    expect(say('hey we got some more')).toEqual([]);
    expect(say('')).toEqual([]);
    expect(say('BX-14')[0]).toMatch(/^\?/);
  });

  it('hears every US part by name', () => {
    const wrong = PARTS.filter((p) => p.us).filter((p) => {
      const word = { over: ' over blade', assist: ' assist blade', main: ' main blade', metal: ' metal blade', chip: ' lock chip', bit: ' bit', rbit: ' bit', ratchet: '', blade: '', iblade: '' }[p.kind];
      const h = hear(p.name + word);
      return h.length !== 1 || h[0].parts.join() !== p.id;
    });
    expect(wrong.map((p) => p.id)).toEqual([]);
  });

  it('hears every stock top, one after another, with nothing between them', () => {
    const wrong: string[] = [];
    for (let i = 0; i < TOPS.length; i += 5) {
      const five = TOPS.slice(i, i + 5);
      const got = hear(five.map((t) => t.name).join(' ')).flatMap((h) => h.parts);
      if (got.slice().sort().join() !== five.flatMap((t) => t.parts).sort().join()) wrong.push(five.map((t) => t.name).join(' | ') + ' => ' + hear(five.map((t) => t.name).join(' ')).map((h) => h.label + (h.problem ? '?' : '')).join(' | '));
    }
    expect(wrong).toEqual([]);
  });
});
