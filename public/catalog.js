// ── Tab content ────────────────────────────────────────────────────
// Edit freely: each item is { name, url }. Clicking opens it through the
// proxy. If a game URL ever dies, just swap the url here.
// Quick-launch chips shown under the search bar on the Home screen.
window.QUICKLINKS = [
  { name: "Google", url: "https://www.google.com" },
  { name: "YouTube", url: "https://www.youtube.com" },
  { name: "GitHub", url: "https://github.com" },
  { name: "Discord", url: "https://discord.com/app" },
  { name: "Spotify", url: "https://open.spotify.com" },
  { name: "Reddit", url: "https://www.reddit.com" },
];

window.CATALOG = {
  games: {
    title: "Games",
    sub: "Click any game to play it through the portal.",
    items: [
      { name: "BitLife", url: "https://bitlifeonline.io" },
      { name: "1v1.LOL", url: "https://1v1.lol" },
      { name: "Slope", url: "https://slopegame.io" },
      { name: "2048", url: "https://play2048.co" },
      { name: "Cookie Clicker", url: "https://orteil.dashnet.org/cookieclicker/" },
      { name: "Krunker", url: "https://krunker.io" },
      { name: "Paper.io 2", url: "https://paper-io.com" },
      { name: "Agar.io", url: "https://agar.io" },
      { name: "Retro Bowl", url: "https://retro-bowl.com" },
      { name: "Tetris", url: "https://tetris.com/play-tetris" },
      { name: "Chess", url: "https://lichess.org" },
      { name: "Snake", url: "https://playsnake.org" },
      { name: "Geometry Dash", url: "https://geometrydash.io" },
      { name: "Subway Surfers", url: "https://subwaysurfersgame.io" },
    ],
  },
  apps: {
    title: "Apps",
    sub: "Jump to a site.",
    items: [
      { name: "Google", url: "https://www.google.com" },
      { name: "Reddit", url: "https://www.reddit.com" },
      { name: "Discord", url: "https://discord.com/app" },
      { name: "X / Twitter", url: "https://x.com" },
      { name: "Instagram", url: "https://www.instagram.com" },
      { name: "TikTok", url: "https://www.tiktok.com" },
      { name: "Wikipedia", url: "https://en.wikipedia.org" },
      { name: "Gmail", url: "https://mail.google.com" },
    ],
  },
  watch: {
    title: "Watch",
    sub: "Video sites. (DRM services like Netflix won't play through a proxy.)",
    items: [
      { name: "YouTube", url: "https://www.youtube.com" },
      { name: "Twitch", url: "https://www.twitch.tv" },
      { name: "Dailymotion", url: "https://www.dailymotion.com" },
      { name: "Vimeo", url: "https://vimeo.com" },
    ],
  },
  music: {
    title: "Music",
    sub: "Listen while you work.",
    items: [
      { name: "Spotify", url: "https://open.spotify.com" },
      { name: "SoundCloud", url: "https://soundcloud.com" },
      { name: "YT Music", url: "https://music.youtube.com" },
    ],
  },
};
