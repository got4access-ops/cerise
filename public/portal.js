// ── Branding ───────────────────────────────────────────────────────
const b = window.BRAND || { name: "Cerise", tagline: "winter portal" };
document.getElementById("wordmark").textContent = b.name;
document.getElementById("subtitle").textContent = b.portalTagline || "winter portal";
applySavedCloak();

// Admin-set branding overrides the defaults (set in the admin panel).
fetch("/api/config").then((r) => r.json()).then((c) => {
  if (c && c.wordmark) document.getElementById("wordmark").textContent = c.wordmark;
  if (c && c.tagline) document.getElementById("subtitle").textContent = c.tagline;
}).catch(() => {});

// ── Live clock ─────────────────────────────────────────────────────
const clockEl = document.getElementById("clock");
const dateEl = document.getElementById("datefield");
function tick() {
  const d = new Date();
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  clockEl.textContent = `${h}:${m} ${ampm}`;
  dateEl.textContent = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}
tick();
setInterval(tick, 1000);

// ── Pointer (shared by snow + glow + parallax) ─────────────────────
const pointer = { x: -9999, y: -9999, active: false };
addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; });
addEventListener("pointerout", () => { pointer.active = false; });

// ── Falling snow (drifts + dodges your cursor) ─────────────────────
(function snow() {
  const canvas = document.getElementById("snow");
  const ctx = canvas.getContext("2d");
  let flakes = [];
  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const count = Math.floor((innerWidth * innerHeight) / 14000);
    flakes = Array.from({ length: count }, () => spawn(true));
  }
  function spawn(initial) {
    return {
      x: Math.random() * canvas.width,
      y: initial ? Math.random() * canvas.height : -10,
      r: Math.random() * 2.6 + 0.8,        // size
      sp: Math.random() * 0.7 + 0.35,      // fall speed
      sway: Math.random() * 0.8 + 0.2,     // drift amount
      ph: Math.random() * Math.PI * 2,     // sway phase
      op: Math.random() * 0.5 + 0.35,      // opacity
    };
  }
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const R = 120, R2 = R * R;
    for (const f of flakes) {
      f.y += f.sp;
      f.ph += 0.01;
      f.x += Math.sin(f.ph) * f.sway;
      // Repel from the cursor.
      if (pointer.active) {
        const dx = f.x - pointer.x, dy = f.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) {
          const force = (1 - Math.sqrt(d2) / R) * 4;
          const inv = 1 / Math.sqrt(d2);
          f.x += dx * inv * force;
          f.y += dy * inv * force;
        }
      }
      if (f.y > canvas.height + 6) Object.assign(f, spawn(false));
      if (f.x < -10) f.x = canvas.width + 10;
      if (f.x > canvas.width + 10) f.x = -10;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(225,238,255,${f.op})`;
      ctx.shadowColor = "rgba(143,216,255,0.7)";
      ctx.shadowBlur = 6;
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    requestAnimationFrame(draw);
  }
  addEventListener("resize", resize);
  resize();
  draw();
})();

// ── Ultraviolet service worker ─────────────────────────────────────
const swReady = navigator.serviceWorker
  ? navigator.serviceWorker.register("/uv/sw.js", { scope: __uv$config.prefix })
  : Promise.reject(new Error("Service workers unavailable"));

// ── bare-mux transport ─────────────────────────────────────────────
const baremux = new BareMux.BareMuxConnection("/baremux/worker.js");
async function ensureTransport() {
  const current = await baremux.getTransport();
  if (!current) await baremux.setTransport("/baremod/index.mjs", [location.origin + "/bare/"]);
}

function toUrl(value) {
  const v = value.trim();
  if (!v) return null;
  const looksLikeUrl = /^https?:\/\//i.test(v) || /^[^\s.]+\.[^\s]{2,}$/.test(v);
  if (looksLikeUrl) return /^https?:\/\//i.test(v) ? v : "https://" + v;
  return "https://duckduckgo.com/?q=" + encodeURIComponent(v);
}

// ── Proxy viewer ───────────────────────────────────────────────────
const viewer = document.getElementById("viewer");
const view = document.getElementById("view");
const url2 = document.getElementById("url2");

function logVisit(url) {
  try {
    fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
      keepalive: true,
    });
  } catch {}
}

async function go(target) {
  if (!target) return;
  logVisit(target);
  url2.value = target;
  viewer.classList.add("show");
  try {
    await swReady;
    await ensureTransport();
    view.src = __uv$config.prefix + __uv$config.encodeUrl(target);
  } catch (err) {
    alert("Could not start the proxy: " + err.message);
  }
}

document.getElementById("form").addEventListener("submit", (e) => {
  e.preventDefault();
  go(toUrl(document.getElementById("url").value));
});
document.getElementById("form2").addEventListener("submit", (e) => {
  e.preventDefault();
  go(toUrl(url2.value));
});
// ── Icons (favicon over a gradient-letter fallback) ────────────────
const GRADS = [
  ["#ff3e6c", "#c41d4b"], ["#8fd8ff", "#3b6fff"], ["#7c5aff", "#3b2fb0"],
  ["#46e6a0", "#1f9e6b"], ["#ffb347", "#ff6a3d"], ["#ff7aa0", "#ff3e6c"],
];
function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } }

// Known brands → transparent Simple-Icons logo [host-suffix, slug, hex]. Specific subdomains first.
const BRANDS = [
  ["mail.google.com", "gmail", "EA4335"], ["music.youtube.com", "youtubemusic", "FF0000"],
  ["drive.google.com", "googledrive", "4285F4"], ["google.com", "google", "FFFFFF"],
  ["youtube.com", "youtube", "FF0000"], ["github.com", "github", "FFFFFF"],
  ["discord.com", "discord", "5865F2"], ["spotify.com", "spotify", "1DB954"],
  ["reddit.com", "reddit", "FF4500"], ["wikipedia.org", "wikipedia", "FFFFFF"],
  ["x.com", "x", "FFFFFF"], ["twitter.com", "x", "FFFFFF"], ["instagram.com", "instagram", "E4405F"],
  ["tiktok.com", "tiktok", "FFFFFF"], ["twitch.tv", "twitch", "9146FF"],
  ["dailymotion.com", "dailymotion", "FFFFFF"], ["vimeo.com", "vimeo", "1AB7EA"],
  ["soundcloud.com", "soundcloud", "FF5500"], ["lichess.org", "lichess", "FFFFFF"],
];
function brandLogo(host) {
  for (const [k, slug, color] of BRANDS) if (host === k || host.endsWith("." + k) || host.endsWith(k)) return { slug, color };
  return null;
}
function thumb(url, name, i) {
  const [a, b] = GRADS[i % GRADS.length];
  const letter = (name || "?").charAt(0).toUpperCase();
  const host = hostOf(url);
  const brand = host ? brandLogo(host) : null;
  const cls = brand ? "logo" : "";
  const src = brand
    ? `https://cdn.simpleicons.org/${brand.slug}/${brand.color}`
    : host ? `https://icons.duckduckgo.com/ip3/${host}.ico` : "";
  // onload → mark the thumb so the gradient letter is hidden; onerror → keep the letter.
  const img = src
    ? `<img class="${cls}" src="${src}" alt="" loading="lazy" onload="this.closest('.thumb').classList.add('has-icon')" onerror="this.remove()">`
    : "";
  return `<span class="thumb"><span class="letter" style="background:linear-gradient(160deg,${a},${b})">${letter}</span>${img}</span>`;
}

