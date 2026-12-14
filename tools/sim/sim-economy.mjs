// sim-economy.mjs — Simula 30 días de Fichas Parley para tres jugadores tipo.
// Cada ronda se juega DE VERDAD con las reglas de producción (tableros, torres y lanzamientos con
// semilla), se cobran entradas y premios con economy.js (pagos truncados) y se aplican el tutorial
// gratis del N1, racha, misiones, estrellas, XP, sobres del Derby, ranking semanal contra los rivales
// simulados y recarga gratuita. Objetivo: que nadie quede bloqueado y que el saldo no se infle sin
// control. Conservador: los jugadores simulados NO compran cosméticos ni canjean PREMIOS DEMO.
// v1.2: Zona de Strike con estrellas por alcance (D-24, D-26: minesRoundResult; la recompensa de
// estrellas nuevas también se paga con ponche), su N1 sin intento gratis (lo sustituye la práctica
// guiada, D-22, que no da fichas, XP ni puntos y por eso no se simula) y desbloqueo progresivo
// (D-25, unlockedFeatures): antes de desbloquearse, la racha no se cobra, las misiones no cuentan y
// el ranking no suma puntos. La XP corre desde el inicio.
// v1.3: Subida al Palco con meta asegurada y estrellas por alcance (D-31, D-32: towersRoundResult; la
// recompensa de estrellas nuevas también se paga con ujier) y su N1 sin intento gratis (lo sustituye
// la práctica guiada, que no da fichas, XP ni puntos y por eso no se simula).

import { createChildRng } from '../../src/rules/rng.js';
import { generateBoard, startRound, revealCell, cashOut as minesCashOut } from '../../src/rules/mines.js';
import { minesRoundResult } from '../../src/rules/mines-result.js';
import { generateTower, startClimb, pickCell, cashOut as towersCashOut } from '../../src/rules/towers.js';
import { towersRoundResult } from '../../src/rules/towers-result.js';
import { pickPitch, swingOutcome, createDerbyRound, applySwing } from '../../src/rules/derby.js';
import { LEVELS } from '../../src/rules/levels.js';
import {
  ECONOMY, entryCost, attemptCharge, towersPayout, derbyPayout, newStarRewards, canRecharge, applyRecharge,
  claimDaily, dailyRewardTotals, initialStreak, dayIndex, dailyMissions, levelFromXp, levelUpReward, rankFor,
  envelopeEarned, openEnvelope, envelopeFichas, ENVELOPE_DUPLICATE_XP, isoWeek, weeklyRivals, rankingPosition,
  rankingReward, rankingPointsForRound, unlockedFeatures, FEATURE_IDS,
} from '../../src/rules/economy.js';
import { PROFILES, sampleTimingError } from '../../src/rules/derby-players.js';
import { MASTER_SEED, percentile } from './lib.mjs';

export const START_DATE = '2026-11-30'; // lunes: los días 1–28 son 4 semanas ISO completas

/**
 * Jugadores tipo. La habilidad en el Derby se asocia al compromiso (quien juega mucho, juega mejor).
 * aim = estrellas que busca en un nivel nuevo (frontier) y al repetir uno ya superado (replay).
 */
export const PLAYERS = Object.freeze({
  casual: Object.freeze({ id: 'casual', name: 'Casual', skill: 'novato', playProbability: 0.55, sessions: 1, roundsPerSession: 8, aim: { frontier: 1, replay: 2 } }),
  tipico: Object.freeze({ id: 'tipico', name: 'Típico', skill: 'promedio', playProbability: 0.85, sessions: 2, roundsPerSession: 10, aim: { frontier: 1, replay: 2 } }),
  intenso: Object.freeze({ id: 'intenso', name: 'Intenso', skill: 'experto', playProbability: 1, sessions: 4, roundsPerSession: 15, aim: { frontier: 2, replay: 3 } }),
});
export const PLAYER_ORDER = Object.freeze(['casual', 'tipico', 'intenso']);

const GAMES = ['mines', 'towers', 'derby'];
const GAME_TABLE = GAMES.map((g) => ({ value: g, weight: 1 }));

