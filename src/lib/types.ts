// Everything the app saves, plus the shape of the built-in catalog.

export type ThemeMode = 'auto' | 'light' | 'dark';
export type BeyType = 'Attack' | 'Defense' | 'Stamina' | 'Balance';

/** Every kind of Beyblade X part. "iblade" has its ratchet built in; "rbit" is a ratchet and bit in one. */
export type Kind = 'blade' | 'iblade' | 'chip' | 'main' | 'metal' | 'over' | 'assist' | 'ratchet' | 'rbit' | 'bit';

export interface Part {
  id: string;
  kind: Kind;
  /** The US name. Parts never sold in the US keep their Japanese name. */
  name: string;
  /** Japanese and other names, for search and pasted lists. */
  aka?: string[];
  /** Short code: LF for Low Flat, S for the Slash assist blade. */
  code?: string;
  type?: BeyType;
  /** Spins left. */
  left?: boolean;
  /** Grams. */
  wt?: number;
  /** Attack, defense, stamina. */
  stats?: number[];
  /** Bits only: how easily it takes off on the rail (the wiki calls it Dash). */
  rush?: number;
  /** Bits only: how well it holds together against a burst finish. */
  burst?: number;
  /** Sold in the US. */
  us?: boolean;
  /** Same mold as this other blade, with a different name and sticker. */
  like?: string;
  /** Added by hand because the catalog doesn't have it yet. */
  custom?: boolean;
}

/** A top as it comes out of the box. */
export interface Top {
  id: string;
  name: string;
  aka: string[];
  parts: string[];
  codes: string[];
  type?: BeyType;
}

export interface Product {
  code: string;
  name: string;
  us?: boolean;
  group?: string;
  /** US dollars at launch. */
  price?: number;
  /** A blind box: you get one of `tops`. */
  random?: boolean;
  tops: string[];
}

export type Maker = '' | 'Hasbro' | 'Takara Tomy';

/** One physical part I own. */
export interface Copy {
  id: string;
  part: string;
  maker: Maker;
  /** Color or anything else worth remembering. */
  note: string;
}

/** std: blade. uxi: blade with the ratchet built in. cx: custom line. cxi: custom line with a split main blade. */
export type Style = 'std' | 'uxi' | 'cx' | 'cxi';

/** A top being built. Empty slots are simply missing from `parts`. */
export interface Bey {
  style: Style;
  /** Uses a one-piece ratchet + bit (Turbo, Operate). */
  solo: boolean;
  parts: Partial<Record<Kind, string>>;
}

export interface Deck {
  id: string;
  name: string;
  note: string;
  beys: Bey[];
  at: number;
}

export interface Combo {
  id: string;
  /** Optional nickname. */
  name: string;
  note: string;
  bey: Bey;
  at: number;
}

export type Finish = 'spin' | 'over' | 'burst' | 'xtreme';

export interface Side {
  who: string;
  bey?: Bey;
}

export interface Battle {
  id: string;
  at: number;
  /** Battles with the same match id count toward one running score. */
  match: string;
  a: Side;
  b: Side;
  win: 'a' | 'b' | 'draw';
  how?: Finish;
}

export interface Wish {
  part: string;
  note: string;
  at: number;
}

export interface Data {
  v: 1;
  copies: Copy[];
  /** Parts typed in by hand. */
  custom: Part[];
  decks: Deck[];
  combos: Combo[];
  battles: Battle[];
  wish: Wish[];
  /** The match on the Battles screen. */
  match: { id: string; a: Side; b: Side };
  settings: {
    theme: ThemeMode;
    /** Count only parts sold in the US toward completion. */
    usOnly: boolean;
    /** Points that win a match. */
    target: number;
  };
}
