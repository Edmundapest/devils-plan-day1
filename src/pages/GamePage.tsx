import { useRef, useState, type ComponentType } from 'react';
import { gameById, type GameDef } from '../catalog';
import { backToDay, takeGameIntent, type NavIntent } from '../lib/nav';
import { clearRoomFromUrl, getSavedName } from '../lib/util';
import { VirusShell } from '../virus/VirusShell';
import { PuzzleShell } from '../puzzle/PuzzleShell';
import { DuelShell } from '../duel/DuelShell';
import { RulesSheet } from '../components/RulesSheet';
import { nmmAdapter } from '../duel/nineMens';
import { wgAdapter } from '../duel/wallGo';
import { bcAdapter } from '../duel/baghChal';
import type { SoloProps } from '../solo/kit';
import { FragmentsGame } from '../solo/Fragments';
import { WordTowerGame } from '../solo/WordTower';
import { ScaleGame } from '../solo/ScaleGame';
import { MontageGame } from '../solo/Montage';
import { BlindGomokuGame } from '../solo/BlindGomoku';
import { KnightsTourGame } from '../solo/KnightsTour';
import { EquationPyramidGame } from '../solo/EquationPyramid';
import { CountCubesGame } from '../solo/CountCubes';
import { CountRectanglesGame } from '../solo/CountRectangles';
import { SpotDifferenceGame } from '../solo/SpotDifference';
import { LoopFenceGame } from '../solo/LoopFence';
import { RulesRaceGame, SecretNumberGame, ZooGame, HexagonGame } from '../solo/more/s1a';
import { LayingGrassGame, EquationHighLowGame, FourThreeGame } from '../solo/more/s1b';
import { CrookedCopsGame, RemoveOneGame, UnknownGame, TimeAuctionGame, TheWellGame } from '../solo/more/s2a';
import { HalloweenMonsterGame, SniperHoldemGame, TreasureIslandGame, TripleDiceGame } from '../solo/more/s2b';
import { BalanceMancalaGame, DoubtBetGame, BigSmallGame, QuestionsTruthGame } from '../solo/more/s2c';
import { EitherOrGame, MemoryPokerGame, LayTheGrassGame, Heavy13Game, PiecePuzzleGame } from '../solo/more/s3a';
import { MysteryStocksGame, RussianRouletteGame, SecretCodeGame, GemBlackMarketGame } from '../solo/more/s3b';
import { PiggyBankGame } from '../solo/more/piggy';
import { AuctionBingoGame, SymmetryPuzzleGame, HiddenWordGame, TowerEquationsGame, FlagsGame } from '../solo/more/s3c';
import { HitStayGame, GradationGame, PointGomokuGame, CardJanggiGame, ColorLinkGame, TrafficLightGame } from '../solo/more/s3d';
import { wg2Adapter } from '../duel/wallGo';

const SOLO: Record<string, ComponentType<SoloProps>> = {
  fragments: FragmentsGame,
  'word-tower': WordTowerGame,
  scale: ScaleGame,
  montage: MontageGame,
  'blind-gomoku': BlindGomokuGame,
  'knights-tour': KnightsTourGame,
  'equation-pyramid': EquationPyramidGame,
  'count-cubes': CountCubesGame,
  'count-rectangles': CountRectanglesGame,
  'spot-difference': SpotDifferenceGame,
  'loop-fence': LoopFenceGame,
  'rules-race': RulesRaceGame,
  'secret-number': SecretNumberGame,
  zoo: ZooGame,
  hexagon: HexagonGame,
  'laying-grass': LayingGrassGame,
  'equation-high-low': EquationHighLowGame,
  'four-three': FourThreeGame,
  'crooked-cops': CrookedCopsGame,
  'remove-one': RemoveOneGame,
  unknown: UnknownGame,
  'time-auction': TimeAuctionGame,
  'the-well': TheWellGame,
  'halloween-monster': HalloweenMonsterGame,
  'sniper-holdem': SniperHoldemGame,
  'treasure-island': TreasureIslandGame,
  'triple-dice': TripleDiceGame,
  'balance-mancala': BalanceMancalaGame,
  'doubt-and-bet': DoubtBetGame,
  'big-small': BigSmallGame,
  'questions-truth': QuestionsTruthGame,
  'either-or': EitherOrGame,
  'memory-poker': MemoryPokerGame,
  'lay-the-grass': LayTheGrassGame,
  'heavy-13': Heavy13Game,
  'piece-puzzle': PiecePuzzleGame,
  'mystery-stock-market': MysteryStocksGame,
  'russian-roulette': RussianRouletteGame,
  'secret-code': SecretCodeGame,
  'gem-black-market': GemBlackMarketGame,
  'piggy-bank': PiggyBankGame,
  'auction-bingo': AuctionBingoGame,
  'symmetrical-puzzle': SymmetryPuzzleGame,
  'hidden-word': HiddenWordGame,
  'tower-of-equations': TowerEquationsGame,
  flags: FlagsGame,
  'hit-stay': HitStayGame,
  gradation: GradationGame,
  'point-gomoku': PointGomokuGame,
  'card-janggi': CardJanggiGame,
  'color-link': ColorLinkGame,
  'equation-traffic-light': TrafficLightGame,
};

