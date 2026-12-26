/** Pure game rules — no DOM. Safe to import from Node tests. */

export const COLOR_MARK = {
  red: 'แดง',
  blue: 'น้ำเงิน',
  neutral: 'กลาง',
  assassin: 'ฆ่า',
};

export const COLOR_ARIA = {
  red: 'ทีมแดง',
  blue: 'ทีมน้ำเงิน',
  neutral: 'กลาง',
  assassin: 'นักฆ่า',
};

export function otherTeam(team) {
  return team === 'red' ? 'blue' : 'red';
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Take 25 words, skipping one that contains, or is contained in, a word
 * already taken (น้ำ / น้ำแข็ง). Falls back to skipped words if the bank is
 * too small to avoid that.
 */
export function pickWords(shuffled, count = 25) {
  const picked = [];
  const skipped = [];
  for (const word of shuffled) {
    if (picked.length === count) break;
    const clash = picked.some((p) => p.includes(word) || word.includes(p));
    (clash ? skipped : picked).push(word);
  }
  return picked.concat(skipped.slice(0, count - picked.length));
}

export function createBoard(wordBank, rng = Math.random) {
  if (!Array.isArray(wordBank) || wordBank.length < 25) {
    throw new Error('word bank must have at least 25 words');
  }

  const words = pickWords(shuffle(wordBank, rng));
  const firstTeam = rng() < 0.5 ? 'red' : 'blue';
  const secondTeam = otherTeam(firstTeam);

  const colors = [];
  for (let i = 0; i < 9; i++) colors.push(firstTeam);
  for (let i = 0; i < 8; i++) colors.push(secondTeam);
  for (let i = 0; i < 7; i++) colors.push('neutral');
  colors.push('assassin');

  return {
    words,
    key: shuffle(colors, rng),
    revealed: Array(25).fill(false),
    firstTeam,
    currentTurn: firstTeam,
    gameOver: false,
    winner: null,
    lastReveal: null,
    turnGuesses: 0,
    shared: false,
  };
}

/** Make `team` the playing team and start its guess count again. */
export function switchTurn(state, team) {
  if (state.gameOver || state.currentTurn === team) return state;
  return { ...state, currentTurn: team, turnGuesses: 0 };
}

/**
 * Guesses left this turn: the clue number plus one bonus guess.
 * null = no limit (no number given, or a zero clue).
 */
export function guessesLeft(clueNumber, turnGuesses) {
  if (!Number.isInteger(clueNumber) || clueNumber < 1) return null;
  return Math.max(0, clueNumber + 1 - turnGuesses);
}

export function countRemaining(key, revealed) {
  let red = 0;
  let blue = 0;
  for (let i = 0; i < key.length; i++) {
    if (revealed[i]) continue;
    if (key[i] === 'red') red++;
    if (key[i] === 'blue') blue++;
  }
  return { red, blue };
}

export function teamComplete(key, revealed, team) {
  return key.every((color, i) => color !== team || revealed[i]);
}

export function countKey(key) {
  const counts = { red: 0, blue: 0, neutral: 0, assassin: 0 };
  for (const color of key) {
    if (counts[color] !== undefined) counts[color]++;
  }
  return counts;
}

export function assassinReason(loser) {
  return 'ทีม' + (loser === 'red' ? 'แดง' : 'น้ำเงิน') + 'แตะนักฆ่า — แพ้ทันที';
}

export function winReason(team) {
  return team === 'red' ? 'ทีมแดงเปิดการ์ดครบแล้ว' : 'ทีมน้ำเงินเปิดการ์ดครบแล้ว';
}

/** Why a finished game ended, or null while it is still going. */
export function endReason(state) {
  if (!state.gameOver) return null;
  const hitAssassin = state.key.some((c, i) => c === 'assassin' && state.revealed[i]);
  return hitAssassin ? assassinReason(otherTeam(state.winner)) : winReason(state.winner);
}

/** The latest reveal can be taken back, also when it ended the game. */
export function canUndo(state) {
  return !!state.lastReveal;
}

/**
 * Apply a reveal. Returns a new state plus metadata.
 * In strict mode the turn ends on a bystander or opponent card, or once the
 * team has used its clue number plus one bonus guess.
 * Assassin is always an instant loss for the current team.
 */
export function applyReveal(state, index, { strict = true, clueNumber = null } = {}) {
  if (
    !state ||
    state.gameOver ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= 25 ||
    state.revealed[index]
  ) {
    return { state, applied: false, endedTurn: false, color: null, reason: null };
  }

  const revealed = state.revealed.slice();
  revealed[index] = true;
  const color = state.key[index];
  const previousTurn = state.currentTurn;

  const previousGuesses = state.turnGuesses || 0;

  let currentTurn = state.currentTurn;
  let turnGuesses = previousGuesses + 1;
  let gameOver = false;
  let winner = null;
  let reason = null;
  let endedTurn = false;

  if (color === 'assassin') {
    gameOver = true;
    winner = otherTeam(previousTurn);
    reason = assassinReason(previousTurn);
  } else if (teamComplete(state.key, revealed, 'red')) {
    gameOver = true;
    winner = 'red';
    reason = winReason('red');
  } else if (teamComplete(state.key, revealed, 'blue')) {
    gameOver = true;
    winner = 'blue';
    reason = winReason('blue');
  } else if (strict && (color !== previousTurn || guessesLeft(clueNumber, turnGuesses) === 0)) {
    currentTurn = otherTeam(previousTurn);
    turnGuesses = 0;
    endedTurn = true;
  }

  return {
    state: {
      ...state,
      revealed,
      currentTurn,
      gameOver,
      winner,
      turnGuesses,
      lastReveal: { index, previousTurn, previousGuesses, endedTurn },
    },
    applied: true,
    endedTurn,
    color,
    reason,
  };
}

export function undoReveal(state) {
  if (!canUndo(state)) return state;
  const { index, previousTurn, previousGuesses } = state.lastReveal;
  const revealed = state.revealed.slice();
  revealed[index] = false;
  return {
    ...state,
    revealed,
    currentTurn: previousTurn,
    turnGuesses: previousGuesses || 0,
    gameOver: false,
    winner: null,
    lastReveal: null,
  };
}

const SAVE_VERSION = 1;
const TEAMS = ['red', 'blue'];

/** Text to keep in browser storage so a refresh does not lose the game. */
export function serializeGame(state, clue = { text: '', number: '' }) {
  return JSON.stringify({ v: SAVE_VERSION, state, clue });
}

/** Read a saved game. Anything missing or damaged gives null (deal a new board). */
export function parseSavedGame(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const s = data?.state;
  if (data?.v !== SAVE_VERSION || !s) return null;

  const list = (a) => Array.isArray(a) && a.length === 25;
  if (!list(s.words) || !s.words.every((w) => typeof w === 'string' && w)) return null;
  if (!list(s.revealed) || !s.revealed.every((r) => typeof r === 'boolean')) return null;
  if (!list(s.key) || !TEAMS.includes(s.firstTeam) || !TEAMS.includes(s.currentTurn)) return null;

  const counts = countKey(s.key);
  if (
    counts[s.firstTeam] !== 9 || counts[otherTeam(s.firstTeam)] !== 8 ||
    counts.neutral !== 7 || counts.assassin !== 1
  ) return null;
  if (s.gameOver !== TEAMS.includes(s.winner)) return null;

  const last = s.lastReveal;
  const lastOk = last && s.revealed[last.index] === true && TEAMS.includes(last.previousTurn);
  return {
    state: {
      words: s.words,
      key: s.key,
      revealed: s.revealed,
      firstTeam: s.firstTeam,
      currentTurn: s.currentTurn,
      gameOver: s.gameOver,
      winner: s.winner,
      lastReveal: lastOk ? last : null,
      turnGuesses: Number.isInteger(s.turnGuesses) ? s.turnGuesses : 0,
      shared: s.shared === true,
    },
    clue: {
      text: String(data.clue?.text ?? ''),
      number: String(data.clue?.number ?? ''),
    },
  };
}
