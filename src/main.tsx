import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/karla/index.css';
import './styles/tokens.css';
import './styles/home.css';
import './styles/game.css';
import './styles/virus.css';
import './styles/puzzle.css';
import './styles/pages.css';
import './styles/solo.css';
import './styles/duel.css';
import './styles/more.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
