const displayEl = document.getElementById("display");
const expressionEl = document.getElementById("expression");
const statusEl = document.getElementById("status-message");
const keypad = document.querySelector(".keypad");
const themeToggleBtn = document.getElementById("theme-toggle");
const soundToggleBtn = document.getElementById("sound-toggle");
const numeralToggleBtn = document.getElementById("numeral-toggle");
const historyToggleBtn = document.getElementById("history-toggle");
const historyPanel = document.getElementById("history-panel");
const historyListEl = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history");
const numberButtons = document.querySelectorAll("[data-number]");

const STORAGE_KEYS = {
  history: "pashto_calc_history",
  usePashtoDigits: "pashto_calc_digits",
  theme: "pashto_calc_theme",
  sound: "pashto_calc_sound",
};

const pashtoDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

const operatorSymbols = {
  "+": "+",
  "-": "−",
  "*": "×",
  "/": "÷",
};

let audioCtx = null;

const state = {
  currentInput: "0",
  previousInput: "",
  operator: null,
  justCalculated: false,
  usePashtoDigits: localStorage.getItem(STORAGE_KEYS.usePashtoDigits) === "true",
  theme: localStorage.getItem(STORAGE_KEYS.theme) === "light" ? "light" : "dark",
  soundEnabled: localStorage.getItem(STORAGE_KEYS.sound) !== "false",
  history: loadHistory(),
};

function loadHistory() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.history);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
}

function formatNumber(num) {
  if (!Number.isFinite(num)) return "0";
  return Number.isInteger(num)
    ? num.toString()
    : parseFloat(num.toFixed(10)).toString();
}

function formatDigits(value) {
  const str = String(value);
  if (!state.usePashtoDigits) return str;
  return str.replace(/\d/g, (digit) => pashtoDigits[Number(digit)]);
}

function playFeedback() {
  if (navigator.vibrate) {
    navigator.vibrate(12);
  }

  if (!state.soundEnabled) return;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.045);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

function applyTheme() {
  const isLight = state.theme === "light";
  document.body.classList.toggle("light-theme", isLight);
  themeToggleBtn.textContent = isLight ? "تور" : "روښانه";
}

function applySoundUI() {
  soundToggleBtn.textContent = state.soundEnabled ? "غږ: هو" : "غږ: نه";
  soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
}

function updateKeypadDigits() {
  numberButtons.forEach((btn) => {
    const raw = btn.dataset.number;
    btn.textContent = raw === "." ? "." : formatDigits(raw);
  });
  numeralToggleBtn.textContent = state.usePashtoDigits ? "123" : "۱۲۳";
}

function updateDisplay() {
  displayEl.textContent = formatDigits(state.currentInput);

  if (state.previousInput && state.operator) {
    expressionEl.textContent = `${formatDigits(state.previousInput)} ${operatorSymbols[state.operator]}`;
  } else {
    expressionEl.textContent = "";
  }
}

function renderHistory() {
  historyListEl.innerHTML = "";

  if (state.history.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "history-empty";
    emptyItem.textContent = "تر اوسه کوم حساب نه دی شوی";
    historyListEl.appendChild(emptyItem);
    return;
  }

  state.history.forEach((entry) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-item";
    btn.setAttribute("aria-label", `${entry.expression} = ${entry.result}`);

    const exprSpan = document.createElement("span");
    exprSpan.textContent = `${formatDigits(entry.expression)} =`;

    const resSpan = document.createElement("span");
    resSpan.className = "history-item-result";
    resSpan.textContent = formatDigits(entry.result);

    btn.appendChild(exprSpan);
    btn.appendChild(resSpan);
    btn.addEventListener("click", () => {
      playFeedback();
      state.currentInput = entry.result;
      state.previousInput = "";
      state.operator = null;
      state.justCalculated = true;
      setStatus("له تاریخچې راواخیستل شو");
      updateDisplay();
    });

    li.appendChild(btn);
    historyListEl.appendChild(li);
  });
}

function addToHistory(expression, result) {
  state.history.unshift({ expression, result });
  if (state.history.length > 20) {
    state.history.pop();
  }
  saveHistory();
  renderHistory();
}

function appendNumber(num) {
  if (state.justCalculated) {
    state.currentInput = num === "." ? "0." : num;
    state.justCalculated = false;
    setStatus("شمېرنه روانه ده");
    updateDisplay();
    return;
  }

  if (num === "." && state.currentInput.includes(".")) {
    return;
  }

  if (state.currentInput === "0" && num !== ".") {
    state.currentInput = num;
  } else {
    state.currentInput += num;
  }

  setStatus("شمېرنه روانه ده");
  updateDisplay();
}

function chooseOperator(op) {
  if (state.operator && !state.justCalculated && state.previousInput !== "") {
    calculate();
  }

  state.previousInput = state.currentInput;
  state.operator = op;
  state.currentInput = "0";
  state.justCalculated = false;
  setStatus("بل عدد ولیکه");
  updateDisplay();
}

function toggleSign() {
  if (state.currentInput === "0") return;

  state.currentInput = state.currentInput.startsWith("-")
    ? state.currentInput.slice(1)
    : `-${state.currentInput}`;

  setStatus("علامه بدله شوه");
  updateDisplay();
}

