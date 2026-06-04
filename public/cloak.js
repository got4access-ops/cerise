// ── Tab cloaking ───────────────────────────────────────────────────
// Masks the browser tab's title + favicon so it looks like another site.
// The choice is saved in localStorage and re-applied on every page.

window.CLOAKS = {
  none:      { label: "None (default)",     title: null, icon: null },
  google:    { label: "Google",             title: "Google",                         icon: "https://www.google.com/favicon.ico" },
  classroom: { label: "Google Classroom",   title: "Home",                           icon: "https://ssl.gstatic.com/classroom/favicon.png" },
  drive:     { label: "Google Drive",       title: "My Drive - Google Drive",        icon: "https://ssl.gstatic.com/docs/doclist/images/drive_2022q3_32dp.png" },
  docs:      { label: "Google Docs",        title: "Untitled document - Google Docs", icon: "https://ssl.gstatic.com/docs/documents/images/kix-favicon-7.ico" },
  kahoot:    { label: "Kahoot!",            title: "Enter Game PIN - Kahoot!",       icon: "https://kahoot.it/favicon.ico" },
  blooket:   { label: "Blooket",            title: "Blooket",                        icon: "https://www.blooket.com/favicon.ico" },
  clever:    { label: "Clever",             title: "Clever | Portal",                icon: "https://clever.com/favicon.ico" },
  canvas:    { label: "Canvas",             title: "Dashboard",                      icon: "https://canvas.instructure.com/favicon.ico" },
  desmos:    { label: "Desmos",             title: "Desmos | Graphing Calculator",   icon: "https://www.desmos.com/favicon.ico" },
  wikipedia: { label: "Wikipedia",          title: "Wikipedia",                      icon: "https://en.wikipedia.org/static/favicon/wikipedia.ico" },
};

function _setFavicon(href) {
  document.querySelectorAll("link[rel~='icon']").forEach((l) => l.remove());
  if (!href) return;
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = href;
  document.head.appendChild(link);
}

// Apply a cloak by key and remember it.
window.setCloak = function (key) {
  const c = window.CLOAKS[key] || window.CLOAKS.none;
  localStorage.setItem("cloak", key);
  if (c.title) document.title = c.title;
  if (c.icon) _setFavicon(c.icon);
  return c;
};

// Re-apply the saved cloak on load (defaults to the page's own title).
window.applySavedCloak = function () {
  const key = localStorage.getItem("cloak") || "none";
  if (key !== "none") window.setCloak(key);
  return key;
};

// ── about:blank cloak ──────────────────────────────────────────────
// Opens the site inside an about:blank tab (URL bar shows "about:blank"),
// then sends the current tab somewhere innocent.
window.openInAboutBlank = function (redirectTo = "https://classroom.google.com") {
  const win = window.open("about:blank", "_blank");
  if (!win) {
    alert("Your browser blocked the popup. Allow popups for this site and try again.");
    return;
  }
  const key = localStorage.getItem("cloak") || "none";
  const c = window.CLOAKS[key] || window.CLOAKS.none;
  const doc = win.document;
  doc.open();
  doc.write(
    `<!DOCTYPE html><html><head><title>${c.title || "New Tab"}</title>` +
      (c.icon ? `<link rel="icon" href="${c.icon}">` : "") +
      `<style>html,body{margin:0;height:100%;background:#0b0d12}` +
      `iframe{border:0;width:100%;height:100%}</style></head>` +
      `<body><iframe src="${location.origin}/portal.html"></iframe></body></html>`
  );
  doc.close();
  // Hide the trail in the original tab.
  if (redirectTo) location.replace(redirectTo);
};
