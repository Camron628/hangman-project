function createEl(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

// --- HangmanGame object ---
function HangmanGame(list) {
  this.words = list || [];
  this.maxWrong = 6;
  this.reset();
}

HangmanGame.prototype.reset = function() {
  this.target = '';
  this.hint = '';
  this.revealed = [];
  this.wrong = 0;
  this.used = new Set();
};

HangmanGame.prototype.pickRandom = function() {
  if (!this.words.length) throw new Error('No words available');
  const idx = Math.floor(Math.random() * this.words.length);
  const entry = this.words[idx];
  this.target = entry.word.toUpperCase();
  this.hint = entry.hint || '';
  this.revealed = Array.from(this.target).map(c => (c === ' ' ? ' ' : '_'));
  this.wrong = 0;
  this.used = new Set();
};

HangmanGame.prototype.guess = function(letter) {
  letter = letter.toUpperCase();
  if (this.used.has(letter)) return null; // already guessed
  this.used.add(letter);
  let found = false;
  for (let i = 0; i < this.target.length; i++) {
    if (this.target[i] === letter) {
      this.revealed[i] = letter;
      found = true;
    }
  }
  if (!found) this.wrong++;
  return found;
};

HangmanGame.prototype.isWon = function() { return !this.revealed.includes('_'); };
HangmanGame.prototype.isLost = function() { return this.wrong >= this.maxWrong; };

document.addEventListener('DOMContentLoaded', () => {
  const hintText = document.getElementById('hintText');
  const wordArea = document.getElementById('wordArea');
  const hangmanImg = document.getElementById('hangmanImg');
  const wrongCount = document.getElementById('wrongCount');
  const maxWrong = document.getElementById('maxWrong');
  const usedLetters = document.getElementById('usedLetters');
  const letterInput = document.getElementById('letterInput');
  const guessBtn = document.getElementById('guessBtn');
  const alphaButtons = document.getElementById('alphaButtons');
  const playAgainBtn = document.getElementById('playAgainBtn');
  const resultOverlay = document.getElementById('resultOverlay');
  const resultCard = document.getElementById('resultCard');
  const resultTitle = document.getElementById('resultTitle');
  const resultMessage = document.getElementById('resultMessage');
  const overlayPlayAgain = document.getElementById('overlayPlayAgain');

  let game = null;

  fetch('../json/words.json')
    .then(r => r.json())
    .then(data => {
      game = new HangmanGame(data.words);
      maxWrong.textContent = game.maxWrong;
      buildAlphabet();
      startRound();
    })
    .catch(err => {
      console.error('Failed to load words.json', err);
      alert('Could not load words.json. Serve over HTTP or ensure file is present.');
    });

  function buildAlphabet() {
    alphaButtons.innerHTML = '';
    for (let i = 65; i <= 90; i++) {
      const ch = String.fromCharCode(i);
      const btn = createEl('button', ch);
      btn.dataset.letter = ch;
      btn.addEventListener('click', onAlphaClick);
      alphaButtons.appendChild(btn);
    }
  }

  function onAlphaClick(e) {
    const btn = e.currentTarget;
    const letter = btn.dataset.letter;
    handleGuess(letter, btn);
  }

  function handleGuess(letter, btnForButton) {
    if (!game || game.isWon() || game.isLost()) return;
    if (game.used.has(letter)) {
      // already used
      flashMessage('You already tried ' + letter);
      if (btnForButton) btnForButton.disabled = true;
      return;
    }
    const result = game.guess(letter);
    if (btnForButton) btnForButton.disabled = true;
    updateUI();
    if (result) {
      // reveal animation
      wordArea.querySelectorAll('.revealed').forEach(el => {
        el.style.transform = 'scale(1.06)';
        setTimeout(() => el.style.transform = '', 180);
      });
    }
    if (game.isWon()) showResult(true);
    else if (game.isLost()) showResult(false);
  }

  function flashMessage(text) {
    const prev = document.getElementById('tempMsg');
    if (prev) prev.remove();
    const p = createEl('p', text);
    p.id = 'tempMsg';
    p.style.color = '#b44';
    p.style.marginTop = '8px';
    setTimeout(() => p.remove(), 1200);
    document.querySelector('.right').appendChild(p);
  }

  function renderWord() {
    wordArea.innerHTML = '';
    game.revealed.forEach(ch => {
      const span = createEl('span', ch === '_' ? '\u00A0' : ch);
      if (ch !== '_') span.classList.add('revealed');
      wordArea.appendChild(span);
    });
  }

  function updateUI() {
    renderWord();
    hangmanImg.src = '../img/hangman' + game.wrong + '.png';
    wrongCount.textContent = game.wrong;
    usedLetters.textContent = Array.from(game.used).sort().join(', ') || '—';
    // disable alphabet buttons that are used
    alphaButtons.querySelectorAll('button').forEach(b => {
      if (game.used.has(b.dataset.letter)) b.disabled = true;
    });
  }

  function startRound() {
    game.pickRandom();
    hintText.textContent = game.hint;
    renderWord();
    hangmanImg.src = '../img/hangman0.png';
    wrongCount.textContent = '0';
    usedLetters.textContent = '—';
    // enable buttons
    alphaButtons.querySelectorAll('button').forEach(b => b.disabled = false);
    letterInput.disabled = false;
    playAgainBtn.hidden = true;
    hideResult();
    letterInput.value = '';
    letterInput.focus();
  }

  function showResult(won) {
    // disable inputs
    letterInput.disabled = true;
    alphaButtons.querySelectorAll('button').forEach(b => b.disabled = true);
    playAgainBtn.hidden = false;
    resultOverlay.classList.remove('hidden');
    setTimeout(() => resultCard.classList.add('show'), 20);
    if (won) {
      resultTitle.textContent = 'You Win!';
      resultMessage.textContent = 'Congratulations — you guessed the word!';
    } else {
      resultTitle.textContent = 'You Lost';
      resultMessage.textContent = 'The correct word was: ' + game.target;
    }
  }

  function hideResult() {
    resultCard.classList.remove('show');
    resultOverlay.classList.add('hidden');
  }

  // wire input box and buttons
  guessBtn.addEventListener('click', () => {
    const val = letterInput.value.trim();
    if (!/^[a-zA-Z]$/.test(val)) { letterInput.value=''; return; }
    const letter = val.toUpperCase();
    // find the corresponding alpha button to disable visually
    const btn = alphaButtons.querySelector('button[data-letter="' + letter + '"]');
    handleGuess(letter, btn);
    letterInput.value = '';
    letterInput.focus();
  });

  letterInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') guessBtn.click();
  });

  playAgainBtn.addEventListener('click', startRound);
  overlayPlayAgain.addEventListener('click', startRound);

});
