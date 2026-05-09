const modes = {
  focus: {
    label: "作業",
    status: "集中しましょう",
    next: "short",
    inputId: "focusInput",
  },
  short: {
    label: "短い休憩",
    status: "少し休みましょう",
    next: "focus",
    inputId: "shortInput",
  },
  long: {
    label: "長い休憩",
    status: "しっかり回復しましょう",
    next: "focus",
    inputId: "longInput",
  },
};

const ringCircumference = 666;
const longBreakEvery = 4;

let mode = "focus";
let isRunning = false;
let intervalId = null;
let remainingSeconds = minutesFor(mode) * 60;
let totalSeconds = remainingSeconds;
let completedFocusSessions = 0;
let soundEnabled = true;

const timeDisplay = document.querySelector("#timeDisplay");
const statusText = document.querySelector("#statusText");
const sessionCount = document.querySelector("#sessionCount");
const startButton = document.querySelector("#startButton");
const resetButton = document.querySelector("#resetButton");
const skipButton = document.querySelector("#skipButton");
const soundButton = document.querySelector("#soundButton");
const progressRing = document.querySelector(".ring-progress");
const timerShell = document.querySelector(".timer-shell");
const modeButtons = [...document.querySelectorAll(".mode-button")];
const durationInputs = [...document.querySelectorAll('input[type="number"]')];
const autoStartBreaks = document.querySelector("#autoStartBreaks");
const autoStartFocus = document.querySelector("#autoStartFocus");

function minutesFor(targetMode) {
  const input = document.querySelector(`#${modes[targetMode].inputId}`);
  return clamp(Number(input.value) || 1, Number(input.min), Number(input.max));
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

function updateDisplay() {
  timeDisplay.textContent = formatTime(remainingSeconds);
  timeDisplay.dateTime = `PT${remainingSeconds}S`;
  statusText.textContent = isRunning ? `${modes[mode].label}中` : modes[mode].status;
  sessionCount.textContent = `完了セッション ${completedFocusSessions}`;
  startButton.textContent = isRunning ? "一時停止" : "開始";
  timerShell.dataset.mode = mode;
  timerShell.dataset.state = isRunning ? "running" : "idle";

  const elapsedRatio = totalSeconds === 0 ? 0 : 1 - remainingSeconds / totalSeconds;
  progressRing.style.strokeDashoffset = String(ringCircumference * elapsedRatio);

  modeButtons.forEach((button) => {
    const isActive = button.dataset.mode === mode;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });
}

function setMode(nextMode, shouldStart = false) {
  stopTimer();
  mode = nextMode;
  totalSeconds = minutesFor(mode) * 60;
  remainingSeconds = totalSeconds;
  updateDisplay();

  if (shouldStart) {
    startTimer();
  }
}

function startTimer() {
  if (isRunning) {
    stopTimer();
    updateDisplay();
    return;
  }

  isRunning = true;
  intervalId = window.setInterval(tick, 1000);
  updateDisplay();
}

function stopTimer() {
  isRunning = false;
  if (intervalId !== null) {
    window.clearInterval(intervalId);
    intervalId = null;
  }
}

function tick() {
  remainingSeconds -= 1;

  if (remainingSeconds <= 0) {
    finishMode();
    return;
  }

  updateDisplay();
}

function finishMode() {
  stopTimer();

  if (mode === "focus") {
    completedFocusSessions += 1;
  }

  playChime();
  const nextMode = nextModeAfterFinish();
  const shouldAutoStart = mode === "focus" ? autoStartBreaks.checked : autoStartFocus.checked;
  setMode(nextMode, shouldAutoStart);
}

function nextModeAfterFinish() {
  if (mode !== "focus") {
    return "focus";
  }

  return completedFocusSessions > 0 && completedFocusSessions % longBreakEvery === 0 ? "long" : "short";
}

function resetTimer() {
  setMode(mode);
}

function skipMode() {
  const nextMode = mode === "focus" ? nextModeAfterFinish() : modes[mode].next;
  setMode(nextMode);
}

function playChime() {
  if (!soundEnabled) {
    return;
  }

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    return;
  }

  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(720, context.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(520, context.currentTime + 0.18);
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.22, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.36);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.38);
}

startButton.addEventListener("click", startTimer);
resetButton.addEventListener("click", resetTimer);
skipButton.addEventListener("click", skipMode);

soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundButton.textContent = soundEnabled ? "通知音 ON" : "通知音 OFF";
  soundButton.setAttribute("aria-pressed", String(soundEnabled));
});

modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});

durationInputs.forEach((input) => {
  input.addEventListener("change", () => {
    input.value = clamp(Number(input.value) || Number(input.min), Number(input.min), Number(input.max));
    if (!isRunning && input.id === modes[mode].inputId) {
      resetTimer();
    }
  });
});

updateDisplay();
