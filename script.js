"use strict";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const setupScreen = document.querySelector("#setup-screen");
const gameScreen = document.querySelector("#game-screen");
const setupForm = document.querySelector("#setup-form");
const secretInput = document.querySelector("#secret-word");
const hintInput = document.querySelector("#hint");
const formError = document.querySelector("#form-error");
const revealToggle = document.querySelector("#reveal-toggle");
const keyboard = document.querySelector("#letter-keyboard");
const wordSlots = document.querySelector("#word-slots");
const chosenLetters = document.querySelector("#chosen-letters");
const hintBox = document.querySelector("#hint-box");
const hintText = document.querySelector("#hint-text");
const remainingCount = document.querySelector("#remaining-count");
const attemptDots = document.querySelector("#attempt-dots");
const illustrationStage = document.querySelector("#illustration-stage");
const illustrationCard = document.querySelector("#illustration-card");
const illustrationCaption = document.querySelector("#illustration-caption");
const roundStatus = document.querySelector("#round-status");
const wordInstruction = document.querySelector("#word-instruction");
const gameLiveRegion = document.querySelector("#game-live-region");
const resultOverlay = document.querySelector("#result-overlay");
const resultEmoji = document.querySelector("#result-emoji");
const resultKicker = document.querySelector("#result-kicker");
const resultTitle = document.querySelector("#result-title");
const resultMessage = document.querySelector("#result-message");
const answerReveal = document.querySelector("#answer-reveal");
const sameWordButton = document.querySelector("#same-word-button");
const newWordButton = document.querySelector("#new-word-button");
const resultClose = document.querySelector("#result-close");
const soundToggle = document.querySelector("#sound-toggle");
const soundLabel = document.querySelector("#sound-label");
const themeToggle = document.querySelector("#theme-toggle");
const confettiLayer = document.querySelector("#confetti-layer");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let secretWord = "";
let hint = "";
let maxErrors = 7;
let guesses = new Map();
let gameOver = false;
let soundEnabled = false;
let audioContext;
let previousFocus = null;
let confettiTimeout;

function normalizeLetter(character) {
  return character.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("pt-BR");
}

function isLetter(character) {
  return /\p{L}/u.test(character);
}

function remainingErrors() {
  return maxErrors - [...guesses.values()].filter((isCorrect) => !isCorrect).length;
}

function createKeyboard() {
  keyboard.replaceChildren();
  for (const letter of LETTERS) {
    const button = document.createElement("button");
    button.className = "letter-key";
    button.type = "button";
    button.textContent = letter;
    button.dataset.letter = letter;
    button.setAttribute("aria-label", `Escolher letra ${letter}`);
    button.addEventListener("click", () => guessLetter(letter));
    keyboard.append(button);
  }
}

function renderWord() {
  wordSlots.replaceChildren();
  const fragment = document.createDocumentFragment();
  const guessedCorrectly = new Set(
    [...guesses].filter(([, correct]) => correct).map(([letter]) => letter),
  );

  for (const character of Array.from(secretWord)) {
    const slot = document.createElement("span");
    if (character === " ") {
      slot.className = "word-character is-space";
      slot.setAttribute("aria-hidden", "true");
    } else if (!isLetter(character)) {
      slot.className = "word-character is-punctuation revealed";
      slot.textContent = character;
      slot.setAttribute("aria-hidden", "true");
    } else if (gameOver && remainingErrors() === 0) {
      slot.className = "word-character revealed";
      slot.textContent = character;
      slot.setAttribute("aria-hidden", "true");
    } else if (guessedCorrectly.has(normalizeLetter(character))) {
      slot.className = "word-character revealed";
      slot.textContent = character;
      slot.setAttribute("aria-hidden", "true");
    } else {
      slot.className = "word-character";
      slot.textContent = "";
      slot.setAttribute("aria-hidden", "true");
    }
    fragment.append(slot);
  }
  wordSlots.append(fragment);
  wordSlots.setAttribute("aria-label", gameOver && remainingErrors() === 0 ? "Palavra revelada" : "Letras reveladas da palavra");
}

function renderAttempts() {
  const remaining = remainingErrors();
  remainingCount.textContent = String(remaining);
  remainingCount.setAttribute("aria-label", `${remaining} tentativas restantes`);
  attemptDots.replaceChildren();
  for (let index = 0; index < maxErrors; index += 1) {
    const dot = document.createElement("span");
    dot.className = `attempt-dot${index >= remaining ? " used" : ""}`;
    attemptDots.append(dot);
  }

  const wrongGuesses = maxErrors - remaining;
  const stage = wrongGuesses === 0
    ? 0
    : 1 + Math.ceil((wrongGuesses - 1) * 7 / (maxErrors - 1));
  illustrationStage.dataset.stage = String(stage);
  illustrationStage.querySelectorAll(".buddy-part").forEach((part, index) => {
    part.classList.toggle("is-visible", index < stage);
  });
  const captions = [
    "Nosso amiguinho acredita em você!",
    "Um errinho só, tudo bem!",
    "Você consegue, vamos lá!",
    "Concentre-se, tá quase!",
    "Nosso amiguinho está confiante!",
    "Olha só, ele ainda sorri!",
    "Vamos, uma chance brilhante!",
    "Força! Você consegue!",
    "Nosso amiguinho torce por você!",
  ];
  illustrationCaption.textContent = captions[stage];
}

