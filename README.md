# Milk's Bey Tracker

A Beyblade X collection tracker and deck maker that counts parts, not just tops.

- **Parts**: every Beyblade X part (blades, ratchets, bits, lock chips, main, assist, metal and over blades, and the
  one-piece ratchet parts), with weights and stats. US names first; Japanese names, product codes (`F9580`, `BX-01`) and letter codes
  (`LF`) all work in search. Add a whole top or multi-pack and its parts are counted for you. Each copy can note its maker and color.
- **Decks**: three tops built from parts you own. A copy in a deck is taken, so two 4-60s can be used twice but not three times.
  Tapping a part that's in use moves it. Repeated parts get a note, since official events don't allow them.
- **Stats** for each top: Attack, Defense and Stamina added up, plus the bit's Rush (Dash) and Burst (burst resistance).
- **Sharing a deck**: export one deck, with its description, as a message or a `.txt` file; import it from the Decks screen.
- **Combos**: a random top or deck from your parts, plus saved favorites with notes.
- **Battles**: a scoreboard (spin 1, over 2, burst 2, xtreme 3) that keeps win records for tops, parts and players.
- **Wishlist**: parts you want, which US products have them, and what else in the box is new to you.
- **Completion**: how much of each part type you have, and what's missing.
- **Tag filters** when picking a part: tap or type Attack, Defense, Stamina, Balance, Left spin or Free ("attack shark").
- **Quick add**: dictate or type everything at once ("sword dran 360 flat, two wizard rods"). `src/lib/speech.ts` copes with missing punctuation and misheard names, and shows the list to check before adding.
- **In and out**: `MBT:` share codes for parts, decks, combos and wishlists; pasted plain-text lists; full backup file; CSV.

Everything is stored on the device (IndexedDB). It works offline once opened, and installs to the Home Screen.

## Develop

```
npm.cmd install
npm.cmd run dev      # http://localhost:5173
npm.cmd test
npm.cmd run build    # svelte-check + production build into dist/
```

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`
(one-time setup: repo Settings → Pages → Source: "GitHub Actions").

## New releases

```
npm.cmd run catalog
```

rebuilds `src/data/catalog.json` from the Beyblade Wiki and prints what's new and what's incomplete. Existing part ids are kept, and it
stops rather than drop a part. Name corrections live at the top of `scripts/catalog.mjs`. Run the tests afterwards, then commit the
new file.

Part facts come from the [Beyblade Wiki](https://beyblade.fandom.com) ([CC BY-SA](https://creativecommons.org/licenses/by-sa/3.0/)).
Fan-made; not connected to Hasbro or Takara Tomy.
