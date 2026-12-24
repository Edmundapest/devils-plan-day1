# The Devil's Plan · Day One — The Dealer's Table

Both games from **Day 1 of The Devil's Plan (Season 1)**, rebuilt for phones:

| Game | Role on Day 1 | Players | Modes |
| --- | --- | --- | --- |
| **The Virus Game** | Main match | 8–12 (12 = the show's table) | Online room · one shared phone |
| **The Cooperative Puzzle** | Prize match | 1–10 | Online room · pass one phone · solo |

Live site: **https://edmundapest.github.io/devils-plan-day1/**

Phone-first layout (single column, thumb-sized controls), no accounts, no install. Rooms connect phones directly
(WebRTC via the free PeerJS broker); the host's phone runs the table and every guest gets a private view.

## The games

### The Virus Game (main match)
Roles: 2 terrorists, 5 citizens (one secretly carries antibodies), 2 researchers, 1 journalist, 1 investigator,
1 fanatic at a 12-seat table. Smaller tables trim citizens first (never below two) and an 8-seat table uses one
researcher. Everyone gets a secret number on a ring; the terrorists release the virus on one player together, it
spreads one living seat each way per round, and infected players die two rounds later unless cured.

- One move per round (release virus / shoot / antidote / trial / investigate), chosen privately and resolved
  together when the round ends, plus one private infection test for the whole game.
- Full payout tables for pieces (citizens, researchers, terrorists, investigator, fanatic).
- Online rooms built in: table talk chat, host controls (round length, end round early, deal again), reconnect
  with the same link.
- One-phone mode: hold-to-reveal role cards, a "hand it to…" gate for every private screen, a public table screen
  with the timer and reports in between.

### The Cooperative Puzzle (prize match)
Fill each outlined shape exactly from the tray of polyomino pieces. Pieces rotate and flip; rings mark every legal
anchor spot for the selected piece. Each puzzle gives 3:00.

- **Show match**: 10 puzzles, ₩50,000,000 for clearing all ten. **Quick match**: 5 puzzles, no prize.
- The right to touch the board passes seat to seat (6 s show pace, 9/12/15 s available); the last 1.5 s of a turn is
  "out of reach". Solo has no turns.
- Online turns rotate automatically and skip seats that drop out. Pass-one-phone mode pauses the puzzle clock while
  the phone travels and starts each turn when the next player taps "Start my turn".
- Results show time banked per puzzle and pieces earned (second solve = 1 piece, each later solve one more).

The **Rulebook** (in the app, top right on home and every in-game bar) carries the complete rules, payouts, the
adaptations this table makes, and links the sources.

## Rules sources
- namu.wiki, 데블스 플랜(시즌 1)/1일차 — the Day 1 page this project is based on:
  https://en.namu.wiki/w/%EB%8D%B0%EB%B8%94%EC%8A%A4%20%ED%94%8C%EB%9E%9C(%EC%8B%9C%EC%A6%8C%201)/1%EC%9D%BC%EC%B0%A8
- Cross-checks: Wikipedia's *The Devil's Plan* episode summaries and several published rule write-ups.

Fan-made, not affiliated with Netflix or TEO.

## Stack
- Vite + React 18 + TypeScript, hand-written CSS (no UI framework).
- Fonts bundled via `@fontsource-variable` (Fraunces for display, Karla for text).
- `peerjs` for WebRTC rooms (free cloud broker, STAR topology, host authoritative). `qrcode` for the lobby QR code.
- Pure, unit-tested engines: `src/virus/engine.ts`, `src/puzzle/engine.ts`, `src/puzzle/generator.ts`.

## Develop
```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm test          # 30 engine + generator tests (vitest)
npm run build     # typecheck + production build in dist/
npm run preview   # serve the production build on :4173
```

## Deploy (GitHub Pages)
The build uses relative asset paths, so `dist/` can be served from any sub-path.
```bash
npm run build
npx gh-pages -d dist -m "deploy"
gh api -X POST repos/Edmundapest/devils-plan-day1/pages \
  -f "source[branch]=gh-pages" -f "source[path]=/"
```

## Online play: how it works and what to know
- Opening a room claims a 4-letter code and registers a PeerJS id `dpd1-<game>-<code>`; friends join with the code,
  the link, or the QR. Messages are JSON over reliable WebRTC data channels.
- The host keeps the authoritative game state and sends each connected client a tailored view (its own role,
  number, pending move, notes) — never anyone else's secrets. Hosts broadcast views on every change and a
  heartbeat every second so guest clocks stay aligned.
- Refresh/reconnect on the same tab keeps the same seat (`sessionStorage` client id). Guest seats that drop stay in
  the match as "away" and are skipped by the puzzle rotation.
- The host's tab must stay open; closing it closes the room. Backgrounded phone browsers can throttle timers —
  keep the host tab in front during a match.
- A small number of strict corporate/mobile networks block WebRTC; there is no TURN relay in this free setup.
- `scripts/` holds Playwright end-to-end checks (local virus full match, local puzzle handoff, online rooms with
  8 clients, production smoke test) and the layout/axe audits used while building.

## Project layout
```
src/
  home/            Home page + hero table illustration
  virus/           Virus Game engine, views, screens, local (one phone) shell
  puzzle/          Polyomino definitions, puzzle generator, engine, board UI
  components/      Rulebook, room code/QR, chat sheet, top bar, shared UI
  lib/             RNG, peer room hooks, util
  styles/          tokens.css, home.css, game.css, virus.css, puzzle.css
```