function renderGuesses() {
  for (const button of keyboard.querySelectorAll(".letter-key")) {
    const letter = button.dataset.letter;
    const wasGuessed = guesses.has(letter);
    button.disabled = gameOver || wasGuessed;
    button.classList.toggle("correct", wasGuessed && guesses.get(letter));
    button.classList.toggle("incorrect", wasGuessed && !guesses.get(letter));
    button.setAttribute(
      "aria-label",
      wasGuessed ? `Letra ${letter}, ${guesses.get(letter) ? "acertou" : "errou"}, já escolhida` : `Escolher letra ${letter}`,
    );
  }

  chosenLetters.replaceChildren();
  if (guesses.size === 0) {
    const empty = document.createElement("span");
    empty.className = "empty-choices";
    empty.textContent = "Ainda nenhuma — pode começar!";
    chosenLetters.append(empty);
    return;
  }
  for (const [letter, correct] of guesses) {
    const chip = document.createElement("span");
    chip.className = `chosen-chip ${correct ? "correct" : "incorrect"}`;
    chip.textContent = letter;
    chip.setAttribute("aria-label", `${letter}: ${correct ? "acerto" : "erro"}`);
    chosenLetters.append(chip);
  }
}

function playTone(correct) {
  if (!soundEnabled) return;
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return;

  audioContext ??= new AudioContextConstructor();
  if (audioContext.state === "suspended") audioContext.resume();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(correct ? 660 : 210, audioContext.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(correct ? 880 : 150, audioContext.currentTime + 0.12);
  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.09, audioContext.currentTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.15);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.16);
}

function animateWrongGuess() {
  gameScreen.classList.remove("is-shaking");
  void illustrationCard.offsetWidth;
  gameScreen.classList.add("is-shaking");
  illustrationCard.addEventListener("animationend", () => gameScreen.classList.remove("is-shaking"), { once: true });
}

function isWordSolved() {
  return Array.from(secretWord).every((character) => (
    !isLetter(character) || guesses.get(normalizeLetter(character)) === true
  ));
}

function guessLetter(inputLetter) {
  if (gameOver || !inputLetter) return;
  const letter = normalizeLetter(inputLetter);
  if (!LETTERS.includes(letter) || guesses.has(letter)) return;

  const correct = Array.from(secretWord).some(
    (character) => isLetter(character) && normalizeLetter(character) === letter,
  );
  guesses.set(letter, correct);
  playTone(correct);
  if (!correct) animateWrongGuess();

  renderWord();
  renderAttempts();
  renderGuesses();
  if (correct) {
    gameLiveRegion.textContent = `Boa! A letra ${letter} aparece na palavra.`;
    wordInstruction.textContent = "Boa! Essa letra faz parte da palavra.";
  } else {
    const remaining = remainingErrors();
    gameLiveRegion.textContent = `A letra ${letter} não está na palavra. Restam ${remaining} ${remaining === 1 ? "tentativa" : "tentativas"}.`;
    wordInstruction.textContent = `Essa não! Restam ${remaining} ${remaining === 1 ? "tentativa" : "tentativas"}.`;
  }

  if (isWordSolved()) {
    finishGame(true);
  } else if (remainingErrors() === 0) {
    finishGame(false);
  }
}

function showConfetti() {
  if (reducedMotion.matches) return;
  window.clearTimeout(confettiTimeout);
  confettiLayer.replaceChildren();
  const colors = ["#5368e8", "#21a982", "#f28a53", "#f0c64c", "#e8779a", "#75c9e6"];
  for (let index = 0; index < 70; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[index % colors.length];
    piece.style.setProperty("--fall-duration", `${2 + Math.random() * 2}s`);
    piece.style.setProperty("--fall-delay", `${Math.random() * 0.8}s`);
    piece.style.setProperty("--drift", `${Math.round(Math.random() * 160 - 80)}px`);
    confettiLayer.append(piece);
  }
  confettiTimeout = window.setTimeout(() => confettiLayer.replaceChildren(), 4500);
}

