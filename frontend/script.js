const API_BASE = "http://localhost:5000/api";

// ---------------------------------------------------------------------------
// Auth guard
// ---------------------------------------------------------------------------
const currentUser = JSON.parse(localStorage.getItem("quizUser") || "null");
if (!currentUser) {
  window.location.href = "login.html";
}
document.getElementById("username-display").textContent = currentUser ? currentUser.username : "";

document.getElementById("logout-btn").addEventListener("click", () => {
  localStorage.removeItem("quizUser");
  localStorage.removeItem("quizGuest");
  window.location.href = "login.html";
});

// ---------------------------------------------------------------------------
// Elements
// ---------------------------------------------------------------------------
const setupPanel = document.getElementById("setup-panel");
const quizPanel = document.getElementById("quiz-panel");
const resultsPanel = document.getElementById("results-panel");
const flashcardPanel = document.getElementById("flashcard-panel");

const sourceText = document.getElementById("source-text");
const wordCountEl = document.getElementById("word-count");
const useSampleBtn = document.getElementById("use-sample-btn");
const generateBtn = document.getElementById("generate-btn");
const setupError = document.getElementById("setup-error");

const modeGroup = document.getElementById("mode-group");
const difficultyGroup = document.getElementById("difficulty-group");
const numQuestionsInput = document.getElementById("num-questions");
const numQuestionsVal = document.getElementById("num-questions-val");

let selectedMode = "mcq";
let selectedDifficulty = "medium";

// ---------------------------------------------------------------------------
// Setup panel interactions
// ---------------------------------------------------------------------------
sourceText.addEventListener("input", () => {
  const words = sourceText.value.trim().split(/\s+/).filter(Boolean);
  wordCountEl.textContent = sourceText.value.trim() ? words.length : 0;
});

useSampleBtn.addEventListener("click", async () => {
  try {
    const res = await fetch(`${API_BASE}/sample`);
    const data = await res.json();
    if (data.success) {
      sourceText.value = data.text;
      sourceText.dispatchEvent(new Event("input"));
    }
  } catch (err) {
    setupError.textContent = "Could not reach the backend. Is it running on port 5000?";
  }
});

modeGroup.querySelectorAll(".pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    modeGroup.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedMode = btn.dataset.mode;
  });
});

difficultyGroup.querySelectorAll(".pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    difficultyGroup.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedDifficulty = btn.dataset.difficulty;
  });
});

numQuestionsInput.addEventListener("input", () => {
  numQuestionsVal.textContent = numQuestionsInput.value;
});

// ---------------------------------------------------------------------------
// Quiz state
// ---------------------------------------------------------------------------
let quizQuestions = [];
let currentIndex = 0;
let userAnswers = []; // { question, userAnswer, correctAnswer, isCorrect }
let currentMode = "mcq";

