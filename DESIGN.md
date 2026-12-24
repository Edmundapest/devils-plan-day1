# The Dealer's Table — design notes

Site: both games from Day 1 of *The Devil's Plan* (S1): the **Virus Game** (main match) and the
**Cooperative Puzzle** (prize match). Phone first. Play online with a room code (P2P, host is
authority) or on one shared phone.

## Concept
The site is the dealer's table in the show: bottle-green baize, bone-paper playbills, brass pieces,
vermilion infection. Screens behave like objects on that table (paper slips, tokens, stamps, tear-off
privacy screens) instead of floating cards. Numbers and rings tell the story: the 12-number ring in
the hero and in the Virus Game, the roundabout turn rim in the Puzzle.

## Tokens
- felt `#0E2A23`, felt-deep `#071A16`, felt-line `#1C4438`
- bone `#F3E7CE`, ink `#15201B`, ink-soft `#4A5A50`
- vermilion `#EA5A36` (infection, virus game), vermilion-deep `#B73C1E`
- brass `#E2B04A`, brass-deep `#9A7424`
- cure `#2E8C7F`
- Puzzle pieces: mustard `#E2B04A`, coral `#EA5A36`, sea `#3F9488`, sky `#7FA8D9`, lilac `#B58BC9`, leaf `#8BAA4A`

## Type
- Display: **Fraunces Variable** (opsz, SOFT 40, WONK 1) — headlines, room code, big numerals, verdicts.
- Text / UI: **Karla Variable** — everything read at speed. Sentence case. No tracked caps eyebrows.

## Layout
- Mobile single column (max 480 content), desktop 2-up plaques. Left aligned everywhere.
- Home: header seal → hero table illustration (ring of 12 numbered tokens + polyomino tiles) → two
  paper invitations (Main match / Prize match) → one-line "how Day 1 works" → footer.
- Rulebook = a bone-paper full-screen sheet reachable from home and every in-game top bar.
- In game: top bar (room/round + timer + rulebook), playfield, bottom-anchored primary actions.

## Principles
1. Paper on felt: surfaces are slips, stamps, tickets, never rounded SaaS cards or gradient washes.
2. Motion: one load moment (the infection thread creeps one seat) + live turn/active states only.
3. Thumb-first: 48px+ targets, primary actions at the bottom, sheets for pickers.
4. Legibility in a dim room: high contrast, timers in tabular figures, state never by colour alone.
5. The show's language, not generic game copy: "main match", "prize match", "pieces", "antibody carrier".