// ── Home quick-links ───────────────────────────────────────────────
const tilesEl = document.getElementById("tiles");
tilesEl.innerHTML = (window.QUICKLINKS || []).map((q, i) =>
  `<button class="tile" data-url="${q.url}">${thumb(q.url, q.name, i)}${q.name}</button>`
).join("");
tilesEl.addEventListener("click", (e) => {
  const t = e.target.closest("[data-url]");
  if (t) go(t.dataset.url);
});

// ── Tabs / views (Home, Games, Apps, Watch, Music) ─────────────────
const home = document.getElementById("home");
const catalog = document.getElementById("catalog");
const catGrid = document.getElementById("cat-grid");
const catTitle = document.getElementById("cat-title");
const catSub = document.getElementById("cat-sub");

function closeViewer() {
  viewer.classList.remove("show");
  if (view.src && view.src !== "about:blank") view.src = "about:blank";
}

function showCat(cat) {
  // Switching tabs always leaves any open site.
  closeViewer();
  document.querySelectorAll(".dock-btn[data-cat]").forEach((b) => b.classList.toggle("active", b.dataset.cat === cat));

  const isHome = cat === "home";
  const isGrid = !isHome;

  home.style.display = isHome ? "flex" : "none";
  catalog.classList.toggle("show", isGrid);

  if (!isGrid) return;
  const data = (window.CATALOG || {})[cat];
  if (!data) return;
  catTitle.textContent = data.title;
  catSub.textContent = data.sub || "";
  catGrid.innerHTML = data.items.map((it, i) =>
    `<button class="game" data-url="${it.url}">${thumb(it.url, it.name, i)}<span class="gname">${it.name}</span></button>`
  ).join("");
}
document.querySelectorAll(".dock-btn[data-cat]").forEach((b) =>
  b.addEventListener("click", () => showCat(b.dataset.cat))
);
catGrid.addEventListener("click", (e) => {
  const g = e.target.closest("[data-url]");
  if (g) go(g.dataset.url);
});

// Returning from a proxied site lands back on the current tab (not stuck).
document.getElementById("back").addEventListener("click", closeViewer);
document.getElementById("reload").addEventListener("click", () => view.contentWindow.location.reload());

