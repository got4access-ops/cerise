import express from "express";
import crypto from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// ── Persistent store (users / bans / kill-switch) ──────────────────
export function createAdmin(dataDir) {
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
  const storePath = join(dataDir, "store.json");

  function hashPw(pw, salt) {
    salt = salt || crypto.randomBytes(16).toString("hex");
    const h = crypto.scryptSync(pw, salt, 32).toString("hex");
    return `${salt}:${h}`;
  }
  function verifyPw(pw, stored) {
    try {
      const [salt, h] = stored.split(":");
      const a = Buffer.from(h, "hex");
      const b = crypto.scryptSync(pw, salt, 32);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  let store;
  if (existsSync(storePath)) {
    store = JSON.parse(readFileSync(storePath, "utf8"));
  } else {
    store = {
      users: [{ username: "admin", pass: hashPw("kirikiri"), role: "admin" }],
      bans: [],
      siteEnabled: true,
      config: { wordmark: "", tagline: "" },
    };
    writeFileSync(storePath, JSON.stringify(store, null, 2));
  }
  if (!store.config) store.config = { wordmark: "", tagline: "" };
  const save = () => writeFileSync(storePath, JSON.stringify(store, null, 2));

  // In-memory runtime state (resets on restart — fine for logs)
  const tokens = new Map(); // token -> { username, role, exp }
  const logs = []; // { ip, url, time, ua }
  const active = new Map(); // ip -> { lastSeen, count, ua }
  const LOG_CAP = 800;

  // ── Helpers ──────────────────────────────────────────────────────
  function clientIp(req) {
    const xff = req.headers["x-forwarded-for"];
    let ip = xff ? xff.split(",")[0].trim() : req.socket?.remoteAddress || "";
    if (ip.startsWith("::ffff:")) ip = ip.slice(7);
    if (ip === "::1") ip = "127.0.0.1";
    return ip || "unknown";
  }
  function newToken(u) {
    const t = crypto.randomBytes(24).toString("hex");
    tokens.set(t, { username: u.username, role: u.role, exp: Date.now() + 6 * 3600 * 1000 });
    return t;
  }
  function authUser(req) {
    const raw = (req.headers["authorization"] || "").replace(/^Bearer\s+/i, "") || req.headers["x-admin-token"];
    const s = tokens.get(raw);
    if (!s || s.exp < Date.now()) return null;
    return s;
  }
  function recordActive(ip, ua) {
    const cur = active.get(ip) || { count: 0 };
    cur.count++;
    cur.lastSeen = Date.now();
    cur.ua = ua || cur.ua || "";
    active.set(ip, cur);
    // prune entries older than 10 min
    const cutoff = Date.now() - 10 * 60 * 1000;
    for (const [k, v] of active) if (v.lastSeen < cutoff) active.delete(k);
  }
  function recordLog(ip, url, ua) {
    logs.push({ ip, url, time: Date.now(), ua: ua || "" });
    if (logs.length > LOG_CAP) logs.splice(0, logs.length - LOG_CAP);
  }

  // ── Raw-level gate: bans + kill-switch (runs before bare/proxy) ───
  // Returns true if the request was handled (blocked).
  function blockIfNeeded(req, res) {
    const path = (req.url || "/").split("?")[0];
    const allowAlways =
      path.startsWith("/admin") || path.startsWith("/api/admin");
    if (allowAlways) return false;

    const ip = clientIp(req);
    recordActive(ip, req.headers["user-agent"]);

    if (store.bans.includes(ip)) {
      res.writeHead(403, { "Content-Type": "text/html" });
      res.end(page("Access blocked", "Your access to this site has been revoked."));
      return true;
    }
    if (!store.siteEnabled) {
      res.writeHead(503, { "Content-Type": "text/html" });
      res.end(page("Offline", "This site is temporarily offline. Please check back later."));
      return true;
    }
    return false;
  }
  function page(title, msg) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
      <style>html,body{height:100%;margin:0;display:grid;place-items:center;background:#060912;color:#eaf2ff;font-family:system-ui,sans-serif}
      .c{text-align:center}.c h1{font-size:46px;margin:0 0 10px}.c p{color:#7e8aa6}</style></head>
      <body><div class="c"><h1>${title}</h1><p>${msg}</p></div></body></html>`;
  }

  // ── API router ───────────────────────────────────────────────────
  const router = express.Router();
  router.use(express.json({ limit: "32kb" }));
  // sendBeacon arrives as text/plain — parse it too
  router.use("/api/log", (req, res, next) => {
    if (typeof req.body === "string") {
      try { req.body = JSON.parse(req.body); } catch { req.body = {}; }
    }
    next();
  });

  // Public: portal reads the editable branding (tagline / wordmark)
  router.get("/api/config", (req, res) => res.json(store.config || {}));

  // Public: visitors report what they open
  router.post("/api/log", express.text({ type: "*/*", limit: "8kb" }), (req, res) => {
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
    const url = (body && body.url ? String(body.url) : "").slice(0, 2048);
    if (url) recordLog(clientIp(req), url, req.headers["user-agent"]);
    res.json({ ok: true });
  });

  function requireAdmin(req, res, next) {
    const u = authUser(req);
    if (!u || u.role !== "admin") return res.status(401).json({ error: "unauthorized" });
    req.admin = u;
    next();
  }

  router.post("/api/admin/login", (req, res) => {
    const { username, password } = req.body || {};
    const u = store.users.find((x) => x.username === username);
    if (!u || !verifyPw(password || "", u.pass)) return res.status(401).json({ error: "bad credentials" });
    if (u.role !== "admin") return res.status(403).json({ error: "not an admin" });
    res.json({ token: newToken(u), username: u.username });
  });

  router.post("/api/admin/config", requireAdmin, (req, res) => {
    const { wordmark, tagline } = req.body || {};
    store.config = {
      wordmark: typeof wordmark === "string" ? wordmark.slice(0, 40) : (store.config.wordmark || ""),
      tagline: typeof tagline === "string" ? tagline.slice(0, 80) : (store.config.tagline || ""),
    };
    save();
    res.json({ config: store.config });
  });

  router.get("/api/admin/state", requireAdmin, (req, res) => {
    const now = Date.now();
    res.json({
      siteEnabled: store.siteEnabled,
      config: store.config,
      me: req.admin.username,
      users: store.users.map((u) => ({ username: u.username, role: u.role })),
      bans: store.bans,
      active: [...active.entries()]
        .map(([ip, v]) => ({ ip, lastSeen: v.lastSeen, count: v.count, ua: v.ua, secsAgo: Math.round((now - v.lastSeen) / 1000) }))
        .sort((a, b) => b.lastSeen - a.lastSeen),
      logs: logs.slice(-300).reverse(),
    });
  });

  router.post("/api/admin/toggle", requireAdmin, (req, res) => {
    store.siteEnabled = !!req.body.enabled;
    save();
    res.json({ siteEnabled: store.siteEnabled });
  });

  router.post("/api/admin/ban", requireAdmin, (req, res) => {
    const ip = String(req.body.ip || "").trim();
    if (ip && !store.bans.includes(ip)) { store.bans.push(ip); save(); }
    res.json({ bans: store.bans });
  });
  router.post("/api/admin/unban", requireAdmin, (req, res) => {
    store.bans = store.bans.filter((x) => x !== String(req.body.ip || "").trim());
    save();
    res.json({ bans: store.bans });
  });

  router.post("/api/admin/users/add", requireAdmin, (req, res) => {
    const { username, password, role } = req.body || {};
    const name = String(username || "").trim();
    if (!name || !password) return res.status(400).json({ error: "username & password required" });
    if (store.users.some((u) => u.username === name)) return res.status(409).json({ error: "user exists" });
    store.users.push({ username: name, pass: hashPw(String(password)), role: role === "admin" ? "admin" : "user" });
    save();
    res.json({ users: store.users.map((u) => ({ username: u.username, role: u.role })) });
  });
  router.post("/api/admin/users/remove", requireAdmin, (req, res) => {
    const name = String(req.body.username || "").trim();
    if (name === req.admin.username) return res.status(400).json({ error: "can't remove yourself" });
    store.users = store.users.filter((u) => u.username !== name);
    save();
    res.json({ users: store.users.map((u) => ({ username: u.username, role: u.role })) });
  });

  router.post("/api/admin/clearlogs", requireAdmin, (req, res) => {
    logs.length = 0;
    res.json({ ok: true });
  });

  return { router, blockIfNeeded };
}
