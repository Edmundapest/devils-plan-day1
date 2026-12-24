# The Devil's Plan · The Dealer's Table

Every day of every season of **The Devil's Plan** on its own page: all 58 game entries with plain-English rules
summaries, and **every one of them is playable** on the site.

Live site: **https://edmundapest.github.io/devils-plan-day1/**

## Structure
- **Home** (`#/`) — three seasons, each with seven day rows linking straight to the day pages.
- **Season** (`#/s1`, `#/s2`, `#/s3`) — the season's day tickets.
- **Day** (`#/s1/day3`, `#/s2/day7`, `#/s3/day6` …) — every game of that day (main match, prize/prison match, hidden
  stage, exile match, final, mini-game) with slot stamp, players, tagline, brief, rules bullets and Play buttons.
- **Game** (`#/s1/day3/word-tower` …) — the playable table.
- **About** (`#/about`) — what is playable, how faithful each edition is, and sources.

All 58 entries live in `src/catalog.ts`: Season 1 (15), Season 2 (17), Season 3 (26), across 21 day pages.

## What "playable" means here
- **Online rooms (WebRTC, no accounts)** — The Virus Game, The Cooperative Puzzle, Nine Men's Morris, Wall Go, Wall Go II,
  Bagh Chal. Rooms are host-authoritative with private per-player views; links look like
  `?room=CODE&game=<key>#/sX/dayN/<id>` and survive refresh/reconnect.
- **Hot-seat duels** — Nine Men's Morris, Wall Go, Wall Go II, Bagh Chal also play as "two on one device".
- **One shared phone** — The Virus Game and The Cooperative Puzzle (plus solo Puzzle).
- **Solo / against the house** — every remaining entry. Where the show needed a dealer, a room of rivals or a live
  judge, the game is rebuilt as a single-device edition against simple house players or the clock. Each game's intro
  card and the About page say exactly what changed.

Full list of the single-device editions by season:

| Season | Against the house | Solo puzzle / memory |
| --- | --- | --- |
| S1 | Rules Race, Zoo, Laying Grass, Equation High-Low, 4 Player 3 in a Row | Fragments of Memory, Secret Number (case file), Word Tower, Scale Game, Montage, Blind Gomoku, Hexagon |
| S2 | Crooked Cops (pursuit), Remove One, Unknown, Time Auction, Halloween Monster, Sniper Hold'em, Triple Dice, Balance Mancala, Doubt and Bet, Big Small, Questions and Truth | Knight's Tour, Treasure Island, The Well, Equation Pyramid |
| S3 | Either Or (3 mini-games with stakes), Heavy 13, Russian Roulette, Gem Black Market, Piggy Bank, Auction Bingo, Hidden Word, Hit Stay, Gradation, Point Gomoku, Card Janggi, Equation Traffic Light | Memory Poker, Lay the Grass, Piece Puzzle, Mystery Stock Market, Secret Code, Symmetrical Puzzle, Tower of Equations, Flags Around the World, Count the Cubes, Count the Rectangles, Spot the Difference, Loop Fence Puzzle, Color Link |

## Quality floor
- 86 vitest tests: Virus Game engine, Cooperative Puzzle engine/generator, solo generators (secret-number uniqueness,
  hexagon lines, loop fences, equations, traffic-light formulas, tower-of-equations par, eight-piece packing, gradation
  rules, poker/dice keys), Scale Game, Blind Gomoku house AI, Remove One cancellation, Time Auction ties, and the
  three+ duels with random full-game fuzz loops.
- Playwright checks in `scripts/`: every day page renders, every one of the 58 game pages opens and clicks through on
  mobile without a console error or horizontal overflow, deeper scripted rounds for the party-style games, local and
  online duel tests, and axe accessibility sweeps.
- Mobile-first layout (390×844 and 360×640 checked), visible focus styles, reduced-motion respected.

## Sources
- namu.wiki day pages (the Day 1 page was the starting point), Wikipedia's season-by-season episode summaries (Season 3
  "Dead Again" included, aired November–December 2026), and published rule write-ups (Devil's Table and others) for
  rules cross-checks. Fan-made; not affiliated with Netflix or TEO.

## Stack
Vite + React 18 + TypeScript, hand-written CSS (Fraunces + Karla via @fontsource-variable), `peerjs`, `qrcode`.
```
src/
  catalog.ts        all seasons, days, games and rules summaries
  lib/nav.ts        hash router + game intents
  pages/            Home, SeasonPage, DayPage, GamePage, AboutPage
  solo/             solo challenge kit, 11 core solo games, and solo/more/ (42 further editions)
  duel/             DuelShell, Nine Men's Morris, Wall Go (+ Wall Go II), Bagh Chal
  virus/ puzzle/    the original Day 1 games
  home/TableScene   hero illustration
  styles/           tokens, home, game, virus, puzzle, pages, solo, duel, more
scripts/            Playwright e2e, axe/overflow audits, icons, OG image, patch scripts
```

## Develop & deploy
```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm test          # 86 tests
npm run build     # typecheck + build to dist/
npm run preview   # serve dist/ on :4173
npx gh-pages -d dist -m "deploy"   # publish to gh-pages (Pages already enabled)
```