function squareRoot() {
  const value = parseFloat(state.currentInput);
  if (Number.isNaN(value)) return;

  if (value < 0) {
    setStatus("د منفي عدد جذر نه شي اخیستل کېږي", true);
    return;
  }

  const root = Math.sqrt(value);
  const formatted = formatNumber(root);
  const rawExpr = `√(${state.currentInput})`;

  expressionEl.textContent = `${formatDigits(rawExpr)} =`;
  addToHistory(rawExpr, formatted);

  state.currentInput = formatted;
  state.previousInput = "";
  state.operator = null;
  state.justCalculated = true;
  setStatus("جذر محاسبه شو");
  displayEl.textContent = formatDigits(state.currentInput);
}

function calculate() {
  if (!state.operator || state.previousInput === "") {
    return;
  }

  const prev = parseFloat(state.previousInput);
  const curr = parseFloat(state.currentInput);

  if (Number.isNaN(prev) || Number.isNaN(curr)) {
    return;
  }

  let result;

  switch (state.operator) {
    case "+":
      result = prev + curr;
      break;
    case "-":
      result = prev - curr;
      break;
    case "*":
      result = prev * curr;
      break;
    case "/":
      if (curr === 0) {
        state.currentInput = "0";
        state.previousInput = "";
        state.operator = null;
        state.justCalculated = true;
        setStatus("په صفر نه وېشل کېږي", true);
        updateDisplay();
        return;
      }
      result = prev / curr;
      break;
    default:
      return;
  }

  const formatted = formatNumber(result);
  const rawExpr = `${state.previousInput} ${operatorSymbols[state.operator]} ${state.currentInput}`;
  expressionEl.textContent = `${formatDigits(rawExpr)} =`;
  addToHistory(rawExpr, formatted);

  state.currentInput = formatted;
  state.previousInput = "";
  state.operator = null;
  state.justCalculated = true;
  setStatus("پایله چمتو ده");
  displayEl.textContent = formatDigits(state.currentInput);
}

function clearAll() {
  state.currentInput = "0";
  state.previousInput = "";
  state.operator = null;
  state.justCalculated = false;
  setStatus("ټول پاک شول");
  updateDisplay();
}

function deleteLast() {
  if (state.justCalculated) {
    clearAll();
    return;
  }

  if (state.currentInput.length <= 1 || (state.currentInput.length === 2 && state.currentInput.startsWith("-"))) {
    state.currentInput = "0";
  } else {
    state.currentInput = state.currentInput.slice(0, -1);
  }

  setStatus("چمتو دی");
  updateDisplay();
}

keypad.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  playFeedback();

  const { number, operator, action } = button.dataset;

  if (number !== undefined) {
    appendNumber(number);
  } else if (operator) {
    chooseOperator(operator);
  } else if (action === "equals") {
    calculate();
  } else if (action === "clear") {
    clearAll();
  } else if (action === "delete") {
    deleteLast();
  } else if (action === "sign") {
    toggleSign();
  } else if (action === "sqrt") {
    squareRoot();
  }
});

themeToggleBtn.addEventListener("click", () => {
  playFeedback();
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE_KEYS.theme, state.theme);
  applyTheme();
  setStatus(state.theme === "light" ? "روښانه حالت فعال شو" : "تور حالت فعال شو");
});

soundToggleBtn.addEventListener("click", () => {
  state.soundEnabled = !state.soundEnabled;
  localStorage.setItem(STORAGE_KEYS.sound, String(state.soundEnabled));
  applySoundUI();
  playFeedback();
  setStatus(state.soundEnabled ? "غږ فعال شو" : "غږ بند شو");
});

numeralToggleBtn.addEventListener("click", () => {
  playFeedback();
  state.usePashtoDigits = !state.usePashtoDigits;
  localStorage.setItem(STORAGE_KEYS.usePashtoDigits, String(state.usePashtoDigits));
  updateKeypadDigits();
  updateDisplay();
  renderHistory();
  setStatus(state.usePashtoDigits ? "پښتو عددونه فعال شول" : "انګلیسي عددونه فعال شول");
});

historyToggleBtn.addEventListener("click", () => {
  playFeedback();
  const isHidden = historyPanel.hasAttribute("hidden");
  if (isHidden) {
    historyPanel.removeAttribute("hidden");
    historyToggleBtn.setAttribute("aria-expanded", "true");
  } else {
    historyPanel.setAttribute("hidden", "");
    historyToggleBtn.setAttribute("aria-expanded", "false");
  }
});

clearHistoryBtn.addEventListener("click", () => {
  playFeedback();
  state.history = [];
  saveHistory();
  renderHistory();
  setStatus("تاریخچه پاکه شوه");
});

window.addEventListener("keydown", (event) => {
  const key = event.key;

  if ((key >= "0" && key <= "9") || key === ".") {
    playFeedback();
    appendNumber(key);
  } else if (["+", "-", "*", "/"].includes(key)) {
    playFeedback();
    chooseOperator(key);
  } else if (key === "Enter" || key === "=") {
    event.preventDefault();
    playFeedback();
    calculate();
  } else if (key === "Backspace") {
    playFeedback();
    deleteLast();
  } else if (key === "Escape") {
    playFeedback();
    clearAll();
  }
});

applyTheme();
applySoundUI();
updateKeypadDigits();
updateDisplay();
renderHistory();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Service worker requires HTTPS or localhost
    });
  });
}