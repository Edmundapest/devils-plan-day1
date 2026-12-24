/* ------------------------------------------------------------------ */
/* The Devil's Plan — every season, every day, every game               */
/* ------------------------------------------------------------------ */

export type Slot = 'Main match' | 'Prize match' | 'Prison match' | 'Hidden stage' | 'Exile match' | 'Final match' | 'Mini-game';

export type PlayableKey = string | 'virus' | 'puzzle';
export type _OldPlayableKey =
  | 'virus'
  | 'puzzle'
  | 'fragments'
  | 'word-tower'
  | 'scale'
  | 'montage'
  | 'nine-mens'
  | 'blind-gomoku'
  | 'knights-tour'
  | 'wall-go'
  | 'equation-pyramid'
  | 'bagh-chal'
  | 'count-cubes'
  | 'count-rectangles'
  | 'spot-difference'
  | 'loop-fence';

export type PlayMode = 'online' | 'device' | 'solo';

export interface GameDef {
  id: string;
  season: number;
  day: number;
  slot: Slot;
  title: string;
  korean?: string;
  players: string;
  meta?: string;
  tagline: string;
  brief: string;
  how: string[];
  playable?: PlayableKey;
  modes?: PlayMode[];
  adapted?: string;
}

export interface DayDef {
  season: number;
  day: number;
  label: string;
  title: string;
  episode?: string;
  blurb: string;
}

export interface SeasonDef {
  number: number;
  name: string;
  year: string;
  tagline: string;
  blurb: string;
  days: DayDef[];
}

export const SEASONS: SeasonDef[] = [
  {
    number: 1,
    name: 'The Devil’s Plan',
    year: '2023',
    tagline: 'The original week',
    blurb:
      'Twelve players, seven days, one piece each to start. Every day a competitive main match, every night a cooperative prize match for the pot. A hidden stage lurks in the prison, and the week ends in a best-of-three final.',
    days: [
      {
        season: 1,
        day: 1,
        label: 'Day 1',
        title: 'The table is set',
        episode: 'Episodes 1–2',
        blurb:
          'Twelve strangers wake up in a house built for games. Nobody is eliminated today: the first main match and the first prize match set the tone for the week.',
      },
      {
        season: 1,
        day: 2,
        label: 'Day 2',
        title: 'Rules of your own',
        episode: 'Episodes 3–4',
        blurb:
          'Everyone writes a private rule and rolls for the finish line. By night, a hospital ward asks to be remembered.',
      },
      {
        season: 1,
        day: 3,
        label: 'Day 3',
        title: 'Numbers you cannot see',
        episode: 'Episodes 5–6',
        blurb:
          'Nobody knows a single number on the table, not even their own. The evening game piles up letter tiles.',
      },
      {
        season: 1,
        day: 4,
        label: 'Day 4',
        title: 'The highest bidder',
        episode: 'Episodes 7–8',
        blurb:
          'Auction chips buy animal tiles for a hidden pattern. Later, five minerals go onto two balance scales.',
      },
      {
        season: 1,
        day: 5,
        label: 'Day 5',
        title: 'Land and likenesses',
        episode: 'Episodes 9–10',
        blurb:
          'Polyomino territories grow across a 30 by 30 board, and by night a stream of faces hides one repeat.',
      },
      {
        season: 1,
        day: 6,
        label: 'Day 6',
        title: 'The final cut',
        episode: 'Episode 11',
        blurb:
          'Four players go home after the last main match. A four-colour three-in-a-row game decides who joins the finalists. The prison’s secret chamber holds one more gamble.',
      },
      {
        season: 1,
        day: 7,
        label: 'Day 7',
        title: 'Two seats left',
        episode: 'Episode 12',
        blurb: 'A best-of-three final. Two games are named; one is never needed.',
      },
    ],
  },
  {
    number: 2,
    name: 'Death Room',
    year: '2025',
    tagline: 'The other half goes to prison',
    blurb:
      'Fourteen players. After every main match the half with fewer pieces sleeps in the prison, where the Death Room hosts a nightly match that sends one player home. Hidden stages sit on both sides of the house.',
    days: [
      {
        season: 2,
        day: 1,
        label: 'Day 1',
        title: 'Thieves and cops',
        episode: 'Episodes 1–2',
        blurb:
          'Two known thieves slip through a subway map while three police teams — two with a traitor in the ranks — hunt them. The first night in prison plays cards.',
      },
      {
        season: 2,
        day: 2,
        label: 'Day 2',
        title: 'Discover the rules',
        episode: 'Episodes 3–5',
        blurb:
          'Nobody is told the rules of the board game; they have to be found by playing. Downstairs, seconds are auctioned. A knight has somewhere to be.',
      },
      {
        season: 2,
        day: 3,
        label: 'Day 3',
        title: 'Monsters and snipers',
        episode: 'Episodes 5–6',
        blurb: 'Alliances of three hunt monsters on a shared field; in prison, poker gets a scope.',
      },
      {
        season: 2,
        day: 4,
        label: 'Day 4',
        title: 'X marks the box',
        episode: 'Episodes 7–8',
        blurb: 'Arrows, clue boxes and a hidden treasure on an 81-square island. Three dice go onto the table in prison.',
      },
      {
        season: 2,
        day: 5,
        label: 'Day 5',
        title: 'Sowing and fencing',
        episode: 'Episodes 9–10',
        blurb: 'Pieces are sown around a ring of coloured plates, keeping three scores level. In prison, walls go up on a Go board.',
      },
      {
        season: 2,
        day: 6,
        label: 'Day 6',
        title: 'Doubt',
        episode: 'Episode 11',
        blurb: 'Five-card hands nobody can see in full; bet on a claim or doubt it. The last prison match is a pyramid of equations.',
      },
      {
        season: 2,
        day: 7,
        label: 'Day 7',
        title: 'Best of three',
        episode: 'Episode 12',
        blurb: 'Big Small, Bagh Chal and Questions and Truth: three 1:1 games, first to two wins.',
      },
    ],
  },
  {
    number: 3,
    name: 'Dead Again',
    year: '2026',
    tagline: 'Sixteen players. An exile zone.',
    blurb:
      'Sixteen returning players. Lose your place and you drop to the Exile zone, where small elimination games decide who stays. Main matches are long and layered; the final is three original games.',
    days: [
      {
        season: 3,
        day: 1,
        label: 'Day 1',
        title: 'Either or',
        episode: 'Episodes 1–2',
        blurb:
          'A main match made of four mini-games, each preceded by a two-way choice. The night’s prison match is played on three scales.',
      },
      {
        season: 3,
        day: 2,
        label: 'Day 2',
        title: 'The market decides',
        episode: 'Episodes 3–5',
        blurb:
          'Ten stocks move by rules nobody was told. Prisoners spend credits on the chambers of a revolver; exiles spot changes and crack codes.',
      },
      {
        season: 3,
        day: 3,
        label: 'Day 3',
        title: 'Black market',
        episode: 'Episodes 6–8',
        blurb:
          'Face-down gems swap around the table while a buyer sets the worth. In prison, coins go into piggy banks; in exile, a fence loop is drawn.',
      },
      {
        season: 3,
        day: 4,
        label: 'Day 4',
        title: 'Going, going, bingo',
        episode: 'Episodes 9–10',
        blurb:
          'Declare a shape, bid for it in secret, and let the bingo card sort itself out. Walls go up again in the prison, with new pieces.',
      },
      {
        season: 3,
        day: 5,
        label: 'Day 5',
        title: 'A word on the tip of the tongue',
        episode: 'Episodes 11–12',
        blurb:
          'Give clues clear enough to score, vague enough to keep people guessing. In prison, equations are stacked on towers.',
      },
      {
        season: 3,
        day: 6,
        label: 'Day 6',
        title: 'Hit, stay',
        episode: 'Episode 13',
        blurb:
          'Cards, a target from the dice and a lot of chips. The last prison match compares seven cups; the exile zone holds one final auction.',
      },
      {
        season: 3,
        day: 7,
        label: 'Day 7',
        title: 'The final table',
        episode: 'Episode 14',
        blurb: 'Three original games: Card Janggi, Color Link and Equation Traffic Light.',
      },
    ],
  },
];