// ── Settings + cloak ───────────────────────────────────────────────
const settings = document.getElementById("settings");
const select = document.getElementById("cloak-select");
for (const [key, c] of Object.entries(window.CLOAKS)) {
  const opt = document.createElement("option");
  opt.value = key;
  opt.textContent = c.label;
  select.appendChild(opt);
}
select.value = localStorage.getItem("cloak") || "none";
select.addEventListener("change", () => {
  setCloak(select.value);
  if (select.value === "none") location.reload();
});
document.getElementById("open-settings").addEventListener("click", () => settings.classList.add("show"));
document.getElementById("close-settings").addEventListener("click", () => settings.classList.remove("show"));
settings.addEventListener("click", (e) => { if (e.target === settings) settings.classList.remove("show"); });
document.getElementById("aboutblank").addEventListener("click", () => openInAboutBlank());

// ── Admin login ────────────────────────────────────────────────────
const adminLogin = document.getElementById("admin-login");
const adminError = document.getElementById("admin-error");
document.getElementById("open-admin").addEventListener("click", () => {
  // Already logged in? go straight to the dashboard.
  if (localStorage.getItem("adminToken")) { location.href = "/admin.html"; return; }
  adminError.textContent = "";
  adminLogin.classList.add("show");
  document.getElementById("admin-user").focus();
});
document.getElementById("admin-cancel").addEventListener("click", () => adminLogin.classList.remove("show"));
adminLogin.addEventListener("click", (e) => { if (e.target === adminLogin) adminLogin.classList.remove("show"); });
document.getElementById("admin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  adminError.textContent = "";
  try {
    const r = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: document.getElementById("admin-user").value,
        password: document.getElementById("admin-pass").value,
      }),
    });
    if (!r.ok) { adminError.textContent = "Incorrect username or password."; return; }
    const data = await r.json();
    localStorage.setItem("adminToken", data.token);
    location.href = "/admin.html";
  } catch {
    adminError.textContent = "Network error. Try again.";
  }
});

// ── Panic ──────────────────────────────────────────────────────────
document.getElementById("panic").addEventListener("click", () => location.replace("https://classroom.google.com"));
addEventListener("keydown", (e) => { if (e.key === "`") location.replace("https://classroom.google.com"); });

// ── Cursor glow (eases toward the pointer for a smooth, clean follow) ─
const glow = document.getElementById("cursor-glow");
let gx = innerWidth / 2, gy = innerHeight / 2;
(function frame() {
  gx += (pointer.x - gx) * 0.16;
  gy += (pointer.y - gy) * 0.16;
  glow.style.transform = `translate(${gx}px, ${gy}px)`;
  glow.style.opacity = pointer.active ? "1" : "0";
  requestAnimationFrame(frame);
})();

// ── Movable dock (drag the grip → snaps to nearest edge) ───────────
const dock = document.getElementById("dock");
const grip = document.getElementById("dock-grip");
const EDGES = ["edge-top", "edge-bottom", "edge-left", "edge-right"];
function applyEdge(edge) {
  EDGES.forEach((e) => dock.classList.toggle(e, e === edge));
  dock.style.left = dock.style.top = dock.style.right = dock.style.bottom = dock.style.transform = "";
  localStorage.setItem("dockEdge", edge);
}
applyEdge(localStorage.getItem("dockEdge") || "edge-bottom");

let dragging = false, grabX = 0, grabY = 0;
grip.addEventListener("pointerdown", (e) => {
  dragging = true;
  grip.setPointerCapture(e.pointerId);
  // Remember where on the dock you grabbed, so it stays under the cursor.
  const r = dock.getBoundingClientRect();
  grabX = e.clientX - r.left;
  grabY = e.clientY - r.top;
  dock.classList.add("dragging");
});
grip.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  EDGES.forEach((x) => dock.classList.remove(x));
  const w = dock.offsetWidth, h = dock.offsetHeight;
  const x = Math.max(4, Math.min(innerWidth - w - 4, e.clientX - grabX));
  const y = Math.max(4, Math.min(innerHeight - h - 4, e.clientY - grabY));
  dock.style.left = x + "px"; dock.style.top = y + "px";
  dock.style.right = "auto"; dock.style.bottom = "auto"; dock.style.transform = "none";
});
grip.addEventListener("pointerup", () => {
  if (!dragging) return;
  dragging = false;
  dock.classList.remove("dragging");
  // Snap to whichever edge the dock's center is closest to.
  const r = dock.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const dl = cx, dr = innerWidth - cx, dt = cy, db = innerHeight - cy;
  const min = Math.min(dl, dr, dt, db);
  const edge = min === dt ? "edge-top" : min === db ? "edge-bottom" : min === dl ? "edge-left" : "edge-right";
  applyEdge(edge);
});
