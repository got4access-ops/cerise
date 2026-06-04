// Admin dashboard logic. All API calls carry the saved token.
const token = localStorage.getItem("adminToken");
if (!token) location.href = "/portal.html";

const H = { "Content-Type": "application/json", "X-Admin-Token": token };
const $ = (id) => document.getElementById(id);

async function api(path, body) {
  const r = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: H,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) { localStorage.removeItem("adminToken"); location.href = "/portal.html"; return null; }
  return r.json();
}

function fmtAge(s) {
  if (s < 60) return s + "s ago";
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  return Math.floor(s / 3600) + "h ago";
}
function fmtTime(t) {
  const d = new Date(t);
  return d.toLocaleTimeString();
}
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

let logFilter = "";

async function refresh() {
  const s = await api("/api/admin/state");
  if (!s) return;

  $("who").textContent = "signed in as " + s.me;

  // Branding fields — only fill when not being edited, so typing isn't clobbered.
  const cfg = s.config || {};
  if (document.activeElement !== $("b-name")) $("b-name").value = cfg.wordmark || "";
  if (document.activeElement !== $("b-tag")) $("b-tag").value = cfg.tagline || "";

  // Power
  $("power-state").textContent = s.siteEnabled ? "ONLINE" : "OFFLINE";
  $("power-state").className = "badge " + (s.siteEnabled ? "ok" : "bad");

  // Active IPs
  $("active-count").textContent = s.active.length;
  $("active-list").innerHTML = s.active.length
    ? s.active.map((a) => `
        <div class="row">
          <div><b>${esc(a.ip)}</b><span class="muted"> · ${a.count} hits · ${fmtAge(a.secsAgo)}</span></div>
          <button class="mini danger" data-ban="${esc(a.ip)}">Kick</button>
        </div>`).join("")
    : `<div class="muted empty">No one active right now.</div>`;

  // Bans
  $("ban-count").textContent = s.bans.length;
  $("ban-list").innerHTML = s.bans.length
    ? s.bans.map((ip) => `
        <div class="row">
          <div><b>${esc(ip)}</b></div>
          <button class="mini" data-unban="${esc(ip)}">Unban</button>
        </div>`).join("")
    : `<div class="muted empty">No bans.</div>`;

  // Users
  $("user-count").textContent = s.users.length;
  $("user-list").innerHTML = s.users.map((u) => `
      <div class="row">
        <div><b>${esc(u.username)}</b> <span class="pill ${u.role}">${u.role}</span></div>
        ${u.username === s.me ? `<span class="muted">you</span>` : `<button class="mini danger" data-rmuser="${esc(u.username)}">Remove</button>`}
      </div>`).join("");

  // Logs
  const rows = s.logs.filter((l) => {
    if (!logFilter) return true;
    const q = logFilter.toLowerCase();
    return l.ip.toLowerCase().includes(q) || l.url.toLowerCase().includes(q);
  });
  $("log-rows").innerHTML = rows.length
    ? rows.map((l) => `
        <tr>
          <td class="t">${fmtTime(l.time)}</td>
          <td class="ip">${esc(l.ip)}</td>
          <td class="u" title="${esc(l.url)}">${esc(l.url)}</td>
        </tr>`).join("")
    : `<tr><td colspan="3" class="muted empty">No activity logged yet.</td></tr>`;
}

// Event delegation for dynamic buttons
document.addEventListener("click", async (e) => {
  const ban = e.target.closest("[data-ban]");
  const unban = e.target.closest("[data-unban]");
  const rm = e.target.closest("[data-rmuser]");
  if (ban) { await api("/api/admin/ban", { ip: ban.dataset.ban }); refresh(); }
  if (unban) { await api("/api/admin/unban", { ip: unban.dataset.unban }); refresh(); }
  if (rm && confirm("Remove user " + rm.dataset.rmuser + "?")) { await api("/api/admin/users/remove", { username: rm.dataset.rmuser }); refresh(); }
});

$("btn-on").addEventListener("click", async () => { await api("/api/admin/toggle", { enabled: true }); refresh(); });
$("btn-off").addEventListener("click", async () => {
  if (confirm("Take the ENTIRE site offline for everyone?")) { await api("/api/admin/toggle", { enabled: false }); refresh(); }
});

$("ban-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const ip = $("ban-ip").value.trim();
  if (ip) { await api("/api/admin/ban", { ip }); $("ban-ip").value = ""; refresh(); }
});

$("user-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await api("/api/admin/users/add", {
    username: $("nu-name").value.trim(),
    password: $("nu-pass").value,
    role: $("nu-role").value,
  });
  if (res && res.error) return alert(res.error);
  $("nu-name").value = ""; $("nu-pass").value = "";
  refresh();
});

$("brand-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await api("/api/admin/config", { wordmark: $("b-name").value, tagline: $("b-tag").value });
  const btn = e.submitter || document.querySelector("#brand-form .btn-primary");
  if (btn) { const o = btn.textContent; btn.textContent = "Saved!"; setTimeout(() => (btn.textContent = o), 1200); }
});

$("clear-logs").addEventListener("click", async () => {
  if (confirm("Clear the activity log?")) { await api("/api/admin/clearlogs"); refresh(); }
});

$("log-filter").addEventListener("input", (e) => { logFilter = e.target.value; refresh(); });

$("logout").addEventListener("click", () => { localStorage.removeItem("adminToken"); location.href = "/portal.html"; });

refresh();
setInterval(refresh, 3000);
