import { createServer } from "node:http";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createBareServer } from "@tomphttp/bare-server-node";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { createAdmin } from "./admin.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Admin engine: auth, bans, kill-switch, request logging, user management.
const admin = createAdmin(join(__dirname, "data"));

// Client-side packages we serve statically (dist folders under node_modules).
const bareMuxPath = join(__dirname, "node_modules", "@mercuryworkshop", "bare-mux", "dist");
const bareModPath = join(__dirname, "node_modules", "@mercuryworkshop", "bare-as-module3", "dist");
const PORT = process.env.PORT || 8080;

// The bare server is what actually fetches remote sites on behalf of the
// Ultraviolet client. It lives under /bare/.
// At a school everyone shares one NAT IP, and a single page opens many
// connections — so the default cap of 10/IP is far too low.
const bare = createBareServer("/bare/", {
  connectionLimiter: {
    maxConnectionsPerIP: 4096,
    windowDuration: 60,
    blockDuration: 1,
  },
});

const app = express();

// Serve our own uv.config.js BEFORE the package's static files so ours wins.
app.get("/uv/uv.config.js", (req, res) => {
  res.type("application/javascript").sendFile(join(__dirname, "public", "uv", "uv.config.js"));
});

// Ultraviolet's bundled client/handler/service-worker, straight from the npm package.
// The service worker needs an elevated scope header to control /service/ URLs.
app.use(
  "/uv/",
  (req, res, next) => {
    if (req.path.endsWith("sw.js")) res.setHeader("Service-Worker-Allowed", "/service/");
    next();
  },
  express.static(uvPath)
);

// bare-mux (the SharedWorker transport layer) and the bare transport module.
app.use("/baremux/", express.static(bareMuxPath));
app.use("/baremod/", express.static(bareModPath));

// Admin + logging API (must come before the static/SPA fallback).
app.use(admin.router);

// Our front-end (landing page, portal, styles).
app.use(express.static(join(__dirname, "public")));

// Single-page fallback for unknown non-proxy routes -> landing page.
app.use((req, res) => {
  res.sendFile(join(__dirname, "public", "index.html"));
});

const server = createServer();

server.on("request", (req, res) => {
  // Bans + kill-switch run first, before anything is proxied or served.
  if (admin.blockIfNeeded(req, res)) return;
  if (bare.shouldRoute(req)) bare.routeRequest(req, res);
  else app(req, res);
});

server.on("upgrade", (req, socket, head) => {
  if (bare.shouldRoute(req)) bare.routeUpgrade(req, socket, head);
  else socket.end();
});

server.listen(PORT, () => {
  console.log(`Cerise running on http://localhost:${PORT}`);
});