export function GamePage({
  season,
  day,
  gameId,
  onOpenLegacyRules,
}: {
  season: number;
  day: number;
  gameId: string;
  onOpenLegacyRules: (tab: 'virus' | 'puzzle' | 'day1') => void;
}) {
  const meta: GameDef | undefined = gameById(gameId);
  const pendingRef = useRef<{ intent: NavIntent; code?: string | null } | null | undefined>(undefined);
  if (pendingRef.current === undefined) pendingRef.current = takeGameIntent(gameId);
  const [rulesOpen, setRulesOpen] = useState(false);

  const back = () => {
    clearRoomFromUrl();
    if (meta) backToDay(meta.season, meta.day);
  };

  if (!meta || !meta.playable) {
    return (
      <div className="screen felt-bg">
        <div className="wrap screen-body">
          <section className="paper setup-slip">
            <span className="stamp stamp-ink">Not found</span>
            <h1 className="display setup-title">That seat is empty.</h1>
            <p className="setup-lede">No game here. Head back to the days list and pick one.</p>
            <button className="btn btn-ink btn-lg btn-block" onClick={back}>
              Back to the day
            </button>
          </section>
        </div>
      </div>
    );
  }

  const pending = pendingRef.current;
  let intent: NavIntent = pending?.intent ?? null;
  const code = pending?.code ?? null;
  if (intent === 'host' && !getSavedName().trim()) intent = null; // let the setup slip ask for a name first
  if (intent === 'device') intent = 'local';

  const key = meta.playable;

  if (key === 'virus') {
    return (
      <VirusShell
        key={meta.id}
        intent={intent === 'host' ? 'host' : intent === 'join' ? 'join' : intent === 'local' ? 'local' : null}
        initialCode={code}
        onHome={back}
        onRulebook={() => onOpenLegacyRules('virus')}
      />
    );
  }

  if (key === 'puzzle') {
    return (
      <PuzzleShell
        key={meta.id}
        intent={intent === 'host' ? 'host' : intent === 'join' ? 'join' : intent === 'local' ? 'local' : intent === 'solo' ? 'solo' : null}
        initialCode={code}
        onHome={back}
        onRulebook={() => onOpenLegacyRules('puzzle')}
      />
    );
  }

  if (key === 'nine-mens' || key === 'wall-go' || key === 'wall-go-2' || key === 'bagh-chal') {
    const dIntent = intent === 'host' || intent === 'join' || intent === 'local' ? intent : null;
    return (
      <>
        {key === 'nine-mens' && (
          <DuelShell adapter={nmmAdapter} meta={meta} intent={dIntent} initialCode={code} onBack={back} onRules={() => setRulesOpen(true)} />
        )}
        {key === 'wall-go' && (
          <DuelShell adapter={wgAdapter} meta={meta} intent={dIntent} initialCode={code} onBack={back} onRules={() => setRulesOpen(true)} />
        )}
        {key === 'wall-go-2' && (
          <DuelShell adapter={wg2Adapter} meta={meta} intent={dIntent} initialCode={code} onBack={back} onRules={() => setRulesOpen(true)} />
        )}
        {key === 'bagh-chal' && (
          <DuelShell adapter={bcAdapter} meta={meta} intent={dIntent} initialCode={code} onBack={back} onRules={() => setRulesOpen(true)} />
        )}
        <RulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} meta={meta} />
      </>
    );
  }

  const Comp = SOLO[key];
  if (!Comp) {
    return (
      <div className="screen felt-bg">
        <div className="wrap screen-body">
          <section className="paper setup-slip">
            <span className="stamp stamp-ink">Not playable yet</span>
            <h1 className="display setup-title">{meta.title}</h1>
            <p className="setup-lede">This one is rules-only for now. Its day page has the full summary.</p>
            <button className="btn btn-ink btn-lg btn-block" onClick={back}>
              Back to the day
            </button>
          </section>
        </div>
      </div>
    );
  }

  return (
    <>
      <Comp meta={meta} onBack={back} onRules={() => setRulesOpen(true)} />
      <RulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} meta={meta} />
    </>
  );
}