function finishGame(won) {
  if (gameOver) return;
  gameOver = true;
  renderWord();
  renderGuesses();
  gameScreen.classList.toggle("is-won", won);
  gameScreen.classList.toggle("is-lost", !won);
  roundStatus.textContent = won ? "Missão cumprida!" : "Fim de jogo";
  wordInstruction.textContent = won ? "Você revelou a palavra toda!" : "Vamos tentar mais uma vez?";
  gameLiveRegion.textContent = won ? "Parabéns! Você venceu a partida!" : "As tentativas acabaram. A palavra correta será revelada.";

  if (won) {
    resultEmoji.textContent = "🎉";
    resultKicker.textContent = "MISSÃO CUMPRIDA";
    resultTitle.textContent = "Você arrasou!";
    resultMessage.textContent = "Seu amiguinho está a salvo — que rodada incrível!";
    answerReveal.hidden = true;
    showConfetti();
  } else {
    resultEmoji.textContent = "🤗";
    resultKicker.textContent = "FIM DE RODADA";
    resultTitle.textContent = "Quase lá!";
    resultMessage.textContent = "Foi por pouco! Agora você já sabe uma palavra nova.";
    answerReveal.textContent = secretWord;
    answerReveal.hidden = false;
    playTone(false);
  }

  resultOverlay.hidden = false;
  previousFocus = document.activeElement instanceof HTMLElement && !document.activeElement.matches(":disabled")
    ? document.activeElement
    : document.querySelector("#restart-button");
  resultClose.focus();
}

function startGame(word, clue, errors) {
  secretWord = word;
  hint = clue;
  maxErrors = errors;
  guesses = new Map();
  gameOver = false;
  gameScreen.classList.remove("is-won", "is-lost", "is-shaking");
  roundStatus.textContent = "Sua vez!";
  wordInstruction.textContent = "Escolha uma letra para começar";
  gameLiveRegion.textContent = "";
  hintBox.hidden = !hint;
  hintText.textContent = hint;
  resultOverlay.hidden = true;
  confettiLayer.replaceChildren();
  createKeyboard();
  renderWord();
  renderAttempts();
  renderGuesses();
  setupScreen.hidden = true;
  gameScreen.hidden = false;
  keyboard.querySelector(".letter-key").focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
}

function returnToSetup() {
  resultOverlay.hidden = true;
  gameScreen.hidden = true;
  gameScreen.classList.remove("is-won", "is-lost", "is-shaking");
  setupScreen.hidden = false;
  secretWord = "";
  hint = "";
  guesses = new Map();
  gameOver = false;
  setupForm.reset();
  secretInput.type = "password";
  revealToggle.setAttribute("aria-label", "Mostrar palavra");
  revealToggle.setAttribute("aria-pressed", "false");
  formError.textContent = "";
  window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
  secretInput.focus({ preventScroll: true });
}

setupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const word = secretInput.value.trim();
  formError.textContent = "";

  if (!word) {
    formError.textContent = "Digite uma palavra ou expressão para começar.";
    secretInput.focus();
    return;
  }
  if (!Array.from(word).some(isLetter)) {
    formError.textContent = "A palavra precisa ter pelo menos uma letra.";
    secretInput.focus();
    return;
  }

  const selectedErrors = setupForm.querySelector('input[name="max-errors"]:checked');
  startGame(word, hintInput.value.trim(), Number(selectedErrors.value));
  secretInput.value = "";
  hintInput.value = "";
});

secretInput.addEventListener("input", () => {
  if (formError.textContent) formError.textContent = "";
});

revealToggle.addEventListener("click", () => {
  const isVisible = secretInput.type === "text";
  secretInput.type = isVisible ? "password" : "text";
  revealToggle.setAttribute("aria-label", isVisible ? "Mostrar palavra" : "Ocultar palavra");
  revealToggle.setAttribute("aria-pressed", String(!isVisible));
  secretInput.focus({ preventScroll: true });
});

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  if (!gameScreen.hidden && !resultOverlay.hidden) {
    if (event.key === "Escape") resultClose.click();
    return;
  }
  if (!gameScreen.hidden && Array.from(event.key).length === 1 && isLetter(event.key)) {
    event.preventDefault();
    guessLetter(event.key);
  }
});

document.querySelector("#restart-button").addEventListener("click", returnToSetup);
sameWordButton.addEventListener("click", () => startGame(secretWord, hint, maxErrors));
newWordButton.addEventListener("click", returnToSetup);
resultClose.addEventListener("click", () => {
  resultOverlay.hidden = true;
  if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
});

resultOverlay.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const focusable = [...resultOverlay.querySelectorAll("button:not(:disabled)")];
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

resultOverlay.addEventListener("click", (event) => {
  if (event.target === resultOverlay) resultClose.click();
});

if (soundToggle && soundLabel) {
  soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundToggle.setAttribute("aria-pressed", String(soundEnabled));
    soundLabel.textContent = soundEnabled ? "Som ligado" : "Som desligado";
  });
}

const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
if (preferredDark) document.documentElement.dataset.theme = "dark";
themeToggle.setAttribute("aria-label", preferredDark ? "Ativar tema claro" : "Ativar tema escuro");
themeToggle.addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  themeToggle.setAttribute("aria-label", dark ? "Ativar tema claro" : "Ativar tema escuro");
});

createKeyboard();
