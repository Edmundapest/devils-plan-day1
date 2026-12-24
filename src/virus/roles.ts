import type { Role } from './engine';

export interface RoleInfo {
  role: Role;
  label: string;
  team: 'Terrorist team' | 'Citizen team' | 'Neutral';
  accent: 'vermilion' | 'cure' | 'brass' | 'bone';
  tagline: string;
  how: string;
  goal: string;
}

export const ROLE_INFO: Record<Role, RoleInfo> = {
  terrorist: {
    role: 'terrorist',
    label: 'Terrorist',
    team: 'Terrorist team',
    accent: 'vermilion',
    tagline: 'You and your partner set the outbreak loose.',
    how: 'You know your partner, and you see what they are planning each round. Once per game the two of you release the virus together on one player. Each of you also carries one bullet and one antidote, each usable once.',
    goal: 'Win when everyone except the antibody carrier is dead and at least one of you is still alive. 4 pieces each.',
  },
  fanatic: {
    role: 'fanatic',
    label: 'Fanatic',
    team: 'Neutral',
    accent: 'bone',
    tagline: 'You have no move to make. You want to die.',
    how: 'You have no ability. Any death counts: a bullet, the virus, the investigator.',
    goal: '3 pieces if you die in round 1, 2 in rounds 2 or 3, 1 in round 4. Nothing from round 5, and nothing if you survive.',
  },
  investigator: {
    role: 'investigator',
    label: 'Investigator',
    team: 'Neutral',
    accent: 'brass',
    tagline: 'One bullet every round. You answer to no one.',
    how: 'Each round you may shoot one living player. Their death is announced when the next round begins.',
    goal: 'You are paid when both terrorists are dead: 4 pieces if it happens by round 2, then 3 in round 3, 2 in round 4, 1 in round 5. Nothing later.',
  },
  journalist: {
    role: 'journalist',
    label: 'Journalist',
    team: 'Citizen team',
    accent: 'cure',
    tagline: 'You find things out. Staying alive is the hard part.',
    how: 'Each round you may investigate one living player and learn their role. The antibody carrier is shown to you as an ordinary citizen.',
    goal: 'Win with the citizens. 1 piece, plus 1 more if you are alive at the end.',
  },
  researcher: {
    role: 'researcher',
    label: 'Researcher',
    team: 'Citizen team',
    accent: 'cure',
    tagline: 'You and your partner are hunting the antibody carrier.',
    how: 'You and the other researcher know each other and see each other’s pick. Each round, both of you name a player (never a researcher). When both of you name the antibody carrier, one trial succeeds. You are not told the result until the next round begins.',
    goal: 'Two successful trials complete the cure and the citizens win. 1 piece, plus 1 if alive at the end, plus 1 if the cure wins it.',
  },
  citizen: {
    role: 'citizen',
    label: 'Citizen',
    team: 'Citizen team',
    accent: 'bone',
    tagline: 'No ability. One of the citizens carries antibodies without knowing it.',
    how: 'You have no move. The antibody carrier can still be infected, but recovers a round later and never dies from the virus.',
    goal: 'Win with the citizens. 1 piece, plus 1 more if you are alive at the end.',
  },
};

export const ROLE_ORDER: Role[] = ['terrorist', 'fanatic', 'investigator', 'journalist', 'researcher', 'citizen'];
