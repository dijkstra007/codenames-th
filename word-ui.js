import { THAI_TO_EN, englishFor, wordParts } from './words.js?v=play-1';

const GLOSS_KEY = 'codenames-th-gloss';

export function loadGloss() {
  try {
    return localStorage.getItem(GLOSS_KEY) !== '0';
  } catch {
    return true;
  }
}

/** Show or hide the English glosses on this page and remember the choice. */
export function applyGloss(on, btn) {
  document.body.classList.toggle('hide-gloss', !on);
  btn.classList.toggle('active', on);
  btn.setAttribute('aria-pressed', String(on));
  try { localStorage.setItem(GLOSS_KEY, on ? '1' : '0'); } catch { /* ignore */ }
}

export function appendWordStack(parent, thai, wordClass) {
  const stack = document.createElement('span');
  stack.className = 'word-stack';

  const word = document.createElement('span');
  word.className = wordClass;
  if (THAI_TO_EN[thai]) {
    // Each part stays whole; the line may only break between parts.
    wordParts(thai).forEach((part, i) => {
      if (i > 0) word.appendChild(document.createElement('wbr'));
      const el = document.createElement('span');
      el.className = 'word-part';
      el.textContent = part;
      word.appendChild(el);
    });
  } else {
    word.textContent = thai;
  }
  stack.appendChild(word);

  const en = englishFor(thai);
  if (en) {
    const gloss = document.createElement('span');
    gloss.className = 'word-en';
    gloss.lang = 'en';
    gloss.textContent = en;
    stack.appendChild(gloss);
  }
  parent.appendChild(stack);
}
