import { useEffect, useState } from 'react';
import { Home } from './pages/Home';
import { SeasonPage } from './pages/SeasonPage';
import { DayPage } from './pages/DayPage';
import { GamePage } from './pages/GamePage';
import { AboutPage } from './pages/AboutPage';
import { Rulebook, type RuleTab } from './components/Rulebook';
import { ToastHost } from './components/ui';
import { parseHash, primeGameIntent, type Route } from './lib/nav';
import { clearRoomFromUrl, entryFromUrl } from './lib/util';
import { gameByPlayable } from './catalog';

function initialRoute(): Route {
  const entry = entryFromUrl();
  if (entry?.game) {
    const meta = gameByPlayable(entry.game);
    if (meta) {
      primeGameIntent(meta.id, 'join', entry.code);
      return { name: 'game', season: meta.season, day: meta.day, gameId: meta.id };
    }
  }
  return parseHash(window.location.hash);
}

export function App() {
  const [route, setRoute] = useState<Route>(() => initialRoute());
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleTab, setRuleTab] = useState<RuleTab>('virus');

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (route.name !== 'game') clearRoomFromUrl();
  }, [route.name]);

  const openLegacyRules = (tab: 'virus' | 'puzzle' | 'day1') => {
    setRuleTab(tab);
    setRuleOpen(true);
  };

  return (
    <div className="app">
      {route.name === 'home' && <Home />}
      {route.name === 'about' && <AboutPage />}
      {route.name === 'season' && <SeasonPage key={route.season} season={route.season} />}
      {route.name === 'day' && (
        <DayPage key={`${route.season}-${route.day}`} season={route.season} day={route.day} onOpenFullRules={openLegacyRules} />
      )}
      {route.name === 'game' && (
        <GamePage
          key={`${route.season}-${route.day}-${route.gameId}`}
          season={route.season}
          day={route.day}
          gameId={route.gameId}
          onOpenLegacyRules={openLegacyRules}
        />
      )}
      <Rulebook open={ruleOpen} tab={ruleTab} onTab={setRuleTab} onClose={() => setRuleOpen(false)} />
      <ToastHost />
    </div>
  );
}