generateBtn.addEventListener("click", async () => {
  setupError.textContent = "";
  const text = sourceText.value.trim();

  if (text.split(/\s+/).filter(Boolean).length < 20) {
    setupError.textContent = "Please enter at least 20 words of text.";
    return;
  }

  generateBtn.disabled = true;
  generateBtn.textContent = "Generating...";

  try {
    const res = await fetch(`${API_BASE}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        mode: selectedMode,
        difficulty: selectedDifficulty,
        num_questions: parseInt(numQuestionsInput.value, 10),
      }),
    });
    const data = await res.json();

    if (!data.success) {
      setupError.textContent = data.message || "Could not generate quiz.";
      return;
    }

    quizQuestions = data.questions;
    currentMode = selectedMode;
    currentIndex = 0;
    userAnswers = new Array(quizQuestions.length).fill(null);

    if (currentMode === "flashcard") {
      startFlashcards();
    } else {
      startQuiz();
    }
  } catch (err) {
    setupError.textContent = "Could not reach the backend. Is it running on port 5000?";
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = "Generate Quiz";
  }
});

// ---------------------------------------------------------------------------
// MCQ / Short Answer quiz flow
// ---------------------------------------------------------------------------
const questionContainer = document.getElementById("question-container");
const progressFill = document.getElementById("progress-fill");
const progressText = document.getElementById("quiz-progress-text");
const scoreLive = document.getElementById("quiz-score-live");
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const finishBtn = document.getElementById("finish-btn");

function startQuiz() {
  setupPanel.classList.add("hidden");
  resultsPanel.classList.add("hidden");
  flashcardPanel.classList.add("hidden");
  quizPanel.classList.remove("hidden");
  renderQuestion();
}

function renderQuestion() {
  const q = quizQuestions[currentIndex];
  const existing = userAnswers[currentIndex];

  progressFill.style.width = `${((currentIndex) / quizQuestions.length) * 100}%`;
  progressText.textContent = `Question ${currentIndex + 1} of ${quizQuestions.length}`;

  const answeredCount = userAnswers.filter((a) => a !== null).length;
  const correctCount = userAnswers.filter((a) => a && a.isCorrect).length;
  scoreLive.textContent = answeredCount ? `Score: ${correctCount}/${answeredCount}` : "";

  let html = `<p class="question-text">${escapeHtml(q.question)}</p>`;

  if (q.type === "mcq") {
    html += `<div class="options-list">`;
    q.options.forEach((opt, i) => {
      const letter = String.fromCharCode(65 + i);
      let cls = "option-item";
      if (existing) {
        if (opt === existing.correctAnswer) cls += " correct";
        else if (opt === existing.userAnswer) cls += " incorrect";
      }
      html += `<div class="${cls}" data-option="${escapeHtml(opt)}">
        <span class="option-letter">${letter}</span><span>${escapeHtml(opt)}</span>
      </div>`;
    });
    html += `</div>`;
    if (existing) {
      html += `<div class="answer-feedback ${existing.isCorrect ? "correct" : "incorrect"}">
        ${existing.isCorrect ? "Correct!" : `Not quite. Correct answer: ${escapeHtml(existing.correctAnswer)}`}
      </div>`;
    }
  } else if (q.type === "short_answer") {
    html += `<input type="text" class="short-answer-input" id="sa-input" placeholder="Type your answer..." ${existing ? "disabled" : ""} value="${existing ? escapeHtml(existing.userAnswer) : ""}" />`;
    if (!existing) {
      html += `<button class="primary-btn" id="sa-submit" style="margin-top:14px;">Submit Answer</button>`;
    } else {
      html += `<div class="answer-feedback ${existing.isCorrect ? "correct" : "incorrect"}">
        ${existing.isCorrect ? "Correct!" : `Not quite. Correct answer: ${escapeHtml(existing.correctAnswer)}`}
      </div>`;
    }
  }

  questionContainer.innerHTML = html;

  if (q.type === "mcq" && !existing) {
    questionContainer.querySelectorAll(".option-item").forEach((el) => {
      el.addEventListener("click", () => selectMcqAnswer(el.dataset.option));
    });
  }

  if (q.type === "short_answer" && !existing) {
    const submitBtn = document.getElementById("sa-submit");
    const input = document.getElementById("sa-input");
    submitBtn.addEventListener("click", () => submitShortAnswer(input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitShortAnswer(input.value);
    });
  }

  prevBtn.disabled = currentIndex === 0;
  const isLast = currentIndex === quizQuestions.length - 1;
  nextBtn.classList.toggle("hidden", isLast);
  finishBtn.classList.toggle("hidden", !isLast);
}

function selectMcqAnswer(option) {
  const q = quizQuestions[currentIndex];
  const isCorrect = option === q.answer;
  userAnswers[currentIndex] = {
    question: q.question,
    userAnswer: option,
    correctAnswer: q.answer,
    isCorrect,
  };
  renderQuestion();
}

function submitShortAnswer(value) {
  const q = quizQuestions[currentIndex];
  const trimmed = (value || "").trim();
  if (!trimmed) return;
  const isCorrect = trimmed.toLowerCase() === q.answer.toLowerCase();
  userAnswers[currentIndex] = {
    question: q.question,
    userAnswer: trimmed,
    correctAnswer: q.answer,
    isCorrect,
  };
  renderQuestion();
}

prevBtn.addEventListener("click", () => {
  if (currentIndex > 0) {
    currentIndex--;
    renderQuestion();
  }
});

nextBtn.addEventListener("click", () => {
  if (currentIndex < quizQuestions.length - 1) {
    currentIndex++;
    renderQuestion();
  }
});

finishBtn.addEventListener("click", () => {
  showResults();
});

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------
const scorePercentEl = document.getElementById("score-percent");
const resultsTitle = document.getElementById("results-title");
const resultsSub = document.getElementById("results-sub");
const reviewList = document.getElementById("review-list");
const scoreRing = document.getElementById("score-ring");

function showResults() {
  quizPanel.classList.add("hidden");
  flashcardPanel.classList.add("hidden");
  resultsPanel.classList.remove("hidden");

  const answered = userAnswers.filter((a) => a !== null);
  const correct = answered.filter((a) => a.isCorrect).length;
  const total = quizQuestions.length;
  const percent = total ? Math.round((correct / total) * 100) : 0;

  scoreRing.classList.remove("hidden");
  scorePercentEl.textContent = `${percent}%`;
  resultsTitle.textContent = percent >= 70 ? "Nice work!" : "Quiz complete!";
  resultsSub.textContent = `You got ${correct} out of ${total} questions correct.`;

  reviewList.innerHTML = quizQuestions
    .map((q, i) => {
      const a = userAnswers[i];
      const isCorrect = a ? a.isCorrect : false;
      const userAns = a ? a.userAnswer : "(skipped)";
      return `<div class="review-item ${a ? (isCorrect ? "correct" : "incorrect") : "incorrect"}">
        <div class="review-q">${i + 1}. ${escapeHtml(q.question)}</div>
        <div class="review-a">Your answer: <strong>${escapeHtml(userAns)}</strong> &nbsp;•&nbsp; Correct answer: <strong>${escapeHtml(q.answer)}</strong></div>
      </div>`;
    })
    .join("");

  saveToHistory({ mode: currentMode, difficulty: selectedDifficulty, total, correct, percent, date: new Date().toISOString() });
}

document.getElementById("retry-btn").addEventListener("click", () => {
  resultsPanel.classList.add("hidden");
  setupPanel.classList.remove("hidden");
});

document.getElementById("print-btn").addEventListener("click", () => window.print());

document.getElementById("export-json-btn").addEventListener("click", () => {
  const payload = {
    mode: currentMode,
    difficulty: selectedDifficulty,
    generatedAt: new Date().toISOString(),
    questions: quizQuestions,
    userAnswers,
  };
  downloadFile(`quiz-${Date.now()}.json`, JSON.stringify(payload, null, 2), "application/json");
});

document.getElementById("export-txt-btn").addEventListener("click", () => {
  let out = `Quiz Export (${currentMode}, ${selectedDifficulty})\n`;
  out += `Generated: ${new Date().toLocaleString()}\n\n`;
  quizQuestions.forEach((q, i) => {
    out += `${i + 1}. ${q.question}\n`;
    if (q.type === "mcq") out += `   Options: ${q.options.join(" | ")}\n`;
    out += `   Answer: ${q.answer}\n\n`;
  });
  downloadFile(`quiz-${Date.now()}.txt`, out, "text/plain");
});

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Flashcard flow
// ---------------------------------------------------------------------------
const flashcard = document.getElementById("flashcard");
const fcFrontText = document.getElementById("fc-front-text");
const fcBackText = document.getElementById("fc-back-text");
const fcProgressFill = document.getElementById("fc-progress-fill");
const fcProgressText = document.getElementById("fc-progress-text");
const fcPrevBtn = document.getElementById("fc-prev-btn");
const fcNextBtn = document.getElementById("fc-next-btn");
const fcFinishBtn = document.getElementById("fc-finish-btn");

function startFlashcards() {
  setupPanel.classList.add("hidden");
  resultsPanel.classList.add("hidden");
  flashcardPanel.classList.remove("hidden");
  renderFlashcard();
}

function renderFlashcard() {
  const card = quizQuestions[currentIndex];
  flashcard.classList.remove("flipped");
  fcFrontText.textContent = card.front;
  fcBackText.textContent = card.back;

  fcProgressFill.style.width = `${(currentIndex / quizQuestions.length) * 100}%`;
  fcProgressText.textContent = `Card ${currentIndex + 1} of ${quizQuestions.length}`;

  fcPrevBtn.disabled = currentIndex === 0;
  const isLast = currentIndex === quizQuestions.length - 1;
  fcNextBtn.classList.toggle("hidden", isLast);
  fcFinishBtn.classList.toggle("hidden", !isLast);
}

flashcard.addEventListener("click", () => flashcard.classList.toggle("flipped"));

fcPrevBtn.addEventListener("click", () => {
  if (currentIndex > 0) {
    currentIndex--;
    renderFlashcard();
  }
});

fcNextBtn.addEventListener("click", () => {
  if (currentIndex < quizQuestions.length - 1) {
    currentIndex++;
    renderFlashcard();
  }
});

fcFinishBtn.addEventListener("click", () => {
  flashcardPanel.classList.add("hidden");
  resultsPanel.classList.remove("hidden");
  scoreRing.classList.add("hidden");
  resultsTitle.textContent = "Flashcards reviewed!";
  resultsSub.textContent = `You went through ${quizQuestions.length} flashcards.`;
  reviewList.innerHTML = quizQuestions
    .map((c, i) => `<div class="review-item correct">
      <div class="review-q">${i + 1}. ${escapeHtml(c.front)}</div>
      <div class="review-a">Answer: <strong>${escapeHtml(c.back)}</strong></div>
    </div>`)
    .join("");

  saveToHistory({ mode: "flashcard", difficulty: selectedDifficulty, total: quizQuestions.length, correct: null, percent: null, date: new Date().toISOString() });
});

// ---------------------------------------------------------------------------
// History (localStorage)
// ---------------------------------------------------------------------------
const historyDrawer = document.getElementById("history-drawer");
const historyOverlay = document.getElementById("history-overlay");
const historyList = document.getElementById("history-list");

function saveToHistory(entry) {
  const history = JSON.parse(localStorage.getItem("quizHistory") || "[]");
  history.unshift(entry);
  localStorage.setItem("quizHistory", JSON.stringify(history.slice(0, 50)));
}

function renderHistory() {
  const history = JSON.parse(localStorage.getItem("quizHistory") || "[]");
  if (!history.length) {
    historyList.innerHTML = `<p class="history-empty">No quizzes yet. Generate one to see it here.</p>`;
    return;
  }
  historyList.innerHTML = history
    .map((h) => {
      const modeLabel = { mcq: "Multiple Choice", short_answer: "Short Answer", flashcard: "Flashcards" }[h.mode] || h.mode;
      const scoreLabel = h.percent !== null ? `${h.correct}/${h.total} (${h.percent}%)` : `${h.total} cards`;
      return `<div class="history-item">
        <div class="h-top"><span>${modeLabel}</span><span>${scoreLabel}</span></div>
        <div class="h-meta">${h.difficulty} · ${new Date(h.date).toLocaleString()}</div>
      </div>`;
    })
    .join("");
}

document.getElementById("history-btn").addEventListener("click", () => {
  renderHistory();
  historyDrawer.classList.add("open");
  historyOverlay.classList.remove("hidden");
});

document.getElementById("close-history-btn").addEventListener("click", closeHistory);
historyOverlay.addEventListener("click", closeHistory);

function closeHistory() {
  historyDrawer.classList.remove("open");
  historyOverlay.classList.add("hidden");
}

// ---------------------------------------------------------------------------
// Utils
// ---------------------------------------------------------------------------
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
