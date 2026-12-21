// Registers a dedicated DevTools panel. No page scripts are injected.
chrome.devtools.panels.create(
  "DevInspect",
  "icons/devinspect-16.png",
  "panel/panel.html"
);
