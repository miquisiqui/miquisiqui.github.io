(() => {
  "use strict";

  const SITE = window.SITE || {};
  const ALL = (window.PAINTINGS || []).slice();
  const app = document.getElementById("app");

  /* ---------- data prep ---------- */
  // Catalogue numbers: oldest work = Nº 01
  [...ALL].sort((a, b) => (a.date || "").localeCompare(b.date || ""))
    .forEach((p, i) => { p.no = i + 1; });

  const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const SERIES = [...new Set(ALL.map(p => p.series).filter(Boolean))]
    .map(name => ({ name, slug: slug(name), count: ALL.filter(p => p.series === name).length }));
  const seriesBySlug = s => SERIES.find(x => x.slug === s);

  const pad = n => String(n).padStart(2, "0");
  const titleOf = p => p.title || `Untitled Nº ${pad(p.no)}`;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const fmtDate = iso => {
    if (!iso) return "";
    const d = new Date(iso);
    return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  };
  const money = (n, cur) => {
    try { return new Intl.NumberFormat("es-CO", { style: "currency", currency: cur || "COP", maximumFractionDigits: 0 }).format(n) + " " + (cur || "COP"); }
    catch (_) { return `${n} ${cur || ""}`; }
  };
  const contactHref = p => {
    const subject = encodeURIComponent(`${titleOf(p)} — ${SITE.name || ""}`);
    if (SITE.email) return `mailto:${SITE.email}?subject=${subject}`;
    const ig = (SITE.links || []).find(l => /instagram/i.test(l.url || l.label || ""));
    return ig ? ig.url : null;
  };
  const large = p => `images/large/${p.file}`;
  const thumb = p => `images/thumb/${p.file}`;
  const dominant = p => (p.palette && p.palette[0] && p.palette[0].hex) || "transparent";

  /* ---------- icons ---------- */
  const I = {
    series: '<svg viewBox="0 0 24 24"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>',
    brush: '<svg viewBox="0 0 24 24"><path d="M14.5 4.5l5 5-8 8-5-5zM6.5 12.5 4 20l7.5-2.5"/></svg>',
    ruler: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M7 8v3M11 8v4M15 8v3M19 8v2"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
    dot: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/></svg>',
    tag: '<svg viewBox="0 0 24 24"><path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.3"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    expand: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    open: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 15.5l4.5-4.5 4 4 2.5-2.5 5 5"/><circle cx="15.5" cy="8.5" r="1.3"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.66 0l3-3A4 4 0 0 0 13 5.34l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3A4 4 0 0 0 11 18.66l1-1"/></svg>'
  };

  /* ---------- partials ---------- */
  const paletteBar = p => `<div class="palette" aria-hidden="true">${(p.palette || [])
    .map(c => `<span style="background:${c.hex};flex:${c.w}"></span>`).join("")}</div>`;

  const meta = (p, { linkTitle = true, extra = "" } = {}) => {
    const s = seriesBySlug(slug(p.series || ""));
    const placeholder = label => `<span class="ph">${label} —</span>`;
    const specs = [
      s && `<li>${I.series}<a href="#/series/${s.slug}">${esc(s.name)}</a></li>`,
      `<li>${I.brush}${p.technique ? esc(p.technique) : placeholder("Technique")}</li>`,
      `<li>${I.ruler}${p.size ? esc(p.size) : placeholder("Size")}</li>`,
      p.year && `<li>${I.cal}${esc(p.year)}</li>`
    ].filter(Boolean).join("");
    const href = contactHref(p);
    const price =
      p.status === "sold" ? `<span class="sold"><i></i>Sold</span>` :
      p.status === "not_for_sale" ? `<span class="muted">Not for sale</span>` :
      p.status === "available" ? `<span>${p.price ? money(p.price, p.currency) : "Price on request"}</span>${href ? ` <a class="inquire" href="${esc(href)}" target="_blank" rel="noopener">Inquire →</a>` : ""}` :
      p.price ? `<span>${money(p.price, p.currency)}</span>` : placeholder("Price");
    const t = esc(titleOf(p));
    return `
      <div class="meta">
        <h2 class="title">${linkTitle ? `<a href="#/p/${p.id}">${t}</a>` : t}</h2>
        <ul class="specs">${specs}</ul>
        <p class="date">${fmtDate(p.date)}</p>
        <p class="price">${I.tag}${price}</p>
        ${paletteBar(p)}
        <div class="actions">
          <button type="button" data-zoom="${p.id}" title="View full screen" aria-label="View full screen">${I.expand}</button>
          ${linkTitle
            ? `<a href="#/p/${p.id}" title="Open" aria-label="Open">${I.open}</a>`
            : `<button type="button" data-copy title="Copy link" aria-label="Copy link">${I.link}</button>`}
        </div>
        ${extra}
      </div>`;
  };

  const frame = (p, src, { cls = "", eager = false, href = null } = {}) => {
    const tag = href ? "a" : "div";
    return `<${tag} class="frame ${cls}" ${href ? `href="${href}"` : `data-zoom="${p.id}"`}
        style="--ar:${p.width}/${p.height};background:${dominant(p)}22">
      <img src="${src}" alt="${esc(titleOf(p))}${p.series ? " — " + esc(p.series) : ""}" width="${p.width}" height="${p.height}"
        ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
    </${tag}>`;
  };

  const tiles = (list, currentId) => `<div class="tiles">${list.map(p =>
    frame(p, thumb(p), { cls: "tile" + (p.id === currentId ? " current" : ""), href: `#/p/${p.id}` })).join("")}</div>`;

  /* ---------- views ---------- */
  function intro() {
    const links = (SITE.links || []).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`);
    if (SITE.email) links.push(`<a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a>`);
    const counts = SERIES.map(s => `<a href="#/series/${s.slug}">${s.count} ${esc(s.name)}</a>`).join(" · ");
    return `<section class="intro" id="info">
      <div class="intro-inner">
        <p class="eyebrow">${(SITE.aka || []).map(esc).join(" · ")}</p>
        <h1>${esc(SITE.name || "")}</h1>
        <p class="bio">${esc(SITE.bio || "")}</p>
        <dl>
          <dt>Practice</dt><dd>${esc(SITE.roles || "")}</dd>
          <dt>Based in</dt><dd>${esc(SITE.location || "")}</dd>
          <dt>Works</dt><dd>${counts}</dd>
          ${links.length ? `<dt>Contact</dt><dd>${links.join("<br>")}</dd>` : ""}
        </dl>
      </div>
      <a class="scroll-cue" href="#/works">${I.down}<span>${ALL.length} works</span></a>
    </section>`;
  }

  function viewHome() {
    return `<div class="view">${intro()}<section class="feed" id="works">${ALL.map((p, i) => `
      <article class="feed-item ${i % 2 ? "flip" : ""}">
        <div class="media">${frame(p, large(p), { eager: i < 1, href: `#/p/${p.id}` })}</div>
        ${meta(p)}
      </article>`).join("")}</section></div>`;
  }

  function sideNav(current) {
    return `<aside class="grid-side">
      <h3>Series</h3>
      <a href="#/grid" class="${!current ? "current" : ""}"><span>All works</span><span>${ALL.length}</span></a>
      ${SERIES.map(s => `<a href="#/series/${s.slug}" class="${current === s.slug ? "current" : ""}"><span>${esc(s.name)}</span><span>${s.count}</span></a>`).join("")}
      <div class="sep"></div>
      <p>${esc(SITE.name || "")}<br>${esc(SITE.location || "")}</p>
    </aside>`;
  }

  function viewGrid(seriesSlug) {
    const s = seriesSlug && seriesBySlug(seriesSlug);
    const list = s ? ALL.filter(p => p.series === s.name) : ALL;
    return `<section class="wrap grid-page view">${sideNav(s && s.slug)}${tiles(list)}</section>`;
  }

  function viewDetail(id) {
    const p = ALL.find(x => x.id === id);
    if (!p) return viewNotFound();
    const i = ALL.indexOf(p);
    const prev = ALL[(i - 1 + ALL.length) % ALL.length];
    const next = ALL[(i + 1) % ALL.length];
    const pager = `<div class="pager">
      <a href="#/p/${prev.id}" data-key="prev">← Prev</a>
      <span class="pos">${pad(i + 1)} / ${pad(ALL.length)}</span>
      <a href="#/p/${next.id}" data-key="next">Next →</a></div>`;
    const sameSeries = ALL.filter(x => x.series === p.series);
    document.title = `${titleOf(p)} — ${SITE.name || "Portfolio"}`;
    return `<section class="detail view">
      <div class="detail-main">
        <div class="media">${frame(p, large(p), { eager: true })}</div>
        ${meta(p, { linkTitle: false, extra: (p.notes ? `<p class="notes">${esc(p.notes)}</p>` : "") + pager })}
      </div>
      <div class="related">
        <h3>${esc(p.series || "More works")} · ${sameSeries.length}</h3>
        ${tiles(sameSeries, p.id)}
      </div>
    </section>`;
  }

  function viewNotFound() {
    return `<section class="about view"><p class="eyebrow">404</p><h1>Not found</h1>
      <p class="bio"><a href="#/">← Back to all works</a></p></section>`;
  }

  /* ---------- router ---------- */
  const scrollMemory = {};
  let navClick = false;
  // Header / cue links jump to their section; browser Back restores the old scroll position.
  document.addEventListener("click", e => {
    const a = e.target.closest(".site-header a[href^='#/'], .scroll-cue");
    if (!a) return;
    navClick = true;
    const target = a.getAttribute("href");
    if (target === location.hash || (target === "#/" && !location.hash)) { e.preventDefault(); render(); }
  });
  let currentRoute = null;

  function parse() {
    const h = location.hash.replace(/^#\/?/, "");
    const [a, b] = h.split("/");
    if (!a) return { name: "home", key: "home", anchor: "info" };
    if (a === "works") return { name: "home", key: "home", anchor: "works" };
    if (a === "grid") return { name: "grid", key: "grid" };
    if (a === "series" && b) return { name: "grid", series: b, key: "series/" + b };
    if (a === "p" && b) return { name: "detail", id: b, key: "p/" + b };
    if (a === "about") return { name: "home", key: "home", anchor: "info" };
    return { name: "404", key: "404" };
  }

  function render() {
    const r = parse();
    const sameHome = currentRoute && currentRoute.name === "home" && r.name === "home";
    if (currentRoute) scrollMemory[currentRoute.key] = window.scrollY;
    document.title = `${SITE.name || "Portfolio"} — ${SITE.aka ? SITE.aka[0] : ""}`;
    if (!sameHome) {
      app.innerHTML =
        r.name === "home" ? viewHome() :
        r.name === "grid" ? viewGrid(r.series) :
        r.name === "detail" ? viewDetail(r.id) : viewNotFound();
      wireImages();
    }
    buildSeriesMenu(r.series);
    if (r.name === "home") {
      const coming = !navClick && currentRoute && currentRoute.name !== "home" && scrollMemory.home != null;
      if (coming) window.scrollTo(0, scrollMemory.home);
      else if (r.anchor === "works") scrollToEl(document.getElementById("works"), sameHome);
      else window.scrollTo({ top: 0, behavior: sameHome ? "smooth" : "auto" });
    } else {
      window.scrollTo(0, r.name === "detail" ? 0 : (scrollMemory[r.key] || 0));
    }
    currentRoute = r;
    navClick = false;
    updateNav();
  }

  function scrollToEl(el, smooth) {
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top: y, behavior: smooth ? "smooth" : "auto" });
  }

  function updateNav() {
    const r = currentRoute || parse();
    let section = null;
    if (r.name === "home") {
      const works = document.getElementById("works");
      section = works && works.getBoundingClientRect().top < window.innerHeight * 0.5 ? "feed" : "about";
    }
    document.querySelectorAll("[data-nav]").forEach(el => {
      const n = el.dataset.nav;
      el.classList.toggle("active",
        (n === "feed" && section === "feed") ||
        (n === "about" && section === "about") ||
        (n === "grid" && r.name === "grid" && !r.series) ||
        (n === "series" && !!r.series));
    });
  }
  window.addEventListener("scroll", () => { if (currentRoute && currentRoute.name === "home") updateNav(); }, { passive: true });

  function wireImages() {
    app.querySelectorAll(".frame img").forEach(img => {
      if (img.complete && img.naturalWidth) img.classList.add("loaded");
      else img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
    });
  }

  /* ---------- series menu ---------- */
  const menu = document.querySelector(".series-menu");
  const menuBtn = menu.querySelector("button");
  function buildSeriesMenu(current) {
    menu.querySelector(".series-pop").innerHTML =
      `<a href="#/grid" class="${!current && parse().name === "grid" ? "current" : ""}"><span>All works</span><span class="count">${ALL.length}</span></a>` +
      SERIES.map(s => `<a href="#/series/${s.slug}" class="${current === s.slug ? "current" : ""}"><span>${esc(s.name)}</span><span class="count">${s.count}</span></a>`).join("");
  }
  const setMenu = open => { menu.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", open); };
  menuBtn.addEventListener("click", e => { e.stopPropagation(); setMenu(!menu.classList.contains("open")); });
  document.addEventListener("click", () => setMenu(false));

  /* ---------- lightbox ---------- */
  const lb = document.querySelector(".lightbox");
  const lbImg = lb.querySelector("img");
  const lbCap = lb.querySelector(".lb-caption");
  let lbIndex = -1;
  function openLb(id) {
    lbIndex = ALL.findIndex(p => p.id === id);
    if (lbIndex < 0) return;
    showLb();
    lb.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function showLb() {
    const p = ALL[lbIndex];
    lbImg.src = large(p);
    lbImg.alt = titleOf(p);
    lbCap.textContent = `${titleOf(p)}${p.series ? " · " + p.series : ""} · ${pad(lbIndex + 1)}/${pad(ALL.length)}`;
  }
  function closeLb() { lb.hidden = true; document.body.style.overflow = ""; }
  const stepLb = d => { lbIndex = (lbIndex + d + ALL.length) % ALL.length; showLb(); };
  lb.querySelector(".lb-close").addEventListener("click", closeLb);
  lb.querySelector(".lb-prev").addEventListener("click", e => { e.stopPropagation(); stepLb(-1); });
  lb.querySelector(".lb-next").addEventListener("click", e => { e.stopPropagation(); stepLb(1); });
  lb.addEventListener("click", e => { if (e.target === lb || e.target === lbImg) closeLb(); });
  let touchX = null;
  lb.addEventListener("touchstart", e => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) stepLb(dx < 0 ? 1 : -1);
    touchX = null;
  });

  /* ---------- global events ---------- */
  app.addEventListener("click", e => {
    const z = e.target.closest("[data-zoom]");
    if (z && !z.matches("a")) { e.preventDefault(); openLb(z.dataset.zoom); return; }
    const c = e.target.closest("[data-copy]");
    if (c) {
      try { navigator.clipboard.writeText(location.href); c.style.color = "var(--fg)"; setTimeout(() => (c.style.color = ""), 900); } catch (_) {}
    }
  });

  document.addEventListener("keydown", e => {
    if (!lb.hidden) {
      if (e.key === "Escape") closeLb();
      if (e.key === "ArrowLeft") stepLb(-1);
      if (e.key === "ArrowRight") stepLb(1);
      return;
    }
    if (e.key === "Escape") setMenu(false);
    if (parse().name === "detail") {
      const k = e.key === "ArrowLeft" ? "prev" : e.key === "ArrowRight" ? "next" : null;
      const a = k && app.querySelector(`[data-key="${k}"]`);
      if (a) location.hash = a.getAttribute("href");
    }
  });

  /* ---------- theme ---------- */
  const root = document.documentElement;
  try { const t = localStorage.getItem("theme"); if (t) root.dataset.theme = t; } catch (_) {}
  document.querySelector(".theme-toggle").addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (_) {}
  });

  document.getElementById("year").textContent = new Date().getFullYear();
  window.addEventListener("hashchange", render);
  render();
})();