export const GAMES: GameDef[] = [
  /* ------------------------------ Season 1 ------------------------------ */
  {
    id: 'virus',
    season: 1,
    day: 1,
    slot: 'Main match',
    title: 'The Virus Game',
    korean: '바이러스 게임',
    players: '8–12 players',
    meta: 'Rounds of 5–30 minutes',
    tagline: 'Twelve secret roles, a hidden ring of numbers, and an outbreak that spreads both ways.',
    brief:
      'Two terrorists release a virus on the ring of secret numbers. Everyone else has to work out who to trust before the table empties — or finish the cure first.',
    how: [
      'Each player gets a secret role and a secret number from 1 to the table size. Only you know your number.',
      'The terrorists know each other: together they release the virus once, and each carries one bullet and one antidote.',
      'Each round the virus spreads one living seat each way from the last player it reached. Infected at the end of round N means dead as round N+2 begins.',
      'Researchers pair up to test players for antibodies twice; the journalist investigates; the investigator shoots every round; the fanatic wants to die early.',
      'Citizens win when both terrorists are dead or the cure is complete. Terrorists win when only they and the antibody carrier are left.',
    ],
    playable: 'virus',
    modes: ['online', 'device'],
  },
  {
    id: 'puzzle',
    season: 1,
    day: 1,
    slot: 'Prize match',
    title: 'The Cooperative Puzzle',
    korean: '협동 퍼즐',
    players: '1–10 players',
    meta: '10 puzzles · 3:00 each',
    tagline: 'Fill every outline from the tray while the table turns seat to seat.',
    brief:
      'Ten shapes in three minutes each. The right to touch the board passes every few seconds, and one timeout takes the ₩50,000,000 with it.',
    how: [
      'Fill the outlined shape exactly with every piece on the tray. Pieces rotate and flip but never overlap.',
      'Turns pass seat to seat (6 seconds on the show). The last 1.5 seconds of a turn are out of reach.',
      'The puzzle clock stops the instant the shape is filled; time left is banked across the match.',
      'Clear all ten puzzles and ₩50,000,000 goes into the prize pot. Miss one and nothing is added.',
      'The player whose turn it was at the moment of the solve is credited; a second solve earns 1 piece and each later one more.',
    ],
    playable: 'puzzle',
    modes: ['online', 'device', 'solo'],
  },
  {
    id: 'rules-race',
    season: 1,
    day: 2,
    slot: 'Main match',
    title: 'Rules Race',
    korean: '규칙 레이스',
    players: '12 players',
    meta: 'Dice race · personal rules',
    tagline: 'Every player secretly writes a rule that applies only to themselves.',
    brief:
      'A board-game race across a track dotted with four offices. Your own written rule changes how you move; land in an office and you can take an escape card, roll again, or rewrite the rule everybody plays by.',
    how: [
      'Each player writes a personal rule for the race game. Turn order is set by how many characters your rule has.',
      'The die has faces 1, 1, 2, 3, prison and escape prison. A special die (1, 2, 2, 3, 3, 3) is used when a special rule is active.',
      'Four offices sit on the track. Landing on one lets you gain an escape-prison card, roll again, or change the group rule that binds everyone.',
      'The first three across the line gain 3, 2 and 1 pieces; the last three lose 1, 3 and 5.',
      'Personal rules had to be specific, checkable and agreed by the dealers — and the wording of a rule was part of the strategy.',
    ],
    adapted: 'The show depends on a dealer approving free-text rules, so it is described here rather than played.',
  },
  {
    id: 'fragments',
    season: 1,
    day: 2,
    slot: 'Prize match',
    title: 'Fragments of Memory',
    korean: '기억의 조각',
    players: '1–16 players',
    meta: 'Study the ward · 10 questions',
    tagline: 'Memorise a hospital ward, then answer ten questions. One wrong answer ends it.',
    brief:
      'Every patient has a name, a bed number, a gown colour and something in their hands. The wall holds a clock and a notice board. Study it all before it disappears.',
    how: [
      'A ward is shown for up to 20 minutes. Then it is hidden for good.',
      'Ten questions follow, getting harder: single details, who had what, counts, neighbours, chains of two facts, and finally today’s date — which is never written, only worked out from the notice board.',
      'Each question has four answers. One wrong answer ends the round immediately; answering all ten clears the ward.',
      'On the show, players could either answer or pass in the dealer room; a pass sent them out of the match.',
    ],
    playable: 'fragments',
    modes: ['solo'],
    adapted: 'Played here on one screen; the study clock fills when you hide the ward early.',
  },
  {
    id: 'secret-number',
    season: 1,
    day: 3,
    slot: 'Main match',
    title: 'Secret Number',
    korean: '시크릿 넘버',
    players: '11 players',
    meta: 'Contact rooms · betting',
    tagline: 'Nobody knows a single number, not even their own.',
    brief:
      'Everyone is given a different number from 1 to 100 that they never see. Meet in a contact room, hand in matching tickets, and learn something only the two of you know.',
    how: [
      'Every player gets a secret number from 1 to 100. Nobody knows any of them, including their own.',
      'Each player starts with one set of four contact tickets: Plus (the sum), Multiply (last digit of the product), Divide (larger ÷ smaller, rounded down) and Zero (zero digits strictly between the two). A second set costs 1 piece.',
      'Two players enter a free contact room and each hand in the same kind of ticket; only those two learn the result.',
      'After contact time, everyone secretly guesses any numbers they like, their own included. Your own number is worth 5 either way; anyone else’s is worth 1. A perfect sheet adds 5, and you lose 1 for every player who guessed yours.',
      'Scores convert to pieces, the lowest score loses 3 more, and the two players with the fewest pieces go to prison. Before the match everyone also bets on who will be sent to prison.',
    ],
  },
  {
    id: 'word-tower',
    season: 1,
    day: 3,
    slot: 'Prize match',
    title: 'Word Tower',
    korean: '워드 타워',
    players: '1–16 players',
    meta: '3 rounds · 10:00 each',
    tagline: 'Split a pile of letter tiles into seven words on the theme, using every tile.',
    brief:
      'A theme, a heap of letter tiles, and seven towers to build. There is more than one way to split the letters; any seven different words on the theme that use every tile count.',
    how: [
      'A match is three rounds, each with a fresh theme (countries, fruit, animals, vegetables or sports) and a pile of letter tiles.',
      'Build exactly seven words of 3 to 10 letters that fit the theme, using every tile exactly once.',
      'Check as often as you like: a failed check costs nothing.',
      'You have 10 minutes for each round. Your score is the total time used across the three rounds.',
    ],
    playable: 'word-tower',
    modes: ['solo'],
    adapted: 'Played on one screen against the clock, with three curated rounds and a generous word list.',
  },
  {
    id: 'zoo',
    season: 1,
    day: 4,
    slot: 'Main match',
    title: 'Zoo',
    korean: '동물원',
    players: '9 players',
    meta: 'Auction · 5×5 grid',
    tagline: 'Win lots at auction and fill the pen to suit your secret pattern.',
    brief:
      'Each player holds a secret sequence of three animals and a condition card comparing two animals. Two lots of animal tiles are auctioned each round: the less popular lot is used, and the top bidder decides where its tiles go.',
    how: [
      'A shared 5×5 grid is slowly filled with five kinds of animal tiles.',
      'Each player has a secret sequence of three animals and a condition card (for example “more lions than monkeys”).',
      'Every round two lots of animal tiles go under the hammer. Bidders spend a limited set of chips.',
      'The lot with the fewest chips bid on it is the one used; the player who bid the most on it places those tiles anywhere on the grid.',
      'Players are paid according to how well the finished grid matches their own pattern.',
    ],
  },
  {
    id: 'scale',
    season: 1,
    day: 4,
    slot: 'Prize match',
    title: 'Scale Game',
    korean: '양팔 저울',
    players: '1–16 players',
    meta: 'Weigh · deduce · name five weights',
    tagline: 'Weigh five coloured minerals until the main scale levels — then name every weight.',
    brief:
      'Five minerals have different whole-number weights. Seven teams of seats share two scales and two cubes of each mineral per seat. One clue starts you off; every weighing has to count.',
    how: [
      'Five minerals have different hidden whole-number weights; you start with one mineral’s weight and where it ranks.',
      'There are seven seats, each holding two cubes of every mineral. Seats take turns and can only use their own cubes; you play every seat yourself.',
      'On a turn, place at least two cubes on the pans of the main scale and the test scale. Cubes stay once the turn ends, and only then do the scales tip or level.',
      'While the main scale is level and not empty, the current seat may name all five weights instead of placing. A wrong set costs 3.',
      'Your score is the number of cubes placed plus 3 per wrong set of weights; lower is better.',
    ],
    playable: 'scale',
    modes: ['solo'],
    adapted: 'Played solo across all seven seats, as the show’s rooms took turns doing the same job.',
  },
  {
    id: 'laying-grass',
    season: 1,
    day: 5,
    slot: 'Main match',
    title: 'Laying Grass',
    korean: '땅따먹기',
    players: '9 players',
    meta: '30×30 grid · polyominoes',
    tagline: 'Grow one territory with polyominoes and race to enclose the biggest square.',
    brief:
      'Players take turns adding polyomino pieces to a 30 by 30 board. Each new piece must touch your own territory and never another player’s. Your result is the largest complete square you manage to enclose.',
    how: [
      'On your turn choose a polyomino and add it so that it touches your existing territory, without touching anyone else’s.',
      'Key squares on the board grant bonuses when surrounded, such as stealing from or blocking another player.',
      'Pieces are won or lost by the largest complete square inside your territory: 5×5 is par, 6×6 gains 1 piece, 7×7 gains 2, and 4×4 or smaller loses pieces.',
    ],
  },
  {
    id: 'montage',
    season: 1,
    day: 5,
    slot: 'Prize match',
    title: 'Montage',
    korean: '몽타주',
    players: '1–16 players',
    meta: '5 rounds · faces every 3 seconds',
    tagline: 'Watch a stream of faces and buzz the moment one comes round again.',
    brief:
      'A new cartoon face every three seconds. Each round hides exactly one repeat. Buzz while it is on screen to win the round; buzz on a new face and it costs a penalty.',
    how: [
      'A match is five rounds; each round shows a sequence of new faces with exactly one repeat.',
      'Buzz while the face on screen has already been shown this round. Correct: the round is won.',
      'Buzz on a new face: one penalty and the round goes on. At ten penalties the match is lost.',
      'Miss the repeat completely and the match is lost on the spot.',
      'Look-alike faces differ from an earlier face in only one or two features and do not count as the repeat.',
    ],
    playable: 'montage',
    modes: ['solo'],
    adapted: 'One screen, one buzz button (or the space bar). Faces are generated locally.',
  },
  {
    id: 'blind-gomoku',
    season: 1,
    day: 6,
    slot: 'Hidden stage',
    title: 'Blind Gomoku',
    korean: '블라인드 오목',
    players: '1 player vs the house',
    meta: '13×13 · hidden colours',
    tagline: 'Five in a row on a board where nothing shows whose stone is whose.',
    brief:
      'Inside the prison’s secret chamber a safe holds a one-sided Gomoku set. You choose a colour for each stone you place; the bot answers with a stone of that same colour. Nothing on the board says who owns what.',
    how: [
      'You and the bot alternate placing one stone on a 13×13 board; you go first.',
      'Five or more of one side’s stones in an unbroken line wins. Stones do not show their owner: you pick one of seven colours for each stone and the bot answers with the same colour.',
      'Only the newest stone is ringed. Use the colours as your own code and remember what belongs to whom.',
      'The game ends by itself when either side has five in a row. A line you misremember simply does not count.',
      'Score on the show: the number of stones you needed to win, the fewer the better. Losing the chamber cost pieces.',
    ],
    playable: 'blind-gomoku',
    modes: ['solo'],
    adapted: 'Solo against the house bot, with seven colours as your memory code.',
  },
  {
    id: 'equation-high-low',
    season: 1,
    day: 6,
    slot: 'Main match',
    title: 'Equation High-Low',
    korean: '수식 하이로우',
    players: '3–7 players',
    meta: 'Poker-style betting · equations',
    tagline: 'Build an equation from your cards and bet that it lands closest to 20 or to 1.',
    brief:
      'Number cards in four grades and a handful of operators. Bet as in poker, then build: closest equation to 20, closest to 1, or both. Run out of chips and you are out, until three remain.',
    how: [
      'Number cards run 0–9 in four grades (gold, silver, bronze, dirt); operator cards add +, −, ÷, × and √.',
      'Players bet on whether they can form a result closest to 20 or closest to 1. When the betting settles, everyone builds an equation from their cards.',
      'If everyone bets the same target, the single closest equation wins the pot; otherwise the closest to 20 and the closest to 1 split it.',
      'Ties are broken by the highest number card for 20, or lowest for 1; card grade breaks that tie.',
      'All pieces are converted to chips first. Players who reach zero chips are eliminated until three players remain.',
    ],
  },
  {
    id: 'four-three',
    season: 1,
    day: 6,
    slot: 'Prize match',
    title: '4 Player 3 in a Row',
    korean: '4인 3목',
    players: '4 players',
    meta: '4 rounds · hidden colours',
    tagline: 'Four colours, a 4×4 board, stacks three high: get three in a line seen from above.',
    brief:
      'Three finalists share one goal — keep the secret guest from winning a round — but nobody knows who plays which colour. Colours rotate every round, and the guest is revealed only at the end.',
    how: [
      'A 4×4 board and four colours with five stones each. Turns go in colour order: red, yellow, green, blue.',
      'On your turn, either place 1–3 new stones of your colour on one square (stack max three), or move one of your top stones to any of the 8 neighbouring squares.',
      'Only the top stone of each square counts. Three of a colour in a row, column or diagonal wins that colour the round — even jointly.',
      'You know only your own colour, never who plays the others. There are four rounds and everyone plays each colour once.',
      'One of the four is secretly the guest, told only to themselves. The guest wins by winning any round, alone or jointly; the other three win only if the guest never wins.',
    ],
  },
  {
    id: 'nine-mens',
    season: 1,
    day: 7,
    slot: 'Final match',
    title: 'Nine Men’s Morris',
    korean: '나인 멘스 모리스',
    players: '2 players',
    meta: 'Best of three · board game',
    tagline: 'Form mills of three to take your rival’s pieces off the board.',
    brief:
      'The classic mill game: place nine pieces each, then slide along the lines. Every three in a row lets you remove an opposing piece. Leave your rival with two pieces — or no move — and the game is yours.',
    how: [
      'Take turns placing nine pieces each on the 24 points, then slide one piece along a line to the next empty point.',
      'Three of your pieces in a line along a marked line is a mill: remove one opposing piece. A piece inside a mill is safe unless every opposing piece is in a mill.',
      'With only three pieces left, your pieces may jump to any empty point.',
      'You lose with two pieces left or with no legal move. The final was a best of three.',
    ],
    playable: 'nine-mens',
    modes: ['online', 'device'],
    adapted: 'Single games with a rematch button; the online room and two-on-one-phone modes both work.',
  },
  {
    id: 'hexagon',
    season: 1,
    day: 7,
    slot: 'Final match',
    title: 'Hexagon',
    korean: '헥사곤',
    players: '2–16 players',
    meta: 'Memory · lines of three',
    tagline: 'Memorise the numbers, then beat the table to every line of three that hits the target.',
    brief:
      'A 19-cell hexagonal board flashes a number in every cell. The numbers flip to letters, a target number appears, and the first to buzz taps three collinear cells that add up to it.',
    how: [
      'Ten rounds, each with a fresh board of 19 numbered cells. Everyone studies the numbers before they hide behind letters and a target is announced.',
      'An answer is three neighbouring cells in a straight line whose numbers add up to the target.',
      'The first buzz has the floor: tap three cells. Correct and new scores 1; wrong, repeated, or too slow costs 1.',
      'Round by round the highest total wins; a shared first place goes to extra boards. The game was the second game named for the Season 1 final.',
    ],
  },

  /* ------------------------------ Season 2 ------------------------------ */
  {
    id: 'crooked-cops',
    season: 2,
    day: 1,
    slot: 'Main match',
    title: 'Crooked Cops',
    korean: '부정경찰',
    players: '14 players',
    meta: 'Subway board · 15 rounds',
    tagline: 'Two known thieves, three police teams, and two officers secretly on the wrong side.',
    brief:
      'On a board modelled after the Seoul subway, two thieves try to collect twelve hidden pieces and get away. Twelve officers in three teams investigate, arrest — and quietly wonder which two of them are corrupt.',
    how: [
      'Two thieves (known to all) against three teams of four officers. Two officers in different teams are secretly corrupt: they know each other, the thieves know them, and their arrests always fail.',
      'The map has 176 stations with 28 hidden pieces. Only the thieves see where pieces lie. Officers each have two actions per round: step to an adjacent station, then investigate or arrest.',
      'Investigating tells only you whether a thief has ever been at that station; you can share a clue truthfully or lie about it. An arrest is public, succeeds or fails publicly, and catches every thief on that station.',
      'After rounds 5 and 10 the table learns how many pieces the free thieves hold. The game ends when the thieves reach 12 pieces, both are caught, or 15 rounds pass.',
      'At the end each team votes on who is corrupt. Honest officers earn pieces for arrests and for correctly naming a corrupt teammate; free thieves split their pieces with un-accused corrupt officers. Ending by round 10 keeps the full prize.',
    ],
  },
  {
    id: 'remove-one',
    season: 2,
    day: 1,
    slot: 'Prison match',
    title: 'Remove One',
    korean: '리무브 원',
    players: '7 players',
    meta: '18 rounds · cards 1–8',
    tagline: 'Show two cards, secretly keep one: the lowest number nobody else kept wins.',
    brief:
      'The first Death Room match is a duel of nerves with eight cards. Your kept numbers cancel if anyone else keeps the same number, so being predictable is fatal.',
    how: [
      'Every player holds cards 1–8. Each round you secretly place two cards; all pairs are revealed, then you secretly keep one and take the other back.',
      'Numbers kept by more than one player cancel. The lowest remaining number wins the round, scoring its value in points and a victory token.',
      'The kept card is used up; the card you took back sits out the next round. Everybody gets all eight cards back after rounds 6 and 12.',
      'After rounds 3, 6, 9 and 12 each token adds a point, the leader goes safe, and everyone else restarts from zero. The last three play to round 18: the top two are safe, the lowest is eliminated.',
    ],
  },
  {
    id: 'knights-tour',
    season: 2,
    day: 2,
    slot: 'Hidden stage',
    title: 'Knight’s Tour',
    korean: '나이트 투어',
    players: '1 player',
    meta: '6×6 → 7×7 → 8×8 · one clock',
    tagline: 'Land a knight on every square of three boards, once each, before the clock runs out.',
    brief:
      'The living quarters hid a clock with a code wheel, a die reading “Juliet”, and a door that wanted a word. Behind it: a knight, three boards and one running clock.',
    how: [
      'Boards are played in order: 6×6, 7×7, 8×8. Each starts with the knight on a square chosen for you.',
      'A knight jumps two squares in a straight line and one to the side. Tap a square to jump there; no square may be visited twice and no jump can be taken back.',
      'Clear a board by visiting every square once. If the knight is stuck, that board wipes itself and starts again; cleared boards stay cleared.',
      'One clock covers all three boards and keeps running through every wipe. Clearing all three wins; the fastest time is the best score. On the show, failing cost all but one piece — succeeding paid 10.',
    ],
    playable: 'knights-tour',
    modes: ['solo'],
    adapted: 'Solo puzzle against a 10-minute clock, with your best times kept on this device.',
  },
  {
    id: 'unknown',
    season: 2,
    day: 2,
    slot: 'Main match',
    title: 'Unknown',
    korean: '언노운',
    players: '12 players',
    meta: 'Hidden rules · board race',
    tagline: 'A board game whose rules are discovered by playing.',
    brief:
      'Coloured squares, a cube for each player and a centre square to reach. Eight rules govern movement, sabotage and scoring — they are revealed one per round, and only by playing.',
    how: [
      'Each player’s cube has six coloured faces matching the board’s colours. Players choose starting squares; two cubes may never share a square.',
      'A practice game runs first under the same hidden rules. In the real match, one hidden rule is revealed each round in a fixed order.',
      'Rules include special movement conditions and ways to move or sabotage other players’ cubes. Staff would not confirm or deny guesses until a rule was officially revealed.',
      'The first cube to reach the centre gains 3 pieces; the four highest-numbered squares at the end each pay 1. If exactly one player is eliminated, the prize pot gains ₩100,000,000.',
    ],
    adapted: 'Needs a dealer and a rule set revealed over time, so it is described here rather than played.',
  },
  {
    id: 'time-auction',
    season: 2,
    day: 2,
    slot: 'Prison match',
    title: 'Time Auction',
    korean: '타임 옥션',
    players: '3–8 players',
    meta: '19 rounds · 10-minute personal bank',
    tagline: 'Hold your button to bid seconds from a private ten-minute bank.',
    brief:
      'Every player has ten minutes of life to spend across nineteen auctions. Hold to bid, let go to stop. The last finger down wins the token — and every second counts against you.',
    how: [
      'Each player gets 10 minutes of personal time to spend across 19 auctions. Only the running auction clock is public; nobody sees any bank, not even their own.',
      'At the start of an auction everyone may press and hold. A five-second countdown costs nothing: let go now and you sit the round out.',
      'While holding, your own bank drains. Letting go ends your bid for good; the last player holding wins the token and sets the winning time.',
      'If the last two let go on the same tenth of a second the auction is void. A bank that hits zero lets go by itself and can still win.',
      'After 19 rounds: most tokens wins the prize (ties broken by more time left); fewest tokens is eliminated (ties broken by less time left).',
    ],
  },
  {
    id: 'the-well',
    season: 2,
    day: 2,
    slot: 'Hidden stage',
    title: 'The Well',
    korean: '우물',
    players: '1 player',
    meta: 'Prison hidden stage · 10 minutes',
    tagline: 'A safe, a wall of picture bricks and a phrase: FIND THE KEY.',
    brief:
      'The prison floor opened onto a well that slowly filled with water. One player at a time had ten minutes to find a key at the bottom, guided by picture bricks that spelled out a phrase.',
    how: [
      'A manhole lid marked with the character for water hid a chamber with a well that fills over ten minutes and a safe locked with a hidden key.',
      'A wall of bricks showed pictures; pressing the ones whose English names began with the letters of a discovered phrase — FIND THE KEY — opened the way.',
      'Success paid 10 pieces; failure meant elimination. A physical, once-only stage, so it cannot be replayed here.',
    ],
  },
  {
    id: 'halloween-monster',
    season: 2,
    day: 3,
    slot: 'Main match',
    title: 'Halloween Monster',
    korean: '할로윈 몬스터',
    players: '11 players',
    meta: 'Alliances of up to three',
    tagline: 'Form alliances, spend weapons, and land the last hit on monsters.',
    brief:
      'A shared battlefield of monster cards. Everyone starts with a dagger and can lock into an alliance of up to three. Monsters are worth hidden victory points to whoever lands the final blow.',
    how: [
      'Each player starts with a dagger dealing 3 damage and may join one unchangeable alliance of up to three members.',
      'Weapon cards include Poison (−1 victory point per turn), Ice (blocks attacks until your next turn), Dual Swords (2 damage to two monsters or 4 to one), Grenade (6) and Bomb (10, landing on your next turn).',
      'Monsters’ victory points stay hidden; deaths are revealed at the end of each round. The final blow earns the points.',
      'Alliance points are pooled and split evenly; solo players keep their own. The highest scorers share 6 pieces.',
      'The prize mission required a player’s elimination — the season’s hidden rule about vulnerable positions made that possible.',
    ],
  },
  {
    id: 'sniper-holdem',
    season: 2,
    day: 3,
    slot: 'Prison match',
    title: 'Sniper Hold’em',
    korean: '스나이퍼 홀덤',
    players: '2–8 players',
    meta: 'No suits · 60 chips · sniping',
    tagline: 'Poker without suits — then name the hand that would beat you and shoot it down.',
    brief:
      'A 40-card deck of four copies of 1 to 10, two private cards, four shared cards and two betting rounds. After the betting, each surviving player may snipe one exact hand and knock it out of the running.',
    how: [
      'Everyone starts with 60 chips and antes 1 per hand. Two private cards, two shared cards, a betting round; then two more shared cards and another betting round.',
      'Your hand is the best five of your two cards and the four shared cards: four of a kind, full house, straight, triple, two pair, pair, high card.',
      'After betting, each player still in may snipe one exact hand, such as “seven triple”. Any hand matching a snipe drops below every other hand, and the best hand left wins the pot.',
      'Reach 75 chips between hands to escape and be safe. The last player left is eliminated.',
    ],
  },
  {
    id: 'treasure-island',
    season: 2,
    day: 4,
    slot: 'Main match',
    title: 'Treasure Island',
    korean: '보물섬',
    players: '14 players',
    meta: '81 squares · arrows · auctions',
    tagline: 'Unlock clue boxes on an 81-square island and find the hidden treasure.',
    brief:
      'Fences, water and walls break up an 81-square map. Ten clue boxes each give points when unlocked by directional arrows connecting red dots — and the arrows are bought at auction.',
    how: [
      'Players explore an 81-square board with obstacles and ten scattered clue boxes. Unlocking a clue box requires placing directional arrows that connect red dots; arrows are won at auction.',
      'Clue boxes grant points. Ending with 20 points or fewer costs pieces; the player who finds the hidden treasure box wins the right to steal 4 pieces from anyone.',
      'The treasure search and the point race run in parallel, so spending on arrows means betting on both.',
    ],
  },
  {
    id: 'triple-dice',
    season: 2,
    day: 4,
    slot: 'Prison match',
    title: 'Triple Dice',
    korean: '트리플 다이스',
    players: '4 players',
    meta: '4 rounds · 9 open + 2 private dice',
    tagline: 'Predict your haul in secret, then win or dodge three tricks played with dice.',
    brief:
      'Nine white dice are public; a red and a blue die are yours alone. Each round you play three sets of three dice, and before you start you secretly predict how many points you will take.',
    how: [
      'Each round every player rolls nine public white dice plus a private red and blue die. Each player secretly lays one prediction card: exactly 0, under 7, 7–10, or over 10.',
      'The round has three submissions. In each, players take turns committing three of their remaining dice; private dice show only their colour until everyone has committed.',
      'Sets rank triple > straight (three consecutive; 6-1 does not join) > double > single, with higher numbers breaking ties. Best set scores 6, then 3, 1 and 0 (ties split the points).',
      'A correct prediction doubles your trick points for the round; a correct ZERO scores 40 instead. Four rounds, highest total wins.',
    ],
  },
  {
    id: 'balance-mancala',
    season: 2,
    day: 5,
    slot: 'Main match',
    title: 'Balance Mancala',
    korean: '밸런스 만칼라',
    players: '7 players',
    meta: '14-space ring · three colours',
    tagline: 'Sow pieces around a ring of coloured plates and keep red, blue and green level.',
    brief:
      'A Devil space, an Angel space and twelve coloured plates. Only the last piece dropped scores, and your final score is built from your weakest colour — so a pile of one colour is worth nothing.',
    how: [
      'The ring has 14 spaces: the black Devil, the white Angel and plates 01–12 repeating red, blue and green. Each player has 4 pieces and three scores (red, blue, green).',
      'To start, players take turns placing their 4 pieces on any spaces; a space holds at most 2 during setup.',
      'On your turn pick a space holding one of your pieces, lift every piece on it, and sow them clockwise one per space in any order you choose.',
      'Only the owner of the last piece dropped scores points for every piece on that space. A plate scores its own colour; the Angel adds to your lowest colour, the Devil to your highest.',
      'Your final score is twice your lowest colour minus your highest. Under 15 costs half your pieces; the top score then takes 4 pieces from the bottom.',
    ],
  },
  {
    id: 'wall-go',
    season: 2,
    day: 5,
    slot: 'Prison match',
    title: 'Wall Go',
    korean: '벽바둑',
    players: '2 players',
    meta: '7×7 board · walls · territory',
    tagline: 'Move a piece, build a wall, and fence off more squares than your rival.',
    brief:
      'Four pieces each on a 7×7 grid, two of them fixed in place. Each turn you move a piece up to two steps and then build one wall on an open side of the square it stops on. When no region holds both players’ pieces, the land is counted.',
    how: [
      'The board is 7×7 and starts with no walls. Each player has four pieces: two start on fixed squares and two are placed freely in the order first, second, second, first.',
      'On your turn move one piece 0, 1 or 2 steps up, down, left or right (it may turn a corner or stay put, but never pass through a wall or another piece).',
      'Then build one wall on an open side of the square that piece is on. Walls never go on the outer border, and a piece may not stop on a square with no open side.',
      'The game ends as soon as no walled-off region holds pieces of both players. You score every square in the regions your pieces are in; most squares wins, with the larger single region as tie-breaker.',
      'In the show’s prison match a three-player version was also used. A duel with no legal move is passed over.',
    ],
    playable: 'wall-go',
    modes: ['online', 'device'],
    adapted: 'Two-player version with the placement phase included, playable online or on one device.',
  },
  {
    id: 'doubt-and-bet',
    season: 2,
    day: 6,
    slot: 'Main match',
    title: 'Doubt and Bet',
    korean: '다우트 앤 벳',
    players: '5 players',
    meta: 'Slots · chips · claims',
    tagline: 'Bid on cards nobody can see in full, then back your doubt with chips and card slots.',
    brief:
      'Sixty cards, five colours and ten rainbows. Each player holds private cards in slots and bids that the whole table holds at least so many of a colour. The next player accepts the bid and raises it — or doubts.',
    how: [
      'The deck holds ten cards of each of red, yellow, green, blue, purple, plus ten rainbows that count as every colour. Everyone starts with 10 chips, 5 card slots and 4 slot tokens.',
      'Each round every player is dealt one secret card per slot. On your turn bid a colour (not rainbow) and a count, with a stake in chips or slot tokens.',
      'Only the next player answers: accept (forcing a higher bid), or doubt by matching or raising the stake. Bidder and doubter then call, raise or fold like poker until one folds or stakes match.',
      'When the stakes match, every hand is revealed. If the bid is true the bidder wins the doubter’s stake; if not, the doubter takes the bidder’s. A doubtful loss costs a slot along with the stake.',
      'From round 15 everyone pays 1 chip every five rounds. A player with no chips to pay, or with only their last slot left, is out, until three remain.',
    ],
  },
  {
    id: 'equation-pyramid',
    season: 2,
    day: 6,
    slot: 'Prison match',
    title: 'Equation Pyramid',
    korean: '수식 피라미드',
    players: '1–16 players',
    meta: '10 rounds · ten tiles',
    tagline: 'Tap three tiles in order to hit the target before anyone else does.',
    brief:
      'Everyone sees the same ten tiles — each with an operator and a number — and one target. Three tiles in order, first one counting only its number, must land exactly on the target.',
    how: [
      'Ten tiles, each showing an operator and a number, plus one target. An answer is three different tiles in order.',
      'The first tile gives only its number; the second and third give their operator and number. × and ÷ are worked out before + and −; fractions along the way are fine (7 + 9 ÷ 3 = 10).',
      'On the show, the first to buzz had a short window to tap three tiles. A new correct answer scores 1; wrong, repeated or slow costs 1; the same tiles in a new order are a new answer.',
      'Ten rounds, highest total wins. Played here as a solo race against the clock: find every expression that hits the target.',
    ],
    playable: 'equation-pyramid',
    modes: ['solo'],
    adapted: 'Solo practice version: each board has a set number of valid expressions; find them all before the minute is up.',
  },
  {
    id: 'big-small',
    season: 2,
    day: 7,
    slot: 'Final match',
    title: 'Big Small',
    korean: '빅 스몰',
    players: '2 players',
    meta: '18 rounds · cards 0–10',
    tagline: 'Answer the dealer face down, then bet on whether your rival went over or under.',
    brief:
      'The first final game: each player holds 0–10 and their own dealer deck 1–9. One flips a dealer card, the other answers face down — then the two swap roles and the betting begins.',
    how: [
      'Each player has cards 0–10 and 10 chips; the duelist also has a dealer deck 1–9. Roles swap every round across 18 rounds.',
      'The dealer card is turned face up; the duelist answers with one of their remaining cards face down. The bettor must then stake at least 1 chip on BIG (higher), SMALL (lower) — or EQUAL where offered.',
      'Correct bet wins the stake; wrong bet loses it; equal cards return the stake. If the duelist’s card is higher than the dealer card, the duelist also takes the difference from the bank.',
      'Both cards are discarded after every round. A player whose chips reach 0 loses at once; more chips after round 18 wins.',
    ],
  },
  {
    id: 'bagh-chal',
    season: 2,
    day: 7,
    slot: 'Final match',
    title: 'Bagh Chal',
    korean: '바그찰',
    players: '2 players',
    meta: 'Two boards at once · tigers & goats',
    tagline: 'Herd goats on one board and hunt with tigers on the other.',
    brief:
      'Two boards, two roles. You move your tigers on one board, then your goats on the other. Win either board — five goats captured, or tigers with no move — and the game is yours.',
    how: [
      'Each player has one tiger side and one goat side, one on each of two boards. Each board: 4 tigers on the corners, 20 goats waiting to enter.',
      'A goat move places a new goat on an empty point; once all 20 are placed, goats slide one step along a line. A tiger move slides one step, or jumps an adjacent goat to the empty point straight behind it, capturing it.',
      'The first player opens with one goat move. After that every turn is two moves: your tigers on one board, then your goats on the other.',
      'Tigers win their board by capturing 5 goats. Goats win theirs by leaving the tigers with no legal move. The first board won ends the game.',
    ],
    playable: 'bagh-chal',
    modes: ['online', 'device'],
    adapted: 'Both boards on one screen: you always move tigers on the board where you are the tiger.',
  },
  {
    id: 'questions-truth',
    season: 2,
    day: 7,
    slot: 'Final match',
    title: 'Questions and Truth',
    korean: '질문과 진실',
    players: '2 players',
    meta: 'Hidden rows · token bids',
    tagline: 'Bid tokens for the right to question your rival’s hidden row — or declare it.',
    brief:
      'Each player lays eight cards face down in a hidden row, sorted by suit. Bid tokens for the right to ask one true question about it, or declare all eight cards. Spend more than your rival and the action is yours.',
    how: [
      'Each player chooses 8 cards from a full deck and lays them in a hidden row. Cards of the same suit must rise in rank from left to right.',
      'Each round both players secretly bid tokens (0 allowed). The higher bid wins one action; all tokens bid on both sides are spent. From round 2 each player receives 2 tokens before bidding.',
      'The winner may ask one question about the rival’s row — sums, counts, positions — answered truthfully in public, or declare the entire row. A wrong declaration costs only the action.',
      'Token counts stay secret, with public warnings at five tokens or fewer. The first player to declare the rival’s row correctly wins.',
    ],
  },

  /* ------------------------------ Season 3 ------------------------------ */
  {
    id: 'either-or',
    season: 3,
    day: 1,
    slot: 'Main match',
    title: 'Either Or',
    korean: '이더 오어',
    players: '16 players',
    meta: '4 mini-games · 10 choices',
    tagline: 'Ten secret two-way votes and four mini-games that hang on them.',
    brief:
      'Before every mini-game the table splits in two: bonus or insurance, alone or in a team, challenge or safety. Each choice quietly rewrites the scoring for the game that follows.',
    how: [
      'The main match strings together four mini-games: Count the Cubes, Count the Rectangles, Lay the Grass and Memory Poker.',
      'Before each one, players make an either/or choice: bonus vs insurance; play alone vs in a team of three; monopolise vs sacrifice; challenge vs safety; the greater good vs personal gain.',
      'Points from the mini-games add up to the main-match score, with pieces and elimination on the line.',
      'Late on, the table votes on whether to pay 8 pieces to reduce the eliminations from two to one, and finally picks how Memory Poker challenges run.',
    ],
  },
  {
    id: 'count-cubes',
    season: 3,
    day: 1,
    slot: 'Mini-game',
    title: 'Count the Cubes',
    korean: '큐브 세기',
    players: '1–16 players',
    meta: 'Mini-game of Either Or',
    tagline: 'Count every cube in the pile — including the ones you cannot see.',
    brief:
      'The opening mini-game of Dead Again: an isometric pile of cubes with hidden support blocks underneath. Type the total; speed sets the tie-breakers for the rest of the day.',
    how: [
      'A pile of cubes is drawn in 3D; some cubes are hidden behind and beneath others, but every cube is supported.',
      'Count the total number of cubes and enter it. On the show, how quickly you answered decided the tie-break order for the rest of Day 1.',
    ],
    playable: 'count-cubes',
    modes: ['solo'],
    adapted: 'Solo run of six piles; correctness first, time as the tie-breaker.',
  },
  {
    id: 'count-rectangles',
    season: 3,
    day: 1,
    slot: 'Mini-game',
    title: 'Count the Rectangles',
    korean: '사각형 세기',
    players: '1–16 players',
    meta: 'Mini-game of Either Or',
    tagline: 'How many rectangles in the grid add up to the target?',
    brief:
      'A grid of numbered squares and a target number. Every axis-aligned rectangle of squares hides a sum; count the ones that land exactly on the target.',
    how: [
      'A grid of numbered squares is shown with a target number.',
      'A rectangle is any block of one or more squares spanning consecutive rows and columns. Count the rectangles whose numbers sum to the target.',
      'The second mini-game could be played alone (7 points to the winner, 3 to the loser) or in a team of three.',
    ],
    playable: 'count-rectangles',
    modes: ['solo'],
    adapted: 'Tap two opposite corners to find rectangles; clear the grid before the timer runs out.',
  },
  {
    id: 'memory-poker',
    season: 3,
    day: 1,
    slot: 'Mini-game',
    title: 'Memory Poker',
    korean: '메모리 포커',
    players: '1–16 players',
    meta: 'Mini-game of Either Or',
    tagline: 'Memorise sixteen cards, then pick the two that make the best hand.',
    brief:
      'A 4×4 grid of playing cards is shown for twenty seconds, then flipped to letters. Three new cards are dealt, and you each choose two letters to complete the best five-card poker hand.',
    how: [
      'A 4×4 grid of random playing cards is shown for 20 seconds, then the cards flip over and are marked with letters.',
      'Players are shown three random cards and secretly choose two letters from the grid, aiming to build the best five-card poker hand.',
      'On the show it ran as a ladder of 1-on-1 challenges from the bottom of the rankings; two losses at the foot of the ladder meant elimination.',
    ],
  },
  {
    id: 'lay-the-grass',
    season: 3,
    day: 1,
    slot: 'Mini-game',
    title: 'Lay the Grass',
    korean: '잔디 깔기',
    players: '16 players',
    meta: 'Mini-game of Either Or',
    tagline: 'Pick numbered grass tiles and squeeze them into one small park.',
    brief:
      'The third mini-game of Either Or. Players choose polyomino grass tiles and fit them onto a shared grid, with choices made along the way about aggression, containment and trees.',
    how: [
      'Players choose polyomino grass tiles worth points and try to place them on a grid.',
      'Choices before the round change the rules: Aggressive doubles points for placed tiles but loses 4 for a miss; Defensive lets you cut up to two squares off a tile; Win-win pays for contact with a chosen ally; Containment rewards a crowded-out board.',
      'Street tree tokens block placement except through holes in certain tiles; manhole tiles add or subtract points when covered.',
    ],
  },
  {
    id: 'heavy-13',
    season: 3,
    day: 1,
    slot: 'Prison match',
    title: 'Heavy 13',
    korean: '헤비 13',
    players: '7 players',
    meta: '14 rounds · three scales',
    tagline: 'Load weights onto three shared scales, and never tip one past 12.',
    brief:
      'Each player holds cards 0–6 and matching colour tokens. Every turn a card and a token are revealed together: the card’s weight goes on the token’s scale. Tip a scale over 12 and the rocks — and the penalties — are yours.',
    how: [
      'Every player has seven cards (0–6) and seven tokens (two each of red, green and blue, plus one rainbow). Three scales sit on the table.',
      'Each round everyone secretly picks one card and one token. Revealed together, the card’s number goes onto the scale of the token’s colour. Rainbow holders go first and pick their scale.',
      'If your rock pushes a scale’s total over 12, you take 1 penalty point for every other rock on that scale; those rocks are removed, leaving only yours.',
      'A player may pass on placement instead; once everyone else has gone, passers place in order of passing. Cards and tokens are refreshed after round 7; the game ends after round 14.',
      'The two players with the most penalties are eliminated; first place gains 4 pieces (split if tied).',
    ],
  },
  {
    id: 'piece-puzzle',
    season: 3,
    day: 1,
    slot: 'Exile match',
    title: 'Piece Puzzle',
    korean: '조각 퍼즐',
    players: '4 players',
    meta: '1st exile match',
    tagline: 'Eight pieces, one puzzle, and a place in the Exile zone.',
    brief:
      'The first four eliminated players meet in the Exile zone. Each is given eight pieces to assemble into a puzzle. Finish last and you leave Dead Again for good.',
    how: [
      'Four exiled players each receive eight pieces and must assemble them into a puzzle.',
      'The slowest to finish is eliminated completely, freeing a spot in the four-person Exile zone for the next player voted out.',
    ],
  },
  {
    id: 'mystery-stock-market',
    season: 3,
    day: 2,
    slot: 'Main match',
    title: 'Mystery Stock Market',
    korean: '미스터리 주식 시장',
    players: '12 players',
    meta: '20 rounds · ten tickers',
    tagline: 'Ten stocks. Prices that follow rules nobody has been told.',
    brief:
      'Everyone starts with 100,000 won in virtual money and ten fictional tickers. Each company moves by its own hidden rule, and words of each rule are revealed as the rounds go by.',
    how: [
      'Players trade ten fictional stocks over twenty rounds, starting with 100,000 in virtual money. Every stock follows a specific hidden rule that is gradually revealed.',
      'Each player may mark one company as a “Secret” once, hiding its data from others for two rounds.',
      'Pieces can be spent to add 10,000 to your funds or to learn the next piece of a rule early.',
      'Finishing above a threshold gains extra pieces; the top player chooses one loser to bring to the living quarters instead of prison.',
    ],
  },
  {
    id: 'spot-difference',
    season: 3,
    day: 2,
    slot: 'Exile match',
    title: 'Spot the Difference',
    korean: '틀린 그림 찾기',
    players: '3 players',
    meta: '2nd exile match',
    tagline: 'Study a picture, then mark five changes on its twin.',
    brief:
      'The second Exile match is the oldest test in the book: two minutes to study a picture, then a copy with five changes. Mark the changes to stay out of the bottom.',
    how: [
      'Players study a picture for two minutes, then receive the same picture with five changes.',
      'Mark five Xs where you think the changes are. Across three rounds, the lowest score after a tie-breaker leaves the Exile zone.',
      'Played here over three rounds of generated scenes, scored out of fifteen.',
    ],
    playable: 'spot-difference',
    modes: ['solo'],
    adapted: 'Solo version: study the scene, tap the five changed cells on the twin.',
  },
  {
    id: 'russian-roulette',
    season: 3,
    day: 2,
    slot: 'Prison match',
    title: 'Russian Roulette',
    korean: '러시안 룰렛',
    players: '6 players',
    meta: 'Six chambers · 14 credits',
    tagline: 'Two marked chambers, sixteen secret credits, and a wheel nobody can see inside.',
    brief:
      'Six players sit at six lettered chambers; two hold a hidden bullet. Credits buy reveals, rotations and swaps. When three players have run out of credits, the chambers open.',
    how: [
      'Six chambers in a row; two contain hidden bullets. Each player starts with 14 credits and sits at one chamber.',
      'On a turn a player spends credits on one action: publicly reveal two chambers, privately reveal two, rotate the chambers one or two spaces, or swap the contents of two chambers.',
      'Credits are secret. Once three players have run out of credits, the chambers fire and the players facing the bullets are eliminated.',
    ],
  },
  {
    id: 'secret-code',
    season: 3,
    day: 2,
    slot: 'Exile match',
    title: 'Secret Code',
    korean: '비밀 코드',
    players: '4 players',
    meta: '3rd exile match',
    tagline: 'Five rules, one four-card set, and a grid of 26 cards.',
    brief:
      'Twenty-six cards numbered 1–26, lettered A–Z, each with a suit and a colour. Given five or six rules, build a four-card set in ascending order that satisfies them all — and buzz first.',
    how: [
      'An open grid holds 26 cards, numbered 1–26 and lettered A–Z, each with a shape and a colour.',
      'Each round players get five or six rules and must find a four-card set, in ascending number order, that satisfies every rule. The first correct buzz is marked safe.',
      'Three rounds: the last player left is eliminated from the Exile zone.',
    ],
  },
  {
    id: 'gem-black-market',
    season: 3,
    day: 3,
    slot: 'Main match',
    title: 'Gem Black Market',
    korean: '보석 암시장',
    players: '9 players',
    meta: 'Hidden cards · swaps · a buddy',
    tagline: 'Swap face-down cards to hold a gem the buyer wants — and leave the bombs behind.',
    brief:
      'Players draw hidden cards; a Buyer holds three more. In play order you may peek at your card and swap it with any player, with the Buyer, or with the Trash. After two rounds of swapping everything is revealed.',
    how: [
      'Each player gets a hidden card; three Buyer cards and one Trash card sit in the middle. Cards are diamonds, gold, silver, copper (worth points) or bombs (−4 and −6, and bomb holders lose 2 points when they take one from another player).',
      'In play order, each player looks at their card and may swap it with another player, with a Buyer card, or with the Trash. Two rounds of swapping, then all cards are revealed.',
      'A card scores its number multiplied by how many of the Buyer’s cards share its symbol. The −6 bomb holder starts the next round.',
      'Each player also has a random secret buddy whose own multiplier is applied to their score — so every swap affects two people.',
    ],
  },
  {
    id: 'loop-fence',
    season: 3,
    day: 3,
    slot: 'Exile match',
    title: 'Loop Fence Puzzle',
    korean: '루프 펜스 퍼즐',
    players: '3 players',
    meta: '4th exile match',
    tagline: 'One closed fence loop, with every number fenced on exactly that many sides.',
    brief:
      'A grid of dots, a few numbered squares and one rule: draw a single unbroken loop so that each number counts the loop’s lines around it. First to close the fence is safe.',
    how: [
      'A grid of dots has some squares numbered. Draw vertical and horizontal lines through the grid so that the lines form one single closed loop.',
      'Each numbered square must have exactly that many of its four sides drawn; blank squares can have any number.',
      'The first players to finish are marked safe; the last is eliminated from the Exile zone.',
    ],
    playable: 'loop-fence',
    modes: ['solo'],
    adapted: 'Solo run of three loops: tap an edge between two dots to draw or erase it, then check your loop.',
  },
  {
    id: 'piggy-bank',
    season: 3,
    day: 3,
    slot: 'Prison match',
    title: 'Piggy Bank',
    korean: '돼지 저금통',
    players: '4 players',
    meta: 'Coins · statements · suspicion',
    tagline: 'Jars of black and white coins go round the table. Remember what went in — and doubt the count you do not believe.',
    brief:
      'Everyone has a piggy bank with one black and one white coin. A bank travels round the table: add coins, pass it on, state what is inside. Anyone may call suspicion.',
    how: [
      'Each player has a piggy bank with 1 black and 1 white coin; the starting player’s bank travels around the table.',
      'On your turn add any number of black and/or white coins to the bank you hold, pass it on, and the receiver must state how many coins of one colour are in it.',
      'A player who believes a statement is wrong may call suspicion. If right, the caller gains a point and the stater loses one; if wrong, the caller loses a point.',
    ],
  },
  {
    id: 'auction-bingo',
    season: 3,
    day: 4,
    slot: 'Main match',
    title: 'Auction Bingo',
    korean: '경매 빙고',
    players: '8 players',
    meta: '3 shapes · coins 10, 5, 3, 3, 2, 2, 2, 1, 1, 1',
    tagline: 'Name a shape in the open, bid for it in secret, and see what your card got.',
    brief:
      'Each player gets a bingo card of shapes and a fixed set of coins totalling 30 that cannot be broken. Every round you declare which shape you are bidding on, then make a hidden coin bid.',
    how: [
      'A bingo card holds star, circle and triangle spaces. Coins are one 10, one 5, two 3s, three 2s and three 1s — 30 in all, and they cannot be changed.',
      'Each round every player declares in the open which shape they are bidding on (at least 1 coin), then makes a hidden coin bid for it.',
      'The winning bid gains one copy of that shape for every player who bid on it, and the shapes drop onto the bingo card automatically in the best available spots.',
      'Final ranks: bingos made, squares filled, coins left over. The lowest-ranked player is eliminated.',
    ],
  },
  {
    id: 'symmetrical-puzzle',
    season: 3,
    day: 4,
    slot: 'Exile match',
    title: 'Symmetrical Puzzle',
    korean: '대칭 퍼즐',
    players: '3 players',
    meta: '5th exile match',
    tagline: 'Three sets of tangram pieces, three symmetrical shapes.',
    brief:
      'Three players in Exile are given tangram-style piece sets and must combine each set into a shape with a line of symmetry. Finish first to return to the game.',
    how: [
      'Each player is given three sets of tangram-style pieces.',
      'Use each set to build a shape with a line of symmetry. The fastest two stay; the slowest leaves the Exile zone.',
    ],
  },
  {
    id: 'wall-go-2',
    season: 3,
    day: 4,
    slot: 'Prison match',
    title: 'Wall Go II',
    korean: '벽바둑2',
    players: '2–3 players',
    meta: '7×7 board · square & round pieces',
    tagline: 'Wall Go returns with two kinds of pieces that move differently.',
    brief:
      'Each player has two square pieces and two round ones. Square pieces run 1–2 squares straight; round pieces step one square and then one more to the side. You must move every turn, then build a wall.',
    how: [
      'A 7×7 board with no walls. Each player has two round pieces (fixed starts) and two square pieces (placed in the order first, second, second, first).',
      'A square piece moves 1 or 2 squares in a straight line. A round piece moves 1 square, then may move 1 more to its left or right — never straight on. Every turn you must move, then build a wall on an open side of the square you stop on.',
      'Walls never go on the outer border, and nothing may pass through a wall or another piece.',
      'The game ends when no walled area holds pieces of two players; most squares enclosed wins. The 3-player version gives each player one square piece, one round piece and one breakable wall.',
    ],
  },
  {
    id: 'hidden-word',
    season: 3,
    day: 5,
    slot: 'Main match',
    title: 'Hidden Word',
    korean: '숨은 단어',
    players: '16 players',
    meta: 'Clues scored to 95% · guesses',
    tagline: 'Give clues clear enough to score, vague enough to keep them guessing.',
    brief:
      'Each player picks a hidden word from five. On your turn start with a clue: an AI judge scores it, and only a clue at 95% or higher opens the floor to guesses.',
    how: [
      'Each player chooses an envelope with five words and secretly selects one as their word.',
      'On your turn give a clue about your word. The clue must score 95% or higher to count; if it falls short, stage the next clue (up to three stages).',
      'Once a clue counts, the other players guess. If nobody guesses correctly, the clue-giver scores a point; anyone who guesses correctly scores a point and the turn ends.',
      'After everyone has had one turn, everyone gets another word and a second round for double points.',
    ],
  },
  {
    id: 'tower-of-equations',
    season: 3,
    day: 5,
    slot: 'Prison match',
    title: 'Tower of Equations',
    korean: '수식의 탑',
    players: '3 players',
    meta: '6 blocks · 3 towers · exact moves',
    tagline: 'Say how few moves you need, then build the target in exactly that many.',
    brief:
      'Six two-faced blocks, three towers and a target number. Declare the number of moves you need; the other players may undercut you — and whoever claims the fewest must prove it.',
    how: [
      'Six two-faced blocks, three towers and one target number.',
      'Players declare how many moves they need to build the target. Later players may usurp the turn by declaring a smaller number of moves.',
      'Whoever declared the fewest must demonstrate the target in exactly that many moves: fail and lose a point, succeed and gain one.',
      'Reach 7 points to survive; the first two do so, and the last goes to the Exile zone.',
    ],
  },
  {
    id: 'flags',
    season: 3,
    day: 5,
    slot: 'Exile match',
    title: 'Flags Around the World',
    korean: '세계 국기',
    players: '3 players',
    meta: '6th exile match',
    tagline: 'Ten flags, one second each, three showings — find five of them in a crowded grid.',
    brief:
      'A sequence of ten national flags is shown three times, a second per flag. Then a grid of twenty-five flags appears holding five from the sequence. Two minutes to circle them.',
    how: [
      'Players watch a sequence of ten national flags three times, each shown for one second.',
      'A grid of 25 flags follows, containing five of those ten. Circle the five you recognise within two minutes; scoring is by number found.',
      'A tie-breaker round decides who leaves the Exile zone.',
    ],
  },
  {
    id: 'hit-stay',
    season: 3,
    day: 6,
    slot: 'Main match',
    title: 'Hit, Stay',
    korean: '히트, 스테이',
    players: '5 players',
    meta: 'Cards 1–7 & −1 · target 5–12',
    tagline: 'Dealt three cards, one shown. Stay close to the target — or hit and risk going over.',
    brief:
      'The last main match: 30 chips plus one per piece, a deck of 1–7 and −1, and a target set by a die. One card from each hand is shown, bets go down, then everyone chooses to hit or stay.',
    how: [
      'Players begin with 30 chips plus one per piece they still hold. A die with faces 5–12 is rolled to set the round’s target.',
      'Everyone is dealt three cards from a deck of 1–7 plus −1 and simultaneously reveals one. A round of betting follows.',
      'Each player may hit (add a face-up card) or stay. Once everyone has stayed, a second betting round runs, then hands are revealed.',
      'The hand closest to the target without busting wins the pot. The lowest-ranked player is eliminated.',
    ],
  },
  {
    id: 'gradation',
    season: 3,
    day: 6,
    slot: 'Prison match',
    title: 'Gradation',
    korean: '그라데이션',
    players: '3 players',
    meta: '7 cups · numbers 0–9 · sum ≤ 30',
    tagline: 'Seven cups from black to white to black, numbers in order, one reveal at a time.',
    brief:
      'The final prison match. Each player fills seven cups with number cubes so the numbers rise toward the white centre and fall back to black, with a total of at most 30. Then cups are revealed two at a time — higher number takes the point.',
    how: [
      'Each player has seven cups running black → white → black and two of each number cube 0–9.',
      'Place one cube per cup: numbers must be in order from the black end to the white centre and back toward black, and the total may not exceed 30.',
      'Taking turns, the active player reveals one cup and the opponent reveals one. The higher number wins the point and leads the next reveal.',
      'The first to an unbeatable number of points from seven cups wins the match. It ran as a ladder until two wins; the first to two plays the final.',
    ],
  },
  {
    id: 'point-gomoku',
    season: 3,
    day: 6,
    slot: 'Exile match',
    title: 'Point Gomoku',
    korean: '포인트 오목',
    players: '2+ players',
    meta: 'Final exile match',
    tagline: 'Bid points for stones on a line of three — and make exactly five in a row.',
    brief:
      'The last way out of Exile. Each round a selector picks a line of three spots; everyone gets 10 points and bids secretly on each spot. Highest bid places their colour; ties go to the non-selector.',
    how: [
      'Win by making a line of exactly five stones of your colour in a row.',
      'Players take turns as selector, choosing a line of three spots in a row for bidding. Players receive 10 points at the start of each round and bid on each spot.',
      'The highest bid on a spot places that player’s stone; a tie goes to the non-selector. Unspent points carry over at half value into the next round.',
      'The winner returns to the competition; the others leave.',
    ],
  },
  {
    id: 'card-janggi',
    season: 3,
    day: 7,
    slot: 'Final match',
    title: 'Card Janggi',
    korean: '카드 장기',
    players: '2 players',
    meta: 'Best of three',
    tagline: 'A great piece, three small ones and five movement cards.',
    brief:
      'The first game of the Dead Again final. Each player has one great piece, three small pieces and five movement cards; play a card, move a piece. Capture the rival’s great piece or march yours to their starting square.',
    how: [
      'Each player starts with one great piece, three small pieces and five movement cards.',
      'On each turn play a movement card and move one of your pieces accordingly.',
      'Win by landing on the opponent’s great piece, or by moving your own great piece to the square their great piece started on.',
      'Best of three.',
    ],
  },
  {
    id: 'color-link',
    season: 3,
    day: 7,
    slot: 'Final match',
    title: 'Color Link',
    korean: '컬러 링크',
    players: '2 players',
    meta: 'Best of five',
    tagline: 'Pairs of coloured pieces, non-overlapping paths of six or more.',
    brief:
      'Players take turns placing pairs of coloured pieces on a board. Each pair must be linkable by a path of at least six spaces, and no two paths may overlap. Doubt a move and the mover has to prove it.',
    how: [
      'Players place pairs of differently coloured pieces onto the board, alternating turns.',
      'Each pair must be connectable by a path of at least six spaces with no paths overlapping.',
      'A player may claim their opponent’s move is impossible. The opponent must then prove a valid arrangement exists: if they can, they win the round; if not, the claimant does.',
      'Best of five.',
    ],
  },
  {
    id: 'equation-traffic-light',
    season: 3,
    day: 7,
    slot: 'Final match',
    title: 'Equation Traffic Light',
    korean: '수식 신호등',
    players: '2 players',
    meta: 'Best of three · 9 cells',
    tagline: 'A secret nine-cell formula, guessed cell by cell in green, yellow and red.',
    brief:
      'Each player writes a true formula that fills exactly nine cells: digits, operators, one equals sign. Then both guess the rival’s formula at the same time, and every cell lights green, yellow or red.',
    how: [
      'A cell holds a digit 0–9 or a symbol (+, −, ×, ÷, =, ^). Each player secretly writes a true formula filling exactly 9 cells, with one = sign and a digit at each end; no two symbols side by side, no leading zeros.',
      'Powers first, then × and ÷, then + and −. Division may be fractional but not by zero.',
      'Each turn both players submit a guess for the rival’s formula at the same time. Green: right character in the right cell. Yellow: in the formula but in another cell. Red: not in the formula (limited by how many times it actually occurs).',
      'The first player to guess the rival’s formula exactly wins the game. The final was a best of three.',
    ],
  },
];

