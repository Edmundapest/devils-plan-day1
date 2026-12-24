# The Devil's Plan · The Dealer's Table

Every day of every season of **The Devil's Plan** on its own page: all the games with plain-English rules summaries,
and 16 of them playable on your phone — with friends online or on one shared device.

Live site: **https://edmundapest.github.io/devils-plan-day1/**

## Structure
- **Home** (`#/`) — three seasons, each with seven day rows linking straight to the day pages.
- **Season** (`#/s1`, `#/s2`, `#/s3`) — the season's day tickets.
- **Day** (`#/s1/day3`, `#/s2/day7`, `#/s3/day6` …) — every game of that day (main match, prize/prison match, hidden
  stage, exile match, final) with slot stamp, players, a tagline, a short brief, rules bullets and Play buttons where a
  playable version exists. All 58 entries across S1 (15), S2 (17) and S3 (26) are catalogued in `src/catalog.ts`.
- **Game** (`#/s1/day3/word-tower` …) — the playable table for that game.
- **About** (`#/about`) — what is playable, what is adapted, what is rules-only for now, and sources.

## Playable (16)

| Game | Season · Day | Slot | Modes |
| --- | --- | --- | --- |
| The Virus Game | S1 D1 | Main match | online · one device |
| The Cooperative Puzzle | S1 D1 | Prize match | online · one device · solo |
| Fragments of Memory | S1 D2 | Prize match | solo |
| Word Tower | S1 D3 | Prize match | solo |
| Scale Game | S1 D4 | Prize match | solo |
| Montage | S1 D5 | Prize match | solo |
| Blind Gomoku | S1 D6 | Hidden stage | solo (vs the house) |
| Nine Men's Morris | S1 D7 | Final match | online · two on one device |
| Knight's Tour | S2 D2 | Hidden stage | solo |
| Wall Go | S2 D5 | Prison match | online · two on one device |
| Equation Pyramid | S2 D6 | Prison match | solo (race version) |
| Bagh Chal | S2 D7 | Final match | online · two on one device |
| Count the Cubes | S3 D1 | Mini-game of Either Or | solo |
| Count the Rectangles | S3 D1 | Mini-game of Either Or | solo |
| Spot the Difference | S3 D2 | Exile match | solo |
| Loop Fence Puzzle | S3 D3 | Exile match | solo |

Everything else (42 entries) has rules on its day page and is marked "rules only for now": several need a live dealer or
free-text judging (Rules Race, Unknown, Hidden Word), a physical set (The Well), or are multi-table formats still to be
built (Crooked Cops, Halloween Monster, Treasure Island, Auction Bingo, Balance Mancala, Doubt and Bet, Hit Stay …).

## How the playables work
- **Online rooms** use WebRTC via the free PeerJS broker (host-authoritative star topology; each guest receives a
  private view with only their own secrets). Room links look like
  `?room=CODE&game=<playable-key>#/sX/dayN/<game-id>` and work for refresh/reconnect. The host's tab must stay open.
- **Two-player duels** (Nine Men's Morris, Wall Go, Bagh Chal) also run hot-seat on one device. Rematches alternate who
  starts; online rematch is host-only.
- **Solo challenges** run entirely on the device, keep best scores in localStorage, and show the full rules and an intro
  card before starting.
- Game engines and generators are pure TypeScript with 62 vitest tests (`npm test`): Virus Game, Cooperative Puzzle,
  all solo generators (puzzle solvability, MCQ validity, equations, loops), Scale Game, Blind Gomoku house AI, and the
  three duels (including random full-game fuzz loops).

## Adaptations (also listed on each day page and in the About page)
- **Fragments of Memory / Spot the Difference** — generated wards and scenes; same question structure and five-change
  hunt, solo against the clock.
- **Word Tower** — curated theme word lists; any seven theme words using every tile count; three rounds × 10:00.
- **Scale Game** — the show's seven-seat cooperative weighing played on one screen.
- **Montage** — generated faces every 3 s, one repeat per round, 10 penalties or a missed repeat ends the match.
- **Equation Pyramid** — solo race: find every three-tile expression that hits the target before the minute is up.
- **Blind Gomoku** — solo against a house bot; seven colours are your memory code.
- **Count the Cubes / Count the Rectangles / Loop Fence Puzzle** — solo builds of the show's mini/exile puzzles.
- **Knight's Tour** — 6×6 → 7×7 → 8×8 on one 10-minute clock, start squares certified solvable.
- **Duels** — single games with rematches (the show's finals were best-of-three across different games).

## Sources
- namu.wiki day pages (the original Day 1 page was the starting point), Wikipedia's season-by-season episode summaries
  (Season 3 "Dead Again" included, as aired November–December 2026), and published rule write-ups (Devil's Table) for
  rules cross-checks. Fan-made; not affiliated with Netflix or TEO.

## Stack
Vite + React 18 + TypeScript, hand-written CSS (Fraunces + Karla via @fontsource-variable), `peerjs`, `qrcode`.
```
src/
  catalog.ts        all seasons, days, games and rules summaries
  lib/nav.ts        hash router + game intents
  pages/            Home, SeasonPage, DayPage, GamePage, AboutPage
  solo/             solo challenge kit and 11 solo games (+ generators)
  duel/             DuelShell, Nine Men's Morris, Wall Go, Bagh Chal
  virus/ puzzle/    the original Day 1 games
  home/TableScene   hero illustration
  styles/           tokens, home, game, virus, puzzle, pages, solo, duel
scripts/            Playwright e2e (pages, solo games, duels, online rooms), axe/overflow audits, icons, OG image
```

## Develop & deploy
```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm test          # 62 tests
npm run build     # typecheck + build to dist/
npm run preview   # serve dist/ on :4173
npx gh-pages -d dist -m "deploy"   # publish to gh-pages (Pages already enabled)
```
