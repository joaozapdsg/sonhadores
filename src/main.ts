import './style.css';
import './app-skin.css';
import { installUiKit } from './pixel/uiKit';
import { installAudioUnlock } from './audio/sound';
import { STARTER_DECKS } from './data/decks';
import { CARDS } from './data/cards';
import { applyMatch, botDecks, playerDecks } from './game/economy';
import { loadSave, writeSave } from './game/save';
import { showApp, type AppNav, type Tab } from './ui/app';
import { startBattle } from './ui/battleScreen';
import { showOnboarding } from './ui/onboarding';
import { randomLook } from './pixel/guardian';
import { showSpriteSheet } from './ui/devSprites';

installUiKit();
installAudioUnlock();
const root = document.getElementById('app')!;

const nav: AppNav = { play, tutorial };

/** primeira batalha guiada (só o Sonho, contra um bot que obedece o roteiro) */
function tutorial(): void {
  const s = loadSave();
  const deck = ['carneirinho', 'cavaleiro', 'fada', 'chuva', 'aviao', 'gato'].map((id) => CARDS[id]);
  startBattle(
    root,
    1,
    false,
    { player: { sonho: deck, pesadelo: STARTER_DECKS.pesadelo }, enemy: STARTER_DECKS },
    (result) => {
      const save = loadSave();
      const rewards = applyMatch(save, { arenaId: 1, winner: result.winner, kos: result.kos, lucidPlayed: result.lucidPlayed, lampDamage: result.lampDamage });
      save.tutorialDone = true;
      writeSave(save);
      showApp(root, nav, 'jogar', { result, rewards });
    },
    () => {
      const save = loadSave();
      save.tutorialDone = true;
      writeSave(save);
      showApp(root, nav, 'jogar');
    },
    { tutorial: { look: s.look } },
  );
}

function play(arenaId: number, demo = false): void {
  const s = loadSave();
  startBattle(
    root,
    arenaId,
    demo,
    { player: playerDecks(s), enemy: botDecks(s, STARTER_DECKS) },
    (result) => {
      const save = loadSave();
      const rewards = applyMatch(save, {
        arenaId,
        winner: result.winner,
        kos: result.kos,
        lucidPlayed: result.lucidPlayed,
        lampDamage: result.lampDamage,
      });
      writeSave(save);
      showApp(root, nav, 'jogar', { result, rewards });
    },
    () => showApp(root, nav, 'jogar'),
  );
}

// Atalhos de desenvolvimento: ?arena=2 abre a partida direto; ?demo põe um bot jogando por você;
// ?tab=loja|cartas|jogar|missoes|perfil abre o menu numa aba; ?novo mostra de novo a criação de perfil.
const params = new URLSearchParams(window.location.search);
// ?rico (versão de teste): +20.000 Poeira, +2.000 Gemas e cópias para upar tudo até o máximo
if (params.has('rico')) {
  const s = loadSave();
  s.dust += 20000;
  s.gems += 2000;
  for (const id of Object.keys(s.cards)) s.cards[id].copies += 100;
  writeSave(s);
  params.delete('rico');
  history.replaceState(null, '', `${location.pathname}${params.toString() ? `?${params}` : ''}`);
}
const first = loadSave();
if (params.has('sprites')) showSpriteSheet(root);
else if (params.has('tutorial')) tutorial();
else if (params.has('resultado'))
  // prévia da tela de vitória (desenvolvimento)
  showApp(root, nav, 'jogar', {
    result: {
      winner: params.get('resultado') === 'derrota' ? 'enemy' : 'player',
      arenaId: 2,
      rounds: [
        { layer: 'sonho', score: { player: 2410, enemy: 1180 }, ko: null },
        { layer: 'pesadelo', score: { player: 3600, enemy: 0 }, ko: 'player' },
      ],
      total: { player: 6010, enemy: 1180 },
      kos: 1,
      lucidPlayed: 1,
      lampDamage: 4800,
    },
    rewards: { trophyDelta: 30, xp: 20, levelUp: true, pillow: 'plumas', pillowLost: false },
  });
else if (params.has('arena')) play(Number(params.get('arena')) || 1, params.has('demo'));
else if (!first.profileDone || params.has('novo')) {
  // começo da jornada: título → entrar → criar o Guardião
  if (!first.profileDone) first.look = randomLook();
  showOnboarding(root, first, (name, look) => {
    const s = loadSave();
    s.name = name;
    s.look = look;
    s.profileDone = true;
    writeSave(s);
    tutorial();
  });
} else showApp(root, nav, (params.get('tab') as Tab) ?? (params.has('colecao') ? 'cartas' : 'jogar'));