/* Every catalogued game with no explicit playable key gets its own id as its
   playable key: the remaining entries are single-device editions against the
   house or the clock. */
for (const g of GAMES) {
  if (!g.playable) {
    g.playable = g.id;
    g.modes = ['solo'];
  }
}

/* ------------------------------------------------------------------ */
/* Lookups                                                             */
/* ------------------------------------------------------------------ */

export function seasonByNumber(season: number): SeasonDef | undefined {
  return SEASONS.find((s) => s.number === season);
}

export function gamesOfDay(season: number, day: number): GameDef[] {
  return GAMES.filter((g) => g.season === season && g.day === day);
}

export function gameById(id: string): GameDef | undefined {
  return GAMES.find((g) => g.id === id);
}

export function gameByPlayable(key: string): GameDef | undefined {
  return GAMES.find((g) => g.playable === key);
}

export function dayByNumber(season: number, day: number): DayDef | undefined {
  return seasonByNumber(season)?.days.find((d) => d.day === day);
}

export function gamePath(g: { season: number; day: number; id: string }): string {
  return `/s${g.season}/day${g.day}/${g.id}`;
}

export const SLOT_ORDER: Slot[] = ['Main match', 'Mini-game', 'Prize match', 'Prison match', 'Hidden stage', 'Exile match', 'Final match'];

export const SEASON_TONES: Record<number, string> = { 1: 'vermilion', 2: 'brass', 3: 'cure' };