function isoDay(offset) {
  return new Date(Date.parse(`${START_DATE}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
}

/** Elige el nivel: el primero sin superar; si están todos, el primero sin 3★; si no, el último. */
function chooseLevel(stars) {
  const frontier = stars.indexOf(0);
  if (frontier >= 0) return { index: frontier, isReplay: false };
  const missing = stars.findIndex((s) => s < 3);
  return { index: missing >= 0 ? missing : stars.length - 1, isReplay: true };
}

function playMines(rng, level, targetStars) {
  const target = [level.goalPicks, level.star2Picks, level.star3Picks][targetStars - 1];
  const board = generateBoard(rng, level.strikes);
  let round = startRound(board);
  for (const cell of rng.sampleIndices(board.size, target)) {
    round = revealCell(round, cell);
    if (round.status !== 'playing') break;
  }
  const busted = round.status === 'busted';
  if (!busted) round = minesCashOut(round);
  // D-24/D-26: las estrellas alcanzadas se quedan aunque salga ponche; las fichas, solo cobrando.
  return {
    busted,
    stars: minesRoundResult(level, round, 0).stars,
    payout: (entry) => minesRoundResult(level, round, entry).payout,
    events: busted ? {} : { minesCashouts: 1 },
  };
}

function playTowers(rng, level, targetStars) {
  const target = [level.goalFloor, level.star2Floor, level.star3Floor][targetStars - 1];
  const tower = generateTower(rng, { floors: level.floors, width: level.width, traps: level.traps });
  let climb = startClimb(tower);
  while (climb.status === 'playing' && climb.floor < target) climb = pickCell(climb, rng.below(level.width));
  const fell = climb.status === 'fallen';
  if (climb.status === 'playing') climb = towersCashOut(climb);
  // D-31/D-32: las estrellas alcanzadas se quedan aunque salga el ujier; las fichas, solo cobrando.
  return {
    busted: fell,
    stars: towersRoundResult(level, climb, 0).stars,
    payout: (entry) => towersRoundResult(level, climb, entry).payout,
    events: { towersFloors: climb.floor },
  };
}

function playDerby(rng, level, profile) {
  let s = createDerbyRound(level);
  while (!s.finished) {
    const pitch = pickPitch(rng, level);
    s = applySwing(s, swingOutcome(sampleTimingError(rng, profile, pitch), pitch, level));
  }
  return { stars: s.stars, homeRuns: s.homeRuns, score: s.score, payout: (entry) => derbyPayout(entry, s.homeRuns, level), events: { homeRuns: s.homeRuns } };
}

export function simulatePlayer(player, days = 30, seed = MASTER_SEED, index = 0) {
  const rng = createChildRng(seed, `economy:${player.id}:${index}`);
  const profile = PROFILES[player.skill];
  const stars = Object.fromEntries(GAMES.map((g) => [g, new Array(LEVELS[g].length).fill(0)]));
  let balance = ECONOMY.startingBalance;
  let xp = 0;
  let level = 1;
  let streak = initialStreak();
  let weeklyCount = 0;
  let weeklyDone = false;
  let weekKey = null;
  let weekPoints = 0;
  let weekRounds = 0;
  const weeklyPositions = [];
  const tutorialDone = { mines: false, towers: false, derby: false };
  // Desbloqueo progresivo (D-25): mismo cálculo que la plataforma (unlockedFeatures de las reglas).
  let firstDay = null;
  let realRounds = 0;
  let features = unlockedFeatures({});
  const unlockAt = {}; // id → { day, round } en que se desbloqueó
  const refreshFeatures = (dayIdx, dayNumber) => {
    if (FEATURE_IDS.every((id) => features[id])) return;
    const games = Object.fromEntries(GAMES.map((g) => [g, { stars: Object.fromEntries(stars[g].map((x, i) => [i + 1, x]).filter(([, x]) => x > 0)) }]));
    const next = unlockedFeatures({ games, rounds: realRounds, firstDay, lastDay: dayIdx, unlocked: FEATURE_IDS.filter((id) => features[id]) });
    for (const id of FEATURE_IDS) if (next[id] && !features[id]) unlockAt[id] = { day: dayNumber, round: realRounds };
    features = next;
  };
  const ownedCosmetics = new Set();
  const totals = { entries: 0, payouts: 0, envelopeFichas: 0, envelopes: 0, daily: 0, missions: 0, weekly: 0, starRewards: 0, levelUps: 0,
    ranking: 0, recharges: 0, rechargeCount: 0, blocked: 0, rounds: 0, passes: 0, tutorialSaved: 0, cosmeticsWon: 0,
    minesPassesBusted: 0, minesStarRewardsBusted: 0 };
  const closeWeek = () => {
    if (weekKey === null || weekRounds === 0) return;
    const position = rankingPosition(weekPoints, weeklyRivals(weekKey));
    const reward = rankingReward(position);
    balance += reward.fichas;
    totals.ranking += reward.fichas;
    weeklyPositions.push({ week: weekKey, points: weekPoints, position });
  };
  const daysLog = [];
  const gainXp = (amount) => {
    xp += amount;
    const now = levelFromXp(xp).level;
    while (level < now) {
      level++;
      const r = levelUpReward(level);
      balance += r;
      totals.levelUps += r;
    }
  };

  for (let d = 0; d < days; d++) {
    const date = isoDay(d);
    const wk = isoWeek(date);
    if (wk !== weekKey) {
      closeWeek(); // cierre del ranking de la semana anterior (puesto final y recompensa)
      weekKey = wk;
      weekPoints = 0;
      weekRounds = 0;
      weeklyCount = 0;
      weeklyDone = false;
    }
    const plays = rng.nextFloat() < player.playProbability;
    let minBalance = balance;
    let spentToday = 0;
    let roundsToday = 0;
    let dayRecharges = 0;
    if (plays) {
      const today = dayIndex(date);
      if (firstDay === null) firstDay = today;
      refreshFeatures(today, d + 1);
      if (features.streak) { // la racha no corre hasta volver otro día (D-25)
        const claim = claimDaily(streak, today);
        streak = claim.state;
        const dr = dailyRewardTotals(claim.reward);
        balance += dr.fichas;
        totals.daily += dr.fichas;
        gainXp(dr.xp);
      }
      const missions = dailyMissions(date).map((m) => ({ ...m, progress: 0, done: false }));
      const counters = { rounds: 0, passes: 0, newStars: 0, homeRuns: 0, minesCashouts: 0, towersFloors: 0, distinctGames: 0 };
      const gamesToday = new Set();
      let missionsOn = false; // las misiones no cuentan hasta desbloquearse (D-25)
      const bump = (event, amount) => {
        if (!missionsOn) return;
        counters[event] += amount;
        for (const m of missions) {
          if (!m.done && m.event === event && counters[event] >= m.target) {
            m.done = true;
            balance += m.fichas;
            totals.missions += m.fichas;
            gainXp(m.xp);
            weeklyCount++;
            if (!weeklyDone && weeklyCount >= ECONOMY.weeklyMission.target) {
              weeklyDone = true;
              balance += ECONOMY.weeklyMission.fichas;
              totals.weekly += ECONOMY.weeklyMission.fichas;
              gainXp(ECONOMY.weeklyMission.xp);
            }
          }
        }
      };

      for (let r = 0; r < player.sessions * player.roundsPerSession; r++) {
        const game = rng.weightedPick(GAME_TABLE);
        const { index, isReplay } = chooseLevel(stars[game]);
        const cfg = LEVELS[game][index];
        const entry = entryCost(cfg); // entrada nominal del nivel (base del premio)
        const isTutorial = index === 0 && !tutorialDone[game];
        const charge = attemptCharge(cfg, { isTutorial }); // 0 en el tutorial del N1 (Zona de Strike: práctica, sin intento gratis)
        if (isTutorial) { tutorialDone[game] = true; totals.tutorialSaved += entry - charge; }
        missionsOn = features.missions; // estado al empezar la ronda
        const rankingOn = features.ranking;
        if (balance < charge) {
          if (canRecharge(balance)) {
            const before = balance;
            balance = applyRecharge(balance);
            totals.recharges += balance - before;
            totals.rechargeCount++;
            dayRecharges++;
          }
          if (balance < charge) { totals.blocked++; continue; }
        }
        balance -= charge;
        totals.entries += charge;
        spentToday += charge;
        minBalance = Math.min(minBalance, balance);
        const prev = stars[game][index];
        const aim = isReplay ? Math.min(3, Math.max(prev + 1, player.aim.replay)) : player.aim.frontier;
        let result;
        if (game === 'mines') result = playMines(rng, cfg, aim);
        else if (game === 'towers') result = playTowers(rng, cfg, aim);
        else result = playDerby(rng, cfg, profile);
        const payout = result.payout(entry);
        balance += payout;
        totals.payouts += payout;
        let envFichas = 0;
        if (game === 'derby' && envelopeEarned(result.score, cfg)) {
          const prize = openEnvelope(rng);
          totals.envelopes++;
          envFichas = envelopeFichas(prize, entry);
          balance += envFichas;
          totals.envelopeFichas += envFichas;
          if (prize.type === 'xp') gainXp(prize.xp);
          if (prize.type === 'cosmetic') {
            if (ownedCosmetics.has(prize.cosmetic.id)) gainXp(ENVELOPE_DUPLICATE_XP);
            else { ownedCosmetics.add(prize.cosmetic.id); totals.cosmeticsWon++; }
          }
        }
        if (rankingOn) { // el ranking no suma hasta desbloquearse (D-25)
          weekPoints += rankingPointsForRound(payout, envFichas);
          weekRounds++;
        }
        totals.rounds++;
        realRounds++;
        roundsToday++;
        gainXp(ECONOMY.xp.perAttempt);
        bump('rounds', 1);
        if (missionsOn && !gamesToday.has(game)) { gamesToday.add(game); bump('distinctGames', 1); }
        for (const [ev, v] of Object.entries(result.events)) if (v) bump(ev, v);
        if (result.stars >= 1) {
          totals.passes++;
          gainXp(ECONOMY.xp.perPass);
          if (prev === 0) bump('passes', 1);
          if (game === 'mines' && result.busted) totals.minesPassesBusted++;
          const sr = newStarRewards(entry, prev, result.stars);
          if (sr.newStars > 0) {
            stars[game][index] = result.stars;
            balance += sr.fichas;
            totals.starRewards += sr.fichas;
            if (game === 'mines' && result.busted) totals.minesStarRewardsBusted += sr.fichas;
            gainXp(sr.xp);
            bump('newStars', sr.newStars);
          }
        }
        refreshFeatures(today, d + 1);
      }
    }
    const lv = levelFromXp(xp);
    const doneAll = GAMES.every((g) => stars[g].every((x) => x > 0));
    const minesDone = stars.mines.every((x) => x > 0);
    daysLog.push({
      day: d + 1, date, played: plays, rounds: roundsToday, spent: spentToday, balance, minBalance,
      recharges: dayRecharges, streak: streak.streak, xp, level: lv.level, rank: rankFor(lv.level).name,
      cleared: Object.fromEntries(GAMES.map((g) => [g, stars[g].filter((s) => s > 0).length])),
      stars: GAMES.reduce((a, g) => a + stars[g].reduce((x, y) => x + y, 0), 0),
      campaignDone: doneAll,
      minesDone,
    });
  }

  // La última semana del periodo queda incompleta: no se cierra su ranking.
  const played = daysLog.filter((x) => x.played);
  const lastWeek = played.slice(-7);
  const avgSpend = lastWeek.reduce((a, x) => a + x.spent, 0) / Math.max(1, lastWeek.length);
  const last = daysLog.at(-1);
  return {
    player: player.id,
    name: player.name,
    skill: player.skill,
    daysPlayed: played.length,
    totals,
    finalBalance: last.balance,
    maxBalance: Math.max(...daysLog.map((x) => x.balance)),
    minBalance: Math.min(...daysLog.map((x) => x.minBalance)),
    avgDailySpendLastWeek: avgSpend,
    daysOfPlayCovered: avgSpend > 0 ? last.balance / avgSpend : null,
    finalLevel: last.level,
    finalRank: last.rank,
    finalXp: last.xp,
    cleared: last.cleared,
    stars: last.stars,
    campaignDoneDay: daysLog.find((x) => x.campaignDone)?.day ?? null,
    minesDoneDay: daysLog.find((x) => x.minesDone)?.day ?? null,
    unlockAt,
    weeklyPositions,
    days: daysLog,
  };
}

/**
 * Simula `players` jugadores independientes de cada tipo y resume la distribución (P10, mediana, P90).
 * Devuelve un resumen por tipo con la trayectoria mediana del saldo día a día.
 */
export function simulateEconomy(days = 30, seed = MASTER_SEED, players = 1000) {
  return PLAYER_ORDER.map((id) => {
    const p = PLAYERS[id];
    const runs = Array.from({ length: players }, (_, i) => simulatePlayer(p, days, seed, i));
    const q = (f) => ({ p10: percentile(runs.map(f), 0.1), p50: percentile(runs.map(f), 0.5), p90: percentile(runs.map(f), 0.9) });
    const sum = (f) => runs.reduce((a, r) => a + f(r), 0);
    const flowKeys = ['entries', 'payouts', 'envelopeFichas', 'envelopes', 'daily', 'missions', 'weekly', 'starRewards', 'levelUps', 'ranking',
      'recharges', 'rechargeCount', 'blocked', 'rounds', 'passes', 'tutorialSaved', 'cosmeticsWon', 'minesPassesBusted', 'minesStarRewardsBusted'];
    const avgTotals = Object.fromEntries(flowKeys.map((k) => [k, sum((r) => r.totals[k]) / players]));
    const perDay = Array.from({ length: days }, (_, d) => ({
      day: d + 1,
      balance: q((r) => r.days[d].balance),
      level: q((r) => r.days[d].level),
      spent: sum((r) => r.days[d].spent) / players,
      playedShare: sum((r) => (r.days[d].played ? 1 : 0)) / players,
    }));
    // Crecimiento mediano por día jugado en los últimos 10 días frente al gasto por día jugado.
    const growth = q((r) => {
      const played = r.days.filter((x) => x.played);
      if (played.length < 2) return 0;
      const last = played.slice(-10);
      const before = played.at(-11)?.balance ?? ECONOMY.startingBalance;
      return (last.at(-1).balance - before) / last.length;
    });
    const spendPerPlayedDay = q((r) => {
      const last = r.days.filter((x) => x.played).slice(-10);
      return last.length ? last.reduce((a, x) => a + x.spent, 0) / last.length : 0;
    });
    const doneDays = runs.map((r) => r.campaignDoneDay).filter((x) => x !== null);
    const minesDoneDays = runs.map((r) => r.minesDoneDay).filter((x) => x !== null);
    // Desbloqueo progresivo: día (1–30) y ronda con fichas en que aparece cada función.
    const unlocks = Object.fromEntries(FEATURE_IDS.map((id) => {
      const got = runs.map((r) => r.unlockAt[id]).filter(Boolean);
      const qq = (f) => (got.length ? { p10: percentile(got.map(f), 0.1), p50: percentile(got.map(f), 0.5), p90: percentile(got.map(f), 0.9) } : null);
      return [id, { share: got.length / players, day: qq((u) => u.day), round: qq((u) => u.round) }];
    }));
    const allPositions = runs.flatMap((r) => r.weeklyPositions.map((w) => w.position));
    const allWeekPoints = runs.flatMap((r) => r.weeklyPositions.map((w) => w.points));
    const pq = (xs) => ({ p10: percentile(xs, 0.1), p50: percentile(xs, 0.5), p90: percentile(xs, 0.9) });
    return {
      player: id,
      name: p.name,
      skill: p.skill,
      config: p,
      players,
      daysPlayed: q((r) => r.daysPlayed),
      finalBalance: q((r) => r.finalBalance),
      minBalanceEver: Math.min(...runs.map((r) => r.minBalance)),
      maxBalanceEver: Math.max(...runs.map((r) => r.maxBalance)),
      daysOfPlayCovered: q((r) => r.daysOfPlayCovered ?? 0),
      growthPerPlayedDay: growth,
      spendPerPlayedDay,
      finalLevel: q((r) => r.finalLevel),
      stars: q((r) => r.stars),
      cleared: { mines: q((r) => r.cleared.mines), towers: q((r) => r.cleared.towers), derby: q((r) => r.cleared.derby) },
      campaignDoneShare: doneDays.length / players,
      campaignDoneDayMedian: doneDays.length ? percentile(doneDays, 0.5) : null,
      minesDoneShare: minesDoneDays.length / players,
      minesDoneDay: minesDoneDays.length ? { p10: percentile(minesDoneDays, 0.1), p50: percentile(minesDoneDays, 0.5), p90: percentile(minesDoneDays, 0.9) } : null,
      unlocks,
      playersNeedingRecharge: runs.filter((r) => r.totals.rechargeCount > 0).length,
      maxRechargesOnePlayer: Math.max(...runs.map((r) => r.totals.rechargeCount)),
      blockedTotal: sum((r) => r.totals.blocked),
      rankingPosition: pq(allPositions), // P10 = mejor puesto típico (número más bajo)
      rankingWeekPoints: pq(allWeekPoints),
      rankingTopShare: allPositions.filter((x) => x === 1).length / Math.max(1, allPositions.length),
      rankingTop10Share: allPositions.filter((x) => x <= 10).length / Math.max(1, allPositions.length),
      avgTotals,
      perDay,
      example: runs[0],
    };
  });
}
