const API_BASE = "http://localhost:5000/api";

// ---------------------------------------------------------------------------
// Ambient particles
// ---------------------------------------------------------------------------
const particlesEl = document.getElementById("particles");
for (let i = 0; i < 24; i++) {
  const dot = document.createElement("span");
  dot.style.left = Math.random() * 100 + "%";
  dot.style.animationDelay = Math.random() * 14 + "s";
  dot.style.animationDuration = 10 + Math.random() * 10 + "s";
  particlesEl.appendChild(dot);
}

// ---------------------------------------------------------------------------
// Tab switching
// ---------------------------------------------------------------------------
const tabBtns = document.querySelectorAll(".tab-btn");
const forms = document.querySelectorAll(".auth-form");

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const target = btn.dataset.tab;
    forms.forEach((f) => f.classList.toggle("active", f.id === `${target}-form`));
    clearMessage();
  });
});

// ---------------------------------------------------------------------------
// Message box helper
// ---------------------------------------------------------------------------
const messageBox = document.getElementById("message-box");

function showMessage(text, type) {
  messageBox.textContent = text;
  messageBox.className = `message-box show ${type}`;
}

function clearMessage() {
  messageBox.className = "message-box";
  messageBox.textContent = "";
}

// ---------------------------------------------------------------------------
// Register
// ---------------------------------------------------------------------------
document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessage();

  const username = document.getElementById("register-username").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;
  const btn = e.target.querySelector(".submit-btn");

  btn.disabled = true;
  btn.querySelector("span").textContent = "Creating account...";

  try {
    const res = await fetch(`${API_BASE}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });
    const data = await res.json();

    if (data.success) {
      showMessage("Account created! Logging you in...", "success");
      localStorage.setItem("quizUser", JSON.stringify(data.user));
      setTimeout(() => (window.location.href = "index.html"), 900);
    } else {
      showMessage(data.message || "Registration failed", "error");
    }
  } catch (err) {
    showMessage("Could not reach the backend. Is it running on port 5000?", "error");
  } finally {
    btn.disabled = false;
    btn.querySelector("span").textContent = "Create Account";
  }
});

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessage();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const btn = e.target.querySelector(".submit-btn");

  btn.disabled = true;
  btn.querySelector("span").textContent = "Logging in...";

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (data.success) {
      showMessage("Welcome back!", "success");
      localStorage.setItem("quizUser", JSON.stringify(data.user));
      setTimeout(() => (window.location.href = "index.html"), 700);
    } else {
      showMessage(data.message || "Login failed", "error");
    }
  } catch (err) {
    showMessage("Could not reach the backend. Is it running on port 5000?", "error");
  } finally {
    btn.disabled = false;
    btn.querySelector("span").textContent = "Login";
  }
});

// ---------------------------------------------------------------------------
// Guest / sample content mode
// ---------------------------------------------------------------------------
document.getElementById("guest-btn").addEventListener("click", () => {
  localStorage.setItem("quizUser", JSON.stringify({ username: "Guest", email: "guest@local" }));
  localStorage.setItem("quizGuest", "true");
  window.location.href = "index.html";
});
