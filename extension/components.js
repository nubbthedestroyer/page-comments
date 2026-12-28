// Runs in the page's own world, the only place React's data is visible.
// Answers with the names of the components around an element.
(() => {
  if (window.__pageCommentsComponents) return;
  window.__pageCommentsComponents = true;
  const nameOf = (t) =>
    typeof t === "function" ? t.displayName || t.name
      : t && typeof t === "object" ? t.displayName || nameOf(t.render || t.type) : "";
  window.addEventListener("page-comments:ask", (e) => {
    const el = e.target;
    const names = [];
    let source = "";
    try {
      const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
      for (let f = key && el[key]; f && names.length < 8; f = f.return) {
        const s = f._debugSource;
        if (!source && s) source = `${s.fileName}:${s.lineNumber}`;
        const n = typeof f.type === "string" ? "" : nameOf(f.type);
        if (n && n.length > 2 && names.at(-1) !== n) names.push(n);
      }
    } catch { /* not a React page, or a shape we don't know */ }
    el.dispatchEvent(new CustomEvent("page-comments:answer", { detail: JSON.stringify({ names, source }) }));
  }, true);
})();
