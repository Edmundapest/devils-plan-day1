import { useState } from 'react';
import { Home, type PlayMode } from './home/Home';
import { Rulebook, type RuleTab } from './components/Rulebook';
import { ToastHost } from './components/ui';
import { VirusShell, type VirusIntent } from './virus/VirusShell';
import { PuzzleShell, type PuzzleIntent } from './puzzle/PuzzleShell';
import { clearRoomFromUrl, entryFromUrl } from './lib/util';

type Route = { name: 'home' } | { name: 'virus' } | { name: 'puzzle' };

export function App() {
  const [entry] = useState(() => entryFromUrl());
  const [route, setRoute] = useState<Route>(() => {
    if (entry?.game === 'virus') return { name: 'virus' };
    if (entry?.game === 'puzzle') return { name: 'puzzle' };
    return { name: 'home' };
  });
  const [intent, setIntent] = useState<VirusIntent | PuzzleIntent>(() => (entry?.game ? 'join' : null));
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleTab, setRuleTab] = useState<RuleTab>('virus');
  const [shellKey, setShellKey] = useState(0);

  const openRulebook = (tab?: RuleTab) => {
    setRuleTab(tab || (route.name === 'puzzle' ? 'puzzle' : 'virus'));
    setRuleOpen(true);
  };

  const goHome = () => {
    setRoute({ name: 'home' });
    setIntent(null);
    setShellKey((k) => k + 1);
    clearRoomFromUrl();
    window.scrollTo(0, 0);
  };

  const play = (game: 'virus' | 'puzzle', mode: PlayMode) => {
    // Hosting starts from the game's setup slip so the host can set a name first.
    setIntent(mode === 'host' ? null : (mode as VirusIntent));
    setRoute(game === 'virus' ? { name: 'virus' } : { name: 'puzzle' });
    setShellKey((k) => k + 1);
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      {route.name === 'home' && <Home onPlay={play} onRulebook={openRulebook} />}
      {route.name === 'virus' && (
        <VirusShell
          key={'v' + shellKey}
          intent={intent as VirusIntent}
          initialCode={entry?.game === 'virus' ? entry.code : null}
          onHome={goHome}
          onRulebook={() => openRulebook('virus')}
        />
      )}
      {route.name === 'puzzle' && (
        <PuzzleShell
          key={'p' + shellKey}
          intent={intent as PuzzleIntent}
          initialCode={entry?.game === 'puzzle' ? entry.code : null}
          onHome={goHome}
          onRulebook={() => openRulebook('puzzle')}
        />
      )}
      <Rulebook open={ruleOpen} tab={ruleTab} onTab={setRuleTab} onClose={() => setRuleOpen(false)} />
      <ToastHost />
    </div>
  );
}
