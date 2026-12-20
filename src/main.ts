import './style.css';
import './app-skin.css';
import { installUiKit } from './pixel/uiKit';
import { installAudioUnlock } from './audio/sound';
import { STARTER_DECKS } from './data/decks';
import { CARDS } from './data/cards';
import { BOSS_TIERS, addPillow, applyMatch, applyReward, botDecks, playerDecks } from './game/economy';
import { loadSave, today, writeSave } from './game/save';
import { grantLevel } from './game/progress';
import { showApp, type AppNav, type Tab } from './ui/app';
import { startBattle } from './ui/battleScreen';
import { showOnboarding } from './ui/onboarding';
import { randomLook } from './pixel/guardian';
import { showSpriteSheet } from './ui/devSprites';

installUiKit();
// app instalável e offline (só na versão publicada)
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
installAudioUnlock();
const root = document.getElementById('app')!;

const nav: AppNav = { play, tutorial, boss };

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
      for (const l of rewards.levels) grantLevel(save, l);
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

/** Chefão: o Rei Pesadelo. Prêmio por faixa de dano, uma vez por dia */
function boss(): void {
  const s = loadSave();
  startBattle(
    root,
    99,
    false,
    { player: playerDecks(s), enemy: STARTER_DECKS },
    (result) => {
      const save = loadSave();
      const dmg = result.bossDamage ?? 0;
      const killed = !!result.bossKilled;
      if (killed) save.bossKills = (save.bossKills ?? 0) + 1;
      const got: string[] = [];
      if (save.boss.date !== today() || !save.boss.claimed) {
        for (const t of BOSS_TIERS) {
          if (!(killed || dmg >= t.dmg)) continue;
          if (t.reward) applyReward(save, t.reward);
          if (t.pillow && !addPillow(save, t.pillow)) save.gems += 10;
          if (t.gems) save.gems += t.gems;
          got.push(t.label);
        }
        save.boss = { date: today(), best: Math.max(dmg, save.boss.date === today() ? save.boss.best : 0), claimed: got.length > 0 };
      }
      writeSave(save);
      showApp(root, nav, 'jogar', undefined, { damage: dmg, killed, rewards: got });
    },
    () => showApp(root, nav, 'jogar'),
    { boss: true },
  );
}

function play(arenaId: number, demo = false): void {
  const s = loadSave();
  startBattle(
    root,
    arenaId,
    demo,
    { player: playerDecks(s), enemy: botDecks(s, STARTER_DECKS, arenaId) },
    (result) => {
      const save = loadSave();
      const rewards = applyMatch(save, {
        arenaId,
        winner: result.winner,
        kos: result.kos,
        lucidPlayed: result.lucidPlayed,
        lampDamage: result.lampDamage,
      });
      for (const l of rewards.levels) grantLevel(save, l);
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
// ?brilhante (teste): todas as cartas Brilhantes; ?voltar (teste): expedições terminam na hora
// ?trofeus=N (teste): define os troféus (libera arenas e cartas novas)
if (params.has('trofeus')) {
  const s = loadSave();
  s.trophies = Math.max(0, Number(params.get('trofeus')) || 0);
  s.bestTrophies = Math.max(s.bestTrophies, s.trophies);
  writeSave(s);
  params.delete('trofeus');
  history.replaceState(null, '', `${location.pathname}${params.toString() ? `?${params}` : ''}`);
}
if (params.has('brilhante') || params.has('voltar')) {
  const s = loadSave();
  if (params.has('brilhante')) for (const id of Object.keys(s.cards)) s.cards[id].shiny = true;
  if (params.has('voltar')) s.expeditions = s.expeditions.map((e) => (e ? { ...e, endsAt: Date.now() - 1 } : e));
  writeSave(s);
  params.delete('brilhante');
  params.delete('voltar');
  history.replaceState(null, '', `${location.pathname}${params.toString() ? `?${params}` : ''}`);
}
const first = loadSave();
if (params.has('sprites')) showSpriteSheet(root);
else if (params.has('tutorial')) tutorial();
else if (params.has('chefao')) boss();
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
    rewards: { trophyDelta: 30, xp: 20, dust: 40, levelUp: true, levels: [Number(params.get('nivel')) || 5], pillow: 'plumas', pillowLost: false },
  });
else if (params.has('arena')) play(Number(params.get('arena')) || 1, params.has('demo'));
else if (!first.profileDone || params.has('novo')) {
  // começo da jornada: título → entrar → criar o Guardião
  if (!first.profileDone) first.look = randomLook();
  showOnboarding(root, first, (name, look, team) => {
    const s = loadSave();
    s.name = name;
    s.look = look;
    s.team = team;
    // o time dá um empurrãozinho: as cartas iniciais do seu lado começam no nível 2
    for (const c of Object.values(CARDS)) if (c.layer === team && !c.unlock && !c.event) s.cards[c.id].level = Math.max(2, s.cards[c.id].level);
    s.profileDone = true;
    writeSave(s);
    tutorial();
  });
} else showApp(root, nav, (params.get('tab') as Tab) ?? (params.has('colecao') ? 'cartas' : 'jogar'));
