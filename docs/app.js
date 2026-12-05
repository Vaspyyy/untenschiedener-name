(() => {
  "use strict";

  /* ================= helpers ================= */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmtNum = (n, d = 1) => n.toFixed(d).replace(".", ",");
  const mmss = (sec) => { const s = Math.round(sec); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktopMQ = matchMedia("(min-width: 980px)");
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const store = {
    get(k, d) { try { const v = localStorage.getItem("vp:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("vp:" + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  /* ================= sound (WebAudio, off by default) ================= */
  const Snd = {
    ctx: null, master: null, on: store.get("snd", false), _nb: null,
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    },
    noiseBuf() {
      if (!this._nb) {
        const c = this.ctx, b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this._nb = b;
      }
      return this._nb;
    },
    tone(f0, f1, dur, type = "sine", vol = 0.25, delay = 0) {
      if (!this.on || !this.ensure()) return;
      const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.03);
    },
    noise(dur, type, f0, f1, vol = 0.2, delay = 0) {
      if (!this.on || !this.ensure()) return;
      const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf(); s.loop = true;
      f.type = type; f.Q.value = 1.2;
      f.frequency.setValueAtTime(f0, t);
      f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t); s.stop(t + dur + 0.03);
    },
    pop() { this.tone(420, 900, 0.09, "sine", 0.22); },
    ok() { this.tone(660, 660, 0.09, "triangle", 0.2); this.tone(990, 990, 0.14, "triangle", 0.2, 0.08); },
    err() { this.tone(200, 110, 0.18, "square", 0.07); },
    snip() { this.noise(0.09, "highpass", 2500, 6000, 0.25); this.tone(1800, 900, 0.05, "square", 0.04); },
    slash() { this.noise(0.18, "bandpass", 4000, 600, 0.3); },
    tick() { this.tone(1400, 1200, 0.03, "square", 0.05); },
    whoosh() { this.noise(0.4, "bandpass", 300, 3200, 0.25); },
    win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.24, "triangle", 0.18, i * 0.09)); },
  };

  /* ================= content ================= */
  const GLOSS = {
    FOSS: "Software, die nichts kostet und deren Code jeder anschauen und ändern darf.",
    PTY: "Das unsichtbare Kabel zwischen Programm und Terminal. Wer es mitschneidet, weiß genau, was wann dastand.",
    TTS: "Text-to-Speech: Eine Computerstimme liest deinen Text vor.",
    Schema: "Eine strenge Vorlage. Die KI darf nur die Kästchen ausfüllen, nicht frei rumkritzeln.",
    LUFS: "Maß dafür, wie laut sich ein Video anfühlt. Damit dein Clip nicht leiser ist als alle anderen.",
    Ducking: "Die Musik duckt sich weg (wird leiser), sobald jemand redet.",
    VLM: "Eine KI, die Bilder anschauen und beschreiben kann.",
    "Forced Alignment": "Text und echte Sprachaufnahme werden Wort für Wort zeitlich aufeinandergelegt.",
    "Karaoke-Subs": "Untertitel, bei denen das Wort aufleuchtet, das gerade gesprochen wird.",
    DSL: "Eine Mini-Sprache für genau einen Zweck. Hier: Skripte mit Markern schreiben.",
    Overflow: "Wenn Text über seinen Kasten hinausragt.",
    LLM: "Ein großes Sprachmodell, also eine Text-KI wie ChatGPT, Claude oder Gemini.",
    "Vertical Slice": "Ein kleines Stück, das schon komplett von vorne bis hinten funktioniert.",
  };

  const LEVELS = [
    {
      id: "v01", ver: "v0.1", lvl: "Level 1", c: "var(--lime)", name: "Vertical Slice", sub: "eine Szene, end-to-end",
      goal: "Ein einzelner 10-Sekunden-Clip rendert komplett automatisch und framegenau durch, bevor irgendwas Großes gebaut wird.",
      tldr: "Erst mal nur ein 10-Sekunden-Clip, ein echter <dfn>Vertical Slice</dfn>. Der muss aber komplett von allein und perfekt laufen.",
      extra: '<p><button class="link" type="button" data-open="lab">Die Script-DSL kannst du im 🧪 Spielplatz selbst ausprobieren →</button></p>',
      pts: [
        ["Render-Core & Theme-Tokens", "Projekt-Skeleton mit strikten Design-Tokens (eigene Farben, Fonts, Logo-Slots als JSON/CSS), damit das Ding ein eigenes Branding hat und keinen anderen Kanal klont."],
        ["ElevenLabs Char-Alignment", "Anbindung an <code>/with-timestamps</code> inkl. Parser, der aus den Buchstaben-Timestamps saubere Wort- und Marker-Zeitpunkte baut."],
        ["Script-DSL (v1)", "Parser für Inline-Marker (<code>{strike}</code>, <code>{pop}</code>, <code>{wipe}</code>) und Spoken-vs-Display-Syntax (<code>[7,9 GB|sieben Komma neun Gigabyte]</code>), damit <dfn>Karaoke-Subs</dfn> bei Zahlen und Einheiten nicht verrecken."],
        ["Minimal-Komponenten", "genau 3 Bausteine + <code>karaoke-subtitle-bar</code>."],
        ["Linux Hardware-Export", "deterministischer MP4-Render via <code>ffmpeg</code> (NVENC/VAAPI)."],
      ],
    },
    {
      id: "v02", ver: "v0.2", lvl: "Level 2", c: "var(--sky)", name: "Terminal-Engine", sub: "native Terminal-Engine & echtes Data-Binding", game: "zeit",
      goal: "Keine abgefilmten Pixelbrei-Terminals und keine halluzinierten Benchmarks mehr.",
      tldr: "Das Terminal wird nicht abgefilmt, sondern neu gezeichnet. Und jede Zahl kommt aus einer echten Messung.",
      pts: [
        ["Linux PTY-Recorder", "nativer CLI-Wrapper (<code>asciinema</code>-kompatibel oder eigener <dfn>PTY</dfn>-Logger), der Terminal-Sessions inkl. exakter Echtzeit-Timestamps mitschneidet."],
        ["Terminal-Player-Komponente", "rendert das PTY-Log direkt als knackscharfe UI-Komponente neu: automatische Idle-Kompression (lange Pausen stauchen → <code>gerafft: 17 min</code>), Live-Uhr aus den Log-Timestamps, pixelgenaue Zeilen- und Spalten-Markierung ohne OCR und ein ehrliches Badge (<code>echte Terminal-Ausgabe</code>)."],
        ["Messdaten-Store ($metrics)", "Parser für echte Tool- und Benchmark-Logs (z.B. <code>ollama --verbose</code>, <code>hyperfine</code>, JSON-Dumps). Das Storyboard-Schema erlaubt Zahlen nur noch als Referenz (<code>$metrics.duration_s</code>), niemals als Freitext."],
      ],
    },
    {
      id: "v03", ver: "v0.3", lvl: "Level 3", c: "var(--pink)", name: "Komponenten-Kit", sub: "& eigene Stimme",
      goal: "Die volle visuelle Grammatik steht, und du bist nicht mal zwingend auf <dfn>TTS</dfn> angewiesen.",
      tldr: "Alle Bausteine sind fertig, und du kannst auch mit deiner echten Stimme sprechen statt mit einer Computerstimme.",
      extra: '<div class="chips"><code>pixel-wipe-transition</code><code>device-frame</code><code>window-frame</code><code>stacked-fact-cards</code><code>compare-strikethrough</code><code>metric-bar-chart</code><code>countup-timer</code><code>binary-cta-split</code><code>footnote-source</code></div>',
      pts: [
        ["Vollständige UI-Library", "<code>pixel-wipe-transition</code>, <code>device-frame</code> & <code>window-frame</code>, <code>stacked-fact-cards</code> (inkl. Stempel-Overlays), <code>compare-strikethrough</code>, <code>metric-bar-chart</code>, <code>countup-timer</code>, <code>binary-cta-split</code>, <code>footnote-source</code>."],
        ["Own-Voice-Pipeline", "PipeWire-Aufnahme + ElevenLabs <dfn>Forced Alignment</dfn>, die deine echte Stimme exakt auf dieselbe Inline-Marker- und Spoken/Display-Timeline mappt wie TTS."],
      ],
    },
    {
      id: "v04", ver: "v0.4", lvl: "Level 4", c: "var(--lilac)", name: "AI Director", sub: "Single-Pass-Compiler", game: "tuer",
      goal: "Aus Roh-Input wird in einem Durchgang ein lauffähiges Storyboard.",
      tldr: "Die KI schreibt Skript und Plan in einem Rutsch, und ein strenger Türsteher lässt nur sauberen Output rein.",
      pts: [
        ["Single-Pass-Generation", "Ein Frontier-<dfn>LLM</dfn> bekommt Thema, die geparste <code>$metrics</code>-Datei, den Terminal-Log-Index und das Komponenten-<dfn>Schema</dfn> und spuckt Skript + Inline-Marker + Szenen-Props in einem Rutsch aus (keine brüchigen Wort-Indizes, kein zweiter Rate-Durchlauf)."],
        ["Harter Schema-Validator", "Zod/Pydantic-Gate, das jeden Output direkt abschmettert, sobald eine Zahl nicht aus <code>$metrics</code> kommt, ein Marker ins Leere zeigt oder eine Komponente kaputte Props hat. Inklusive Auto-Retry mit konkretem Compiler-Error."],
      ],
    },
    {
      id: "v05", ver: "v0.5", lvl: "Level 5", c: "var(--orange)", name: "Sounddesign", sub: "prozedural & Broadcast-Mix", game: "duck",
      goal: "Der Schnitt knallt akustisch genauso trocken wie optisch, ohne manuelles Audio-Gefummel.",
      tldr: "Jeder Effekt bringt seinen eigenen Sound mit, und die Musik wird leiser, sobald jemand redet.",
      pts: [
        ["Komponenten-gebundene SFX", "Jede Komponente triggert ihr eigenes Sound-Event deterministisch beim Mounten oder Feuern (einmaliges SFX-Pack via ElevenLabs Sound Effects API oder eigene Samples)."],
        ["Audio-Bus & Ducking", "durchgehendes Musikbett + automatisches <dfn>Ducking</dfn> per ffmpeg <code>sidechaincompress</code> (-3 bis -6 dB, sobald gesprochen wird)."],
        ["Loudness-Ziel", "automatische Normalisierung auf etwa -14 <dfn>LUFS</dfn> (gängiger Richtwert für Shorts, Reels und TikTok)."],
      ],
    },
    {
      id: "v06", ver: "v0.6", lvl: "Level 6", c: "var(--lime)", name: "Layout-QA-Gate", sub: "deterministisch, null Vision-Kosten", game: "qa",
      goal: "Null kaputte Frames im finalen Video, ohne Geld auf Vision-Modelle zu verbrennen.",
      tldr: "Ein Roboter-Check misst jeden wichtigen Frame: Nichts ragt raus, nichts überlappt.",
      pts: [
        ["Headless DOM-Messung", "Vor dem finalen Render steppt der Headless-Browser durch alle kritischen Event-Frames und prüft per <code>getBoundingClientRect()</code> und <code>scrollWidth &gt; clientWidth</code> auf Text-<dfn>Overflow</dfn>, kollidierende Boxen, abgeschnittene Karaoke-Zeilen oder überlappte Badges."],
        ["Auto-Fit & Hard-Fail", "Leichte Overflows werden deterministisch korrigiert (z.B. Font-Size-Clamp). Echte Layout-Kollisionen brechen den Build mit exakter Pixel-Diagnose ab und füttern den Fehler zurück an den Compiler."],
      ],
    },
    {
      id: "v07", ver: "v0.7", lvl: "Level 7", c: "var(--sky)", name: "Wayland-Capture", sub: "KDE-Wayland GUI-Capture-Bridge",
      goal: "Echte Browser- und Desktop-Demos (Downloads, Web-UIs) sauber einbinden, wo kein <dfn>PTY</dfn> existiert.",
      tldr: "Jetzt geht auch echtes Bildschirm-Aufnehmen, für alles, was kein Terminal ist.",
      pts: [
        ["Native Wayland-Aufnahme", "Anbindung an <code>xdg-desktop-portal</code> + PipeWire für verlustarme Window- und Region-Captures direkt unter KDE Wayland, automatisch gelabelt als <code>echte Bildschirmaufnahme</code>."],
        ["GUI-Speed-Ramping & Region-Highlights", "Frame-Diffing für tote Ladezeiten in echten Video-Clips + simples Koordinaten-Mapping (optional mit leichtgewichtigem OCR, nur für diese Browser-Clips), um gelbe Highlight-Boxen und Zooms sauber draufzusetzen."],
      ],
    },
    {
      id: "v10", ver: "v1.0", lvl: "Boss-Level", c: "var(--pink)", name: "Unified CLI", sub: "Theme-Packs & Public FOSS Release", boss: true,
      goal: "Ein richtig geiles, reproduzierbares Open-Source-Tool, das jeder unter Linux direkt nutzen kann.",
      tldr: "Ein Befehl pro Schritt, alles reproduzierbar, und jeder kann's gratis nutzen.",
      pts: [
        ["Einheitliche CLI", "<code>record</code> (PTY/Wayland + Metrics) → <code>compile</code> (LLM + Schema + Audio-Alignment) → <code>qa</code> (DOM-Check) → <code>render</code> (ffmpeg), dazu ein lokaler Live-Preview-Server im Browser."],
        ["Reproduzierbare Builds", "Lockfile-System für Audio-Timestamps, Logs, Assets und Seed. Gleicher Input liefert bit-identische Timelines, ohne ElevenLabs oder das LLM bei kleinen Optik-Tweaks neu bezahlen zu müssen."],
        ["Theme-Pack-System", "saubere Trennung von Engine und Kanal-Look (eigene Paletten, Typografie, SFX-Packs als austauschbare Ordner) + komplette Doku."],
      ],
    },
    {
      id: "v11", ver: "v1.1", lvl: "Endgame", c: "var(--lilac)", name: "Rhythm & Taste", sub: "Polish nach v1.0",
      goal: "Die letzten 10 % Feinschliff, die man für v1.0 bewusst draußen lässt.",
      tldr: "Szenenwechsel landen auf dem Beat, und eine KI gibt Feedback, ob's spannend aussieht.",
      pts: [
        ["Inter-Sentence Beat-Snapping", "Beat-Grid-Analyse für den Musiktrack (<code>librosa</code> o.ä.), die <b>ausschließlich die Stille zwischen zwei Sätzen</b> minimal auf den Takt zieht, damit neue Szenen und Pixel-Wipes auf der 1 knallen. Innerhalb eines Satzes diktiert immer das gesprochene Wort den Takt."],
        ["Optionaler VLM-Taste-Check", "Nach dem Pixel-QA geht optional ein Keyframe-Strip an ein multimodales Modell (<dfn>VLM</dfn>), aber strikt nur für redaktionelle Geschmacksfragen (Hook-Klarheit, visuelles Pacing, Eintönigkeit), nicht für Pixel-Messung."],
      ],
    },
    {
      id: "lab", ver: "🧪", lvl: "Bonus", c: "var(--orange)", name: "Spielplatz", sub: "bau deine eigene Mini-Szene", lab: true,
      tldr: "Schreib einen Satz mit Markern und schau zu, wie daraus eine Szene wird. Genau so soll die Pipeline später arbeiten, nur mit echter Stimme.",
    },
  ];
  const GAME_IDS = LEVELS.filter((l) => l.game).map((l) => l.id);
  const OFFS = [-0.15, 0.55, 0.95, 0.4, -0.45, -0.95, -0.4, 0.3, 0.85, 0.05];

  /* ================= state ================= */
  const done = new Set(store.get("done", []).filter((id) => LEVELS.some((l) => l.id === id)));
  let cur = store.get("cur", null);
  let cleanup = null;
  const stopActive = () => { if (cleanup) { const f = cleanup; cleanup = null; f(); } };

  /* ================= small UI bits ================= */
  const toastEl = $(".toast");
  let toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.hidden = false;
    toastEl.style.animation = "none"; void toastEl.offsetWidth; toastEl.style.animation = "";
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3200);
  }
  function burstAt(el, n = 14) {
    if (reduceMotion || !el) return;
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + Math.min(r.height / 2, 120);
    const em = ["🎬", "✨", "⭐", "🎧", "💥", "🐧", "⚡", "🎉"];
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.className = "burst"; s.textContent = em[i % em.length];
      s.style.left = cx + "px"; s.style.top = cy + "px";
      document.body.appendChild(s);
      const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 130;
      const an = s.animate([
        { transform: "translate(-50%,-50%) scale(.4)", opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1.1) rotate(${Math.random() * 120 - 60}deg)`, opacity: 0 },
      ], { duration: 900 + Math.random() * 400, easing: "cubic-bezier(.2,.8,.3,1)" });
      an.onfinish = () => s.remove();
    }
  }

  /* tooltips for <dfn> and rule chips */
  const tip = $(".tip");
  let tipFor = null;
  function showTip(el, text) {
    tip.textContent = text; tip.hidden = false; tipFor = el;
    if (el.classList.contains("rule")) el.setAttribute("aria-expanded", "true");
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight, vw = document.documentElement.clientWidth;
    const x = clamp(r.left + r.width / 2 - tw / 2, 10, vw - tw - 10) + scrollX;
    let y = r.bottom + 8;
    if (y + th > innerHeight - 10) y = r.top - th - 8;
    tip.style.left = x + "px"; tip.style.top = (y + scrollY) + "px";
  }
  function hideTip() {
    if (tip.hidden) return;
    tip.hidden = true;
    if (tipFor) tipFor.removeAttribute("aria-expanded");
    tipFor = null;
  }
  document.addEventListener("click", (e) => {
    const d = e.target.closest("dfn, .rule");
    if (d) {
      e.preventDefault();
      if (tipFor === d) { hideTip(); return; }
      const text = d.dataset.tip || GLOSS[d.dataset.k || d.textContent.trim()];
      if (text) showTip(d, text);
      return;
    }
    if (!e.target.closest(".tip")) hideTip();
  });
  addEventListener("scroll", hideTip, { passive: true });

  /* ================= map ================= */
  const mapEl = $(".map"), road = $(".road"), nodesEl = $(".nodes"), pixel = $(".pixel");
  const nodeEls = [], labelEls = [];
  let pos = [], cum = [], roadLen = 0;

  LEVELS.forEach((L) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "node" + (L.boss ? " boss" : "");
    b.style.setProperty("--c", L.c);
    b.innerHTML = `<span class="ring"></span>${L.lab ? "🧪" : esc(L.ver.slice(1))}${L.game ? '<span class="badge g">🎮</span>' : ""}${L.boss ? '<span class="badge k">👑</span>' : ""}`;
    b.setAttribute("aria-label", `${L.ver} ${L.name}${L.game ? ", mit Minispiel" : ""}`);
    b.addEventListener("click", () => openStation(L.id));
    const lab = document.createElement("button");
    lab.type = "button"; lab.className = "nlabel"; lab.tabIndex = -1;
    lab.style.setProperty("--c", L.c);
    lab.innerHTML = `<span>${esc(L.name)}</span><small></small>`;
    lab.addEventListener("click", () => openStation(L.id));
    nodesEl.append(b, lab);
    nodeEls.push(b); labelEls.push(lab);
  });

  function layout() {
    const W = mapEl.clientWidth, mobile = W < 560;
    const gap = mobile ? 104 : 112, top = 92, A = Math.min(W * 0.26, 170);
    pos = LEVELS.map((L, i) => ({ x: Math.round(W / 2 + OFFS[i] * A), y: top + i * gap }));
    const H = top + (LEVELS.length - 1) * gap + 70;
    mapEl.style.height = H + "px";
    const seg = (a, b) => { const m = (b.y - a.y) / 2; return ` C ${a.x} ${a.y + m}, ${b.x} ${b.y - m}, ${b.x} ${b.y}`; };
    let d = `M ${pos[0].x} ${pos[0].y}`;
    for (let i = 1; i < pos.length; i++) d += seg(pos[i - 1], pos[i]);
    road.setAttribute("viewBox", `0 0 ${W} ${H}`);
    road.setAttribute("width", W); road.setAttribute("height", H);
    road.innerHTML = `<path class="base" d="${d}"/><path class="dash" d="${d}"/><path class="done" d="${d}"/>`;
    // cumulative road length up to each node
    cum = [0];
    const tmp = document.createElementNS("http://www.w3.org/2000/svg", "path");
    road.appendChild(tmp);
    for (let i = 1; i < pos.length; i++) {
      tmp.setAttribute("d", `M ${pos[i - 1].x} ${pos[i - 1].y}` + seg(pos[i - 1], pos[i]));
      cum.push(cum[i - 1] + tmp.getTotalLength());
    }
    tmp.remove();
    roadLen = cum[cum.length - 1];
    LEVELS.forEach((L, i) => {
      const p = pos[i], n = nodeEls[i], lab = labelEls[i], r = L.boss ? 42 : 33;
      n.style.left = p.x + "px"; n.style.top = p.y + "px";
      const left = OFFS[i] > 0.1;
      lab.classList.toggle("l", left);
      lab.style.top = p.y + "px";
      if (left) { const right = p.x - r - 12; lab.style.left = "auto"; lab.style.right = (W - right) + "px"; lab.style.maxWidth = Math.min(180, right - 4) + "px"; }
      else { const l = p.x + r + 12; lab.style.right = "auto"; lab.style.left = l + "px"; lab.style.maxWidth = Math.min(180, W - l - 4) + "px"; }
    });
    updateRoad(true);
    placePixel(false);
  }

  function prefixDone() { let k = 0; while (k < LEVELS.length && done.has(LEVELS[k].id)) k++; return k; }
  function updateRoad(instant = false) {
    const p = $(".road .done");
    if (!p) return;
    const k = prefixDone();
    const len = k === 0 ? 0 : cum[k - 1];
    if (instant) p.style.transition = "none";
    p.style.strokeDasharray = `${roadLen} ${roadLen + 40}`;
    p.style.strokeDashoffset = String(roadLen - len + (k === 0 ? 30 : 0));
    if (instant) { void p.getBoundingClientRect(); p.style.transition = ""; }
  }
  function refreshNodes() {
    const nextIdx = LEVELS.findIndex((L) => !done.has(L.id));
    LEVELS.forEach((L, i) => {
      const n = nodeEls[i], isDone = done.has(L.id);
      n.classList.toggle("done", isDone);
      n.classList.toggle("next", i === nextIdx);
      let s = $(".badge.s", n);
      if (isDone && !s) { s = document.createElement("span"); s.className = "badge s"; s.textContent = "⭐"; n.appendChild(s); }
      if (!isDone && s) s.remove();
      $("small", labelEls[i]).textContent = isDone ? "⭐ geschafft" : L.game ? "🎮 Minispiel" : L.lab ? "Bonus · selber bauen" : L.boss ? "👑 Boss-Level" : L.lvl;
    });
    const pct = Math.round((done.size / LEVELS.length) * 100);
    $(".prog-txt").textContent = `⭐ ${done.size}/${LEVELS.length}`;
    $(".prog-bar i").style.width = pct + "%";
  }
  function placePixel(walk = true) {
    let idx = LEVELS.findIndex((L) => L.id === cur);
    if (idx < 0) idx = 0;
    const p = pos[idx];
    if (!p) return;
    const r = LEVELS[idx].boss ? 42 : 33, mw = pixel.offsetWidth || 66;
    if (!walk) pixel.style.transition = "none";
    pixel.style.left = (p.x - mw / 2) + "px";
    pixel.style.top = (p.y - r - mw + 16) + "px";
    if (!walk) { void pixel.offsetWidth; pixel.style.transition = ""; }
    if (walk && !reduceMotion) { pixel.classList.remove("walk"); void pixel.offsetWidth; pixel.classList.add("walk"); }
  }

  function markDone(id) {
    if (done.has(id)) return false;
    done.add(id);
    store.set("done", Array.from(done));
    refreshNodes(); updateRoad();
    if (cur === id) { const st = $(".p-star", panelIn); if (st) st.textContent = "⭐"; }
    if (done.size === LEVELS.length) setTimeout(celebrate, 700);
    return true;
  }
  function celebrate() {
    Snd.win();
    burstAt(pixel, 26);
    if (!reduceMotion) { pixel.classList.remove("party"); void pixel.offsetWidth; pixel.classList.add("party"); }
    toast("Alle 10 Stationen geschafft. Du kennst den Plan jetzt besser als die meisten Devs. 😎");
  }

  /* ================= panel ================= */
  const panel = $(".panel"), panelIn = $(".panel-in"), backdrop = $(".backdrop"), handle = $(".handle");
  function openSheet() {
    if (desktopMQ.matches) return;
    panel.classList.add("open"); backdrop.classList.add("show"); document.body.classList.add("lock");
  }
  function closeSheet() {
    stopActive();
    panel.classList.remove("open"); backdrop.classList.remove("show"); document.body.classList.remove("lock");
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }
  backdrop.addEventListener("click", closeSheet);
  panel.addEventListener("scroll", hideTip, { passive: true });
  (function sheetDrag() {
    let y0 = null;
    handle.addEventListener("pointerdown", (e) => { y0 = e.clientY; handle.setPointerCapture(e.pointerId); panel.style.transition = "none"; });
    handle.addEventListener("pointermove", (e) => { if (y0 == null) return; panel.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
    const end = (e) => {
      if (y0 == null) return;
      const dy = e.clientY - y0; y0 = null;
      panel.style.transition = ""; panel.style.transform = "";
      if (dy > 90) closeSheet();
    };
    handle.addEventListener("pointerup", end); handle.addEventListener("pointercancel", end);
  })();

  function nextOpenId() { const L = LEVELS.find((l) => !done.has(l.id)); return L ? L.id : LEVELS[0].id; }

  function renderWelcome() {
    stopActive();
    panel.style.setProperty("--c", "var(--lime)");
    const nid = nextOpenId(), nL = LEVELS.find((l) => l.id === nid);
    panelIn.innerHTML = `
      <div class="welcome"><img src="assets/mascot.webp" alt="" width="620" height="620"><div><b>Hi, ich bin Pixel.</b><p>Ich lauf mit dir durch den Release Plan. Tipp auf eine Station. Bei 🎮 wartet ein Minispiel, ganz unten der Spielplatz.</p></div></div>
      <div class="stats"><div><b>9</b><small>Level</small></div><div><b>4</b><small>Minispiele</small></div><div><b>1</b><small>Spielplatz</small></div></div>
      <p class="goal"><b>Die Idee:</b> Kurze Erklärvideos sind meistens gar kein klassisches Schneiden, sondern Bausteine mit genauem Timing. Also baut man sie mit Code: Die Stimme gibt den Takt vor, echte Messungen liefern die Zahlen, und die KI füllt nur noch die Vorlage aus.</p>
      <div class="p-nav"><button class="btn go" type="button" data-open="${nid}">${done.size ? "Weiter bei " + esc(nL.ver) : "Los geht's bei v0.1"} →</button></div>`;
  }

  function actionButton(L, next) {
    if (!next) return `<button class="btn go" type="button" data-home>Zur Karte</button>`;
    if (!L.game && !L.lab && !L.boss && !done.has(L.id)) return `<button class="btn go" type="button" data-read>✓ Gelesen, weiter zu ${esc(next.ver)}</button>`;
    return `<button class="btn go" type="button" data-open="${next.id}">Weiter zu ${esc(next.ver)} →</button>`;
  }

  function renderStation(L) {
    const i = LEVELS.indexOf(L), prev = LEVELS[i - 1], next = LEVELS[i + 1];
    panel.style.setProperty("--c", L.c);
    const body = L.lab ? '<div class="labhost"></div>' : L.game ? '<div class="game"></div>' : L.boss ? '<div class="run"></div>' : "";
    const openDetails = !(L.game || L.lab || L.boss);
    panelIn.innerHTML = `
      <div class="p-top"><span class="ver">${esc(L.ver)}</span><span class="lvl">${esc(L.lvl)}</span><span class="p-star">${done.has(L.id) ? "⭐" : ""}</span><button class="p-close" type="button" aria-label="Schließen">✕</button></div>
      <h2 class="p-title" tabindex="-1">${esc(L.name)}</h2>
      <p class="p-sub">${esc(L.sub)}</p>
      ${L.goal ? `<p class="goal"><b>Ziel:</b> ${L.goal}</p>` : ""}
      <p class="tldr"><span>tl;dr</span>${L.tldr}</p>
      ${L.extra || ""}
      ${body}
      ${L.pts ? `<details class="more"${openDetails ? " open" : ""}><summary>Alle Details · ${L.pts.length} Punkte</summary><ul>${L.pts.map(([t, h]) => `<li><b>${esc(t)}</b>${h}</li>`).join("")}</ul></details>` : ""}
      <div class="p-nav">${prev ? `<button class="btn" type="button" data-open="${prev.id}">← ${esc(prev.ver)}</button>` : ""}${actionButton(L, next)}</div>`;
    if (L.game) mountGame(L, $(".game", panelIn));
    if (L.boss) mountRun(L, $(".run", panelIn));
    if (L.lab) mountLab(L, $(".labhost", panelIn));
  }

  panelIn.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) { openStation(o.dataset.open); return; }
    if (e.target.closest("[data-read]")) {
      const L = LEVELS.find((l) => l.id === cur);
      if (L) { markDone(L.id); Snd.ok(); const n = LEVELS[LEVELS.indexOf(L) + 1]; if (n) openStation(n.id); }
      return;
    }
    if (e.target.closest("[data-home]")) { if (desktopMQ.matches) { cur = null; store.set("cur", null); history.replaceState(null, "", location.pathname); renderWelcome(); placePixel(true); } else closeSheet(); return; }
    if (e.target.closest(".p-close")) closeSheet();
  });

  function openStation(id, opts = {}) {
    const L = LEVELS.find((l) => l.id === id);
    if (!L) return;
    stopActive(); hideTip();
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    const moved = cur !== id;
    cur = id; store.set("cur", id);
    renderStation(L);
    panel.scrollTop = 0;
    openSheet();
    placePixel(moved);
    refreshNodes();
    if (!opts.fromHash) history.replaceState(null, "", "#" + id);
    if (!opts.quiet) Snd.pop();
    const h = $(".p-title", panelIn);
    if (h && !desktopMQ.matches) h.focus({ preventScroll: true });
  }

  /* ================= games ================= */
  function mountGame(L, el) {
    const G = GAMES[L.game];
    const head = (tag) => `<div class="g-head"><b>🎮 ${esc(G.title)}</b><span class="g-tag">${tag}</span></div>`;
    const intro = () => {
      el.innerHTML = `${head(done.has(L.id) ? "⭐ geschafft" : "Minispiel")}<p class="g-how">${G.how}</p><button class="btn go" type="button">${done.has(L.id) ? "Nochmal spielen" : "Spiel starten"}</button>`;
      $("button", el).addEventListener("click", start);
    };
    const start = () => {
      stopActive();
      if (Snd.on) Snd.ensure();
      el.innerHTML = head("läuft");
      const stage = document.createElement("div");
      el.appendChild(stage);
      let over = false;
      const api = {
        win: (msg) => { if (!over) { over = true; end(true, msg); } },
        lose: (msg) => { if (!over) { over = true; end(false, msg); } },
      };
      cleanup = G.run(stage, api) || null;
    };
    const end = (won, msg) => {
      stopActive();
      if (won) { const first = markDone(L.id); Snd.win(); if (first) burstAt(el); } else Snd.err();
      el.innerHTML = `${head(won ? "⭐ geschafft" : "nochmal?")}<div class="g-end"><div class="big">${won ? "🎉" : "💥"}</div><p>${msg}</p><button class="btn${won ? "" : " go"}" type="button">${won ? "Nochmal spielen" : "Nochmal versuchen"}</button></div>`;
      $("button", el).addEventListener("click", start);
    };
    intro();
  }

  const GAMES = {
    /* ---------- v0.2 Zeitraffer ---------- */
    zeit: {
      title: "Zeitraffer",
      how: "Der Download hat 17 Minuten gedauert, im Clip dürfen es höchstens 12 Sekunden sein. Tipp die Wartezeit-Zeilen an, um sie rauszuschneiden. Aber Finger weg von den Zeilen, in denen was passiert!",
      run(stage, api) {
        const rows = [
          { a: 1, t: 1.0, txt: "$ ollama pull demo-modell" },
          { a: 0, t: 191 },
          { a: 1, t: 1.5, txt: "pulling manifest ✓" },
          { a: 0, t: 340 },
          { a: 1, t: 2.0, txt: "download 100 % ✓" },
          { a: 0, t: 260 },
          { a: 1, t: 2.5, txt: ">>> erklär mir ein rechenzentrum" },
          { a: 0, t: 221 },
          { a: 1, t: 1.0, txt: "antwort fertig ✓" },
        ];
        const dur = (t) => `${Math.floor(t / 60)} min ${t % 60} s`;
        const real = rows.reduce((s, r) => s + r.t, 0);
        let lives = 3, over = false, timer = 0;
        stage.innerHTML = `
          <div class="zt-top"><div><small>echte Zeit</small><b>${mmss(real)}</b></div><div><small>im Clip, Ziel ≤ 0:12</small><b class="zt-clip">${mmss(real)}</b></div><div><small>Leben</small><b class="zt-lives">❤️❤️❤️</b></div></div>
          <ol class="zt-log">${rows.map((r, i) => `<li><button type="button" class="${r.a ? "act" : "idle"}" data-i="${i}">${r.a ? `<code>${esc(r.txt)}</code><span>${fmtNum(r.t)} s</span>` : `<span>⏳ ${dur(r.t)} nichts passiert</span><span>✂️</span>`}</button></li>`).join("")}</ol>
          <p class="g-note">Beispiel-Log. Ja, die Zahlen hier sind ausgedacht, ist ja ein Spiel.</p>`;
        stage.addEventListener("click", (e) => {
          const b = e.target.closest("button[data-i]");
          if (!b || over) return;
          const r = rows[+b.dataset.i];
          if (r.a) {
            lives--; Snd.err();
            b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake");
            $(".zt-lives", stage).textContent = "❤️".repeat(lives) + "🖤".repeat(3 - lives);
            if (lives <= 0) { over = true; timer = setTimeout(() => api.lose("Da ist was Wichtiges rausgeflogen. Ohne diese Zeilen versteht keiner, was passiert ist."), 500); }
            return;
          }
          if (r.cut) return;
          r.cut = true; Snd.snip();
          b.classList.add("cut");
          b.innerHTML = `<span>✂️ gerafft: ${dur(r.t)} → 0,5 s</span>`;
          const clip = rows.reduce((s, x) => s + (x.a ? x.t : x.cut ? 0.5 : x.t), 0);
          const c = $(".zt-clip", stage);
          c.textContent = mmss(clip);
          if (clip <= 12) {
            c.classList.add("ok"); over = true;
            timer = setTimeout(() => api.win(`17 Minuten → ${mmss(clip)} im Clip. Genau das macht der Terminal-Player automatisch, und die Live-Uhr zeigt trotzdem die echte Zeit an.`), 600);
          }
        });
        return () => clearTimeout(timer);
      },
    },

    /* ---------- v0.4 Türsteher ---------- */
    tuer: {
      title: "Türsteher",
      how: "Du bist der Schema-Validator. Die KI schickt dir Storyboard-Karten: Wisch nach rechts, wenn eine rein darf, nach links, wenn nicht. Mindestens 6 von 8 richtig.",
      run(stage, api) {
        const items = shuffle([
          { code: "countup-timer\nto: $metrics.duration_s", ok: true, why: "Die Zahl kommt aus $metrics. Darf rein." },
          { code: "metric-bar-chart\nvalue: 42", ok: false, why: "42 steht nirgends in den Messdaten. Ausgedacht!" },
          { code: 'stacked-fact-cards\ntext: "kostenlos"', ok: true, why: "Keine Zahl, echte Komponente. Passt." },
          { code: "countup-timer\nto: $metrics.speed", ok: false, why: "$metrics.speed gibt's nicht. Da sind nur duration_s, size_gb und tokens_per_s." },
          { code: "{strike} → Wort 12", ok: false, why: "Das Skript hat nur 9 Wörter. Der Marker zeigt ins Leere." },
          { code: "compare-strikethrough\nnew: $metrics.size_gb", ok: true, why: "Sauber auf die Messdaten verwiesen. Rein damit." },
          { code: 'explosion-3000\nsize: "max"', ok: false, why: "Diese Komponente gibt es nicht im Kit. Sorry, keine Explosionen." },
          { code: "{pop} → Wort 3", ok: true, why: "Wort 3 existiert, der Marker passt." },
        ]);
        let k = 0, right = 0, busy = false, timer = 0;
        stage.innerHTML = `
          <div class="ts-info"><pre>$metrics = {
  duration_s: 98,
  size_gb: 7.9,
  tokens_per_s: 1.86
}
Skript: 9 Wörter</pre><ul><li>Zahlen nur aus $metrics</li><li>Marker zeigen auf ein echtes Wort</li><li>Nur Komponenten aus dem Kit</li></ul></div>
          <div class="ts-deck"></div>
          <div class="ts-btns"><button class="btn" type="button" data-v="0">⛔ raus</button><span class="count"></span><button class="btn go" type="button" data-v="1">✅ rein</button></div>
          <p class="ts-fb">Wisch die Karte oder tipp einen Knopf. Pfeiltasten ← → gehen auch.</p>`;
        const deck = $(".ts-deck", stage), fb = $(".ts-fb", stage), cnt = $(".count", stage);
        function show() {
          deck.innerHTML = `<div class="ts-card"><span class="stamp in">REIN</span><span class="stamp out">RAUS</span><div><small>Karte ${k + 1} von ${items.length}</small>${esc(items[k].code).replace(/\n/g, "<br>")}</div></div>`;
          cnt.textContent = `${k + 1}/${items.length}`;
          swipe($(".ts-card", deck));
        }
        function answer(v) {
          if (busy) return;
          busy = true;
          const it = items[k], card = $(".ts-card", deck), ok = v === it.ok;
          if (ok) right++;
          ok ? Snd.ok() : Snd.err();
          $(v ? ".stamp.in" : ".stamp.out", card).style.opacity = 1;
          card.style.transition = "transform .4s, opacity .4s";
          card.style.transform = `translateX(${v ? 130 : -130}%) rotate(${v ? 18 : -18}deg)`;
          card.style.opacity = "0";
          fb.className = "ts-fb " + (ok ? "ok" : "bad");
          fb.textContent = (ok ? "✓ Richtig: " : "✗ Ups: ") + it.why;
          timer = setTimeout(() => {
            k++; busy = false;
            if (k < items.length) { show(); return; }
            if (right >= 6) api.win(`${right} von ${items.length} richtig. So streng ist der Validator in v0.4 auch, nur in Millisekunden.`);
            else api.lose(`${right} von ${items.length} richtig. Für den Türsteher-Job brauchst du 6.`);
          }, 1700);
        }
        function swipe(card) {
          let x0 = null, dx = 0;
          card.addEventListener("pointerdown", (e) => { if (busy) return; x0 = e.clientX; dx = 0; card.setPointerCapture(e.pointerId); card.style.transition = "none"; });
          card.addEventListener("pointermove", (e) => {
            if (x0 == null) return;
            dx = e.clientX - x0;
            card.style.transform = `translateX(${dx}px) rotate(${dx / 14}deg)`;
            $(".stamp.in", card).style.opacity = clamp(dx / 80, 0, 1);
            $(".stamp.out", card).style.opacity = clamp(-dx / 80, 0, 1);
          });
          const end = () => {
            if (x0 == null) return;
            x0 = null;
            if (Math.abs(dx) > 70) { answer(dx > 0); return; }
            card.style.transition = "transform .25s"; card.style.transform = "";
            $$(".stamp", card).forEach((s) => { s.style.opacity = 0; });
          };
          card.addEventListener("pointerup", end); card.addEventListener("pointercancel", end);
        }
        $$(".ts-btns button", stage).forEach((b) => b.addEventListener("click", () => answer(b.dataset.v === "1")));
        const key = (e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); answer(true); }
          if (e.key === "ArrowLeft") { e.preventDefault(); answer(false); }
        };
        document.addEventListener("keydown", key);
        show();
        return () => { clearTimeout(timer); document.removeEventListener("keydown", key); };
      },
    },

    /* ---------- v0.5 Ducking ---------- */
    duck: {
      title: "Ducking",
      how: "Die pinken Blöcke sind die Stimme. Halt den Knopf gedrückt, solange ein Block durch die Linie läuft, und lass los, wenn keiner spricht. Mindestens 75 % Treffer. Mit 🔊 oben rechts hörst du die Musik wegducken.",
      run(stage, api) {
        const DUR = 16, SEG = [[1.2, 3.0], [3.8, 6.2], [7.0, 7.8], [8.8, 11.6], [12.4, 14.6]];
        stage.innerHTML = `
          <div class="dk-hud"><span>Treffer: <b class="dk-score">–</b></span><span class="dk-time">${DUR} s</span></div>
          <div class="dk-canvas-wrap"><canvas></canvas><span class="dk-lab" style="top:6px">STIMME</span><span class="dk-lab" style="top:90px">MUSIK</span><div class="dk-count">3</div></div>
          <button class="dk-hold" type="button">Gedrückt halten: Musik runter</button>
          <p class="g-note">Leertaste geht auch.</p>`;
        const cv = $("canvas", stage), g = cv.getContext("2d"), btn = $(".dk-hold", stage), countEl = $(".dk-count", stage);
        const scoreEl = $(".dk-score", stage), timeEl = $(".dk-time", stage);
        let hold = false, raf = 0, t0 = 0, last = 0, good = 0, total = 0, hist = [], timers = [], running = false;
        const audio = Snd.on && Snd.ensure() ? duckAudio(SEG) : null;
        const voiceAt = (t) => SEG.some(([a, b]) => t >= a && t < b);
        const nearEdge = (t) => SEG.some(([a, b]) => Math.abs(t - a) < 0.2 || Math.abs(t - b) < 0.2);
        function size() {
          const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
          cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
          g.setTransform(d, 0, 0, d, 0, 0);
        }
        size();
        const rr = (x, y, w, h, r) => { if (w <= 0) return; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
        function draw(t) {
          const W = cv.clientWidth, H = cv.clientHeight, head = W * 0.3, pxs = W / 4.2;
          g.clearRect(0, 0, W, H);
          g.fillStyle = "#1a1626"; rr(8, 22, W - 16, 56, 10); rr(8, 106, W - 16, 56, 10);
          SEG.forEach(([a, b]) => {
            const x0 = Math.max(8, head + (a - t) * pxs), x1 = Math.min(W - 8, head + (b - t) * pxs);
            if (x1 <= x0) return;
            g.fillStyle = t >= a && t < b ? "#ff4fa3" : "#ff4fa38c";
            rr(x0, 30, x1 - x0, 40, 8);
            g.fillStyle = "#14111f55";
            for (let x = x0 + 6; x < x1 - 4; x += 7) { const h = 8 + 20 * Math.abs(Math.sin(x * 0.37 + a)); g.fillRect(x, 50 - h / 2, 3, h); }
          });
          g.fillStyle = "#c6ff3d33"; g.fillRect(head, 114, W - 8 - head, 40);
          g.fillStyle = "#c6ff3d";
          const step = Math.ceil(pxs / 50) + 1;
          for (const [ht, h] of hist) {
            const x = head + (ht - t) * pxs;
            if (x < 8 || x > head) continue;
            const lv = h ? 0.22 : 1;
            g.fillRect(x, 154 - 40 * lv, step, 40 * lv);
          }
          const okNow = hold === voiceAt(t) || nearEdge(t);
          g.fillStyle = t < 0 ? "#ffffff88" : okNow ? "#3ddc84" : "#ff4d4d";
          g.fillRect(head - 1.5, 12, 3, H - 20);
        }
        const down = (e) => { if (e) e.preventDefault(); if (hold) return; hold = true; btn.classList.add("on"); if (audio) audio.duck(true); };
        const up = () => { if (!hold) return; hold = false; btn.classList.remove("on"); if (audio) audio.duck(false); };
        btn.addEventListener("pointerdown", down);
        btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up); btn.addEventListener("pointerleave", up);
        btn.addEventListener("contextmenu", (e) => e.preventDefault());
        btn.addEventListener("click", (e) => e.preventDefault());
        const kd = (e) => { if (e.code === "Space") { e.preventDefault(); if (!e.repeat) down(); } };
        const ku = (e) => { if (e.code === "Space") { e.preventDefault(); up(); } };
        document.addEventListener("keydown", kd); document.addEventListener("keyup", ku);
        addEventListener("resize", size);
        function frame(now) {
          const t = (now - t0) / 1000;
          const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
          last = now;
          if (t >= 0.4 && t <= DUR - 0.4) { total += dt; if (hold === voiceAt(t) || nearEdge(t)) good += dt; }
          hist.push([t, hold]);
          while (hist.length && hist[0][0] < t - 3) hist.shift();
          draw(t);
          const sc = total ? Math.round((100 * good) / total) : 0;
          scoreEl.textContent = total ? sc + " %" : "–";
          timeEl.textContent = Math.max(0, Math.ceil(DUR - t)) + " s";
          if (t >= DUR) {
            running = false;
            if (audio) audio.stop();
            if (sc >= 75) api.win(`${sc} % Treffer. Genau so drückt sidechaincompress die Musik weg, nur automatisch und auf die Millisekunde.`);
            else api.lose(`${sc} % Treffer. Für den Mix brauchst du 75 %. Tipp: auf die Linie schauen, nicht auf den Knopf.`);
            return;
          }
          raf = requestAnimationFrame(frame);
        }
        draw(-0.6);
        [["2", 600], ["1", 1200], ["", 1800]].forEach(([txt, ms]) => timers.push(setTimeout(() => {
          if (txt) { countEl.textContent = txt; Snd.tick(); return; }
          countEl.remove(); running = true; t0 = performance.now(); last = 0;
          if (audio) audio.start();
          raf = requestAnimationFrame(frame);
        }, ms)));
        Snd.tick();
        return () => {
          cancelAnimationFrame(raf); timers.forEach(clearTimeout);
          document.removeEventListener("keydown", kd); document.removeEventListener("keyup", ku);
          removeEventListener("resize", size);
          if (audio && running) audio.stop();
        };
      },
    },

    /* ---------- v0.6 Layout-Check ---------- */
    qa: {
      title: "Layout-Check",
      how: "Du bist der Prüf-Roboter aus v0.6. Runde 1: Mach die Überschrift so groß wie möglich, ohne dass etwas rausragt. Runde 2: Schieb den Untertitel dahin, wo er nichts verdeckt.",
      run(stage, api) {
        stage.innerHTML = `
          <div class="qa">
            <div class="qa-frame">
              <div class="qa-safe"></div>
              <div class="qa-head"><span>Schneller</span><span>als</span><span>die</span><span>Cloud?</span></div>
              <div class="qa-term">$ ollama run demo-modell<br>&gt;&gt;&gt; erklär mir ein rechenzentrum<br>thinking...<br>Ein Rechenzentrum ist ein<br>speziell gesichertes Gebäude,<br>in dem Server laufen.</div>
              <div class="qa-sub" tabindex="0" role="slider" aria-label="Untertitel verschieben" aria-valuemin="0" aria-valuemax="387" style="display:none">Antwort <mark>in</mark> drei Sätzen</div>
              <div class="qa-ui">TikTok-Buttons liegen hier</div>
              <div class="qa-hit"></div>
              <span class="qa-tag"></span>
            </div>
            <div class="qa-side"></div>
          </div>`;
        const frame = $(".qa-frame", stage), head = $(".qa-head", stage), spans = $$(".qa-head span", stage);
        const term = $(".qa-term", stage), sub = $(".qa-sub", stage), hit = $(".qa-hit", stage), tag = $(".qa-tag", stage), side = $(".qa-side", stage);
        const TERM = [160, 290], UI = 367, SUBH = 40;
        let timer = 0, passed1 = false;
        const setChecks = (m) => Object.entries(m).forEach(([k, v]) => { const li = $(`.qa-checks [data-k="${k}"]`, side); if (li) li.classList.toggle("ok", v); });
        const headBottom = () => head.getBoundingClientRect().bottom - frame.getBoundingClientRect().top;

        /* round 1 */
        side.innerHTML = `
          <p class="qa-round">Runde 1 von 2</p><p class="qa-task">Überschrift einpassen</p>
          <label>Schriftgröße: <b class="qa-fs"></b><input type="range" min="14" max="52" step="1" value="46"></label>
          <ul class="qa-checks"><li data-k="w">Kein Wort ragt raus</li><li data-k="t">Berührt das Terminal nicht</li><li data-k="r">Groß genug zum Lesen (ab 22 px)</li></ul>
          <div class="qa-next"></div><p class="qa-log"></p>`;
        const range = $("input", side), fsEl = $(".qa-fs", side), log = $(".qa-log", side), nextBox = $(".qa-next", side);
        function check1() {
          const fs = +range.value;
          head.style.fontSize = fs + "px"; fsEl.textContent = fs + " px";
          const room = head.clientWidth;
          let maxW = 0;
          spans.forEach((s) => { const w = s.getBoundingClientRect().width; maxW = Math.max(maxW, w); s.classList.toggle("over", w > room + 0.5); });
          const over = Math.ceil(maxW - room), hb = headBottom();
          const okW = over <= 0, okT = hb <= TERM[0] - 4, okR = fs >= 22;
          setChecks({ w: okW, t: okT, r: okR });
          const all = okW && okT && okR;
          head.classList.toggle("bad", !all); head.classList.toggle("good", all);
          tag.className = "qa-tag" + (all ? " good" : "");
          tag.textContent = !okW ? `overflow +${over} px` : !okT ? "berührt Terminal" : !okR ? "zu klein" : "passt ✓";
          tag.style.top = clamp(hb + 6, 6, 400) + "px";
          log.textContent = `font-size: ${fs}px\nlängstes Wort: ${Math.round(maxW)} px\nPlatz: ${room} px`;
          if (all && !passed1) {
            passed1 = true; Snd.ok();
            nextBox.innerHTML = '<button class="btn go" type="button">Runde 2 →</button>';
            $("button", nextBox).addEventListener("click", round2);
          } else if (!all && passed1) { passed1 = false; nextBox.innerHTML = ""; }
        }
        range.addEventListener("input", check1);
        check1();

        /* round 2 */
        function round2() {
          range.disabled = true;
          side.innerHTML = `
            <p class="qa-round">Runde 2 von 2</p><p class="qa-task">Untertitel verschieben</p>
            <p class="g-how">Die KI hat den Untertitel mitten aufs Terminal gelegt. Zieh den schwarzen Balken hoch oder runter (Pfeiltasten gehen auch).</p>
            <ul class="qa-checks"><li data-k="t">Verdeckt das Terminal nicht</li><li data-k="h">Verdeckt die Überschrift nicht</li><li data-k="u">Nicht unter den TikTok-Buttons</li></ul>
            <p class="qa-log"></p>`;
          const log2 = $(".qa-log", side);
          tag.textContent = "";
          head.classList.remove("bad", "good");
          sub.style.display = "";
          let top = 232;
          const hb = headBottom();
          function check2(final) {
            sub.style.top = top + "px";
            sub.setAttribute("aria-valuenow", String(Math.round(top)));
            const s0 = top, s1 = top + SUBH;
            const okT = s0 >= TERM[1] + 2 || s1 <= TERM[0] - 2, okH = s0 >= hb + 2, okU = s1 <= UI;
            setChecks({ t: okT, h: okH, u: okU });
            const all = okT && okH && okU;
            sub.classList.toggle("bad", !all); sub.classList.toggle("good", all);
            let box = null;
            if (!okT) box = [Math.max(s0, TERM[0]), Math.min(s1, TERM[1])];
            else if (!okH) box = [s0, Math.min(s1, hb)];
            else if (!okU) box = [Math.max(s0, UI), s1];
            if (box && box[1] > box[0]) { hit.style.display = "block"; hit.style.left = "12px"; hit.style.width = "216px"; hit.style.top = box[0] + "px"; hit.style.height = (box[1] - box[0]) + "px"; }
            else hit.style.display = "none";
            tag.className = "qa-tag" + (all ? " good" : "");
            tag.textContent = all ? "frei ✓" : `Kollision ${Math.round(box ? box[1] - box[0] : 0)} px`;
            tag.style.top = clamp(s0 - 20, 4, 400) + "px";
            log2.textContent = `top: ${Math.round(s0)}px, bottom: ${Math.round(s1)}px\nTerminal: ${TERM[0]} bis ${TERM[1]}px\nTikTok-Zone ab ${UI}px`;
            if (final && all) { clearTimeout(timer); timer = setTimeout(() => api.win("Beide Runden sauber. In v0.6 misst der Browser das automatisch für jeden wichtigen Frame, mit genau diesen Checks."), 450); }
          }
          let y0 = null, top0 = 0;
          sub.addEventListener("pointerdown", (e) => { y0 = e.clientY; top0 = top; sub.setPointerCapture(e.pointerId); });
          sub.addEventListener("pointermove", (e) => { if (y0 == null) return; top = clamp(top0 + e.clientY - y0, 0, 427 - SUBH); check2(false); });
          const end = () => { if (y0 == null) return; y0 = null; check2(true); };
          sub.addEventListener("pointerup", end); sub.addEventListener("pointercancel", end);
          sub.addEventListener("keydown", (e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            top = clamp(top + (e.key === "ArrowUp" ? -4 : 4), 0, 427 - SUBH);
            check2(false);
            clearTimeout(timer); timer = setTimeout(() => check2(true), 700);
          });
          check2(false);
          Snd.whoosh();
        }
        return () => clearTimeout(timer);
      },
    },
  };

  /* music + babble voice for the ducking game */
  function duckAudio(SEG) {
    const c = Snd.ctx, bus = c.createGain(), music = c.createGain(), voice = c.createGain();
    bus.connect(Snd.master); music.connect(bus); voice.connect(bus);
    music.gain.value = 0.22; voice.gain.value = 0.6;
    const beat = 60 / 112, bassNotes = [55, 55, 65.41, 49];
    let timer = 0, next = 0, step = 0, startT = 0;
    function kick(t) {
      const o = c.createOscillator(), gg = c.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      gg.gain.setValueAtTime(0.9, t); gg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(gg); gg.connect(music); o.start(t); o.stop(t + 0.2);
    }
    function hat(t) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), gg = c.createGain();
      s.buffer = Snd.noiseBuf(); f.type = "highpass"; f.frequency.value = 7000;
      gg.gain.setValueAtTime(0.16, t); gg.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      s.connect(f); f.connect(gg); gg.connect(music); s.start(t, Math.random() * 0.5); s.stop(t + 0.06);
    }
    function bass(t, f) {
      const o = c.createOscillator(), fl = c.createBiquadFilter(), gg = c.createGain();
      o.type = "sawtooth"; o.frequency.value = f; fl.type = "lowpass"; fl.frequency.value = 420;
      gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.32, t + 0.02); gg.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.9);
      o.connect(fl); fl.connect(gg); gg.connect(music); o.start(t); o.stop(t + beat);
    }
    function sched() {
      while (next < c.currentTime + 0.25) {
        if (step % 2 === 0) { kick(next); bass(next, bassNotes[Math.floor(step / 8) % 4]); } else hat(next);
        next += beat / 2; step++;
      }
    }
    function babble(a, b) {
      const VOW = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [570, 840], [440, 1020]];
      const o = c.createOscillator(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), gg = c.createGain();
      o.type = "sawtooth"; f1.type = f2.type = "bandpass"; f1.Q.value = 5; f2.Q.value = 7; gg.gain.value = 0;
      o.connect(f1); o.connect(f2); f1.connect(gg); f2.connect(gg); gg.connect(voice);
      const s0 = startT + a, s1 = startT + b;
      let t = s0;
      gg.gain.setValueAtTime(0.0001, s0);
      while (t < s1 - 0.06) {
        const d = 0.12 + Math.random() * 0.1, v = VOW[Math.floor(Math.random() * VOW.length)];
        f1.frequency.setValueAtTime(v[0], t); f2.frequency.setValueAtTime(v[1], t);
        o.frequency.setValueAtTime(125 + Math.random() * 55, t);
        gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(1, t + 0.03); gg.gain.exponentialRampToValueAtTime(0.04, t + d);
        t += d;
      }
      gg.gain.setValueAtTime(0, s1);
      o.start(s0); o.stop(s1 + 0.05);
    }
    return {
      start() { startT = c.currentTime + 0.05; next = startT; SEG.forEach(([a, b]) => babble(a, b)); sched(); timer = setInterval(sched, 60); },
      duck(on) { music.gain.setTargetAtTime(on ? 0.05 : 0.22, c.currentTime, 0.03); },
      stop() { clearInterval(timer); bus.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => bus.disconnect(), 500); },
    };
  }

  /* ================= boss: run the pipeline ================= */
  function mountRun(L, el) {
    const STEPS = [
      ["record", "✓ 1 Terminal-Log, 1 Aufnahme, 3 Messwerte"],
      ["compile", "✓ Schema ok, 0 erfundene Zahlen"],
      ["qa", "✓ alle Frames geprüft, 0 Overflows"],
      ["render", "✓ clip.mp4, 1080×1920"],
    ];
    const gd = GAME_IDS.filter((id) => done.has(id)).length;
    el.innerHTML = `
      <div class="g-head"><b>⚔️ Boss-Kampf: Pipeline starten</b><span class="g-tag">${done.has(L.id) ? "⭐ besiegt" : "Boss"}</span></div>
      <p class="g-how">Einmal alles von vorne bis hinten. Den Boss-Stern gibt's, wenn du vorher alle 4 Minispiele geschafft hast (${gd}/4).</p>
      <button class="btn go" type="button">▶ Pipeline starten</button>
      <ol>${STEPS.map(([n]) => `<li><code>${n}</code><i></i><span></span></li>`).join("")}</ol>
      <p class="out"></p>`;
    const btn = $("button", el), lis = $$("li", el), out = $(".out", el);
    let timers = [];
    btn.addEventListener("click", () => {
      timers.forEach(clearTimeout); timers = [];
      btn.disabled = true; out.innerHTML = "";
      lis.forEach((li) => { li.style.setProperty("--w", "0%"); $("span", li).textContent = ""; });
      STEPS.forEach(([, msg], i) => {
        timers.push(setTimeout(() => { lis[i].style.setProperty("--w", "100%"); Snd.tick(); }, 80 + i * 800));
        timers.push(setTimeout(() => { $("span", lis[i]).textContent = msg; Snd.pop(); }, 800 + i * 800));
      });
      timers.push(setTimeout(() => {
        btn.disabled = false; btn.textContent = "▶ Nochmal ausführen";
        const missing = GAME_IDS.filter((id) => !done.has(id));
        if (!missing.length) {
          const first = markDone(L.id);
          Snd.win(); if (first) burstAt(el);
          out.textContent = "👑 Boss besiegt! Und wenn du nochmal startest: gleicher Input, gleiches Video, Bit für Bit.";
        } else {
          out.innerHTML = `Pipeline läuft. Für den Boss-Stern fehlen noch: ${missing.map((id) => { const M = LEVELS.find((l) => l.id === id); return `<button class="link" type="button" data-open="${id}">${esc(M.ver)} ${esc(GAMES[M.game].title)}</button>`; }).join(", ")}`;
        }
      }, 800 + STEPS.length * 800));
    });
    cleanup = () => timers.forEach(clearTimeout);
  }

  /* ================= lab: script DSL playground ================= */
  const MARKERS = { strike: "compare-strikethrough", pop: "stacked-fact-cards", count: "countup-timer", wipe: "pixel-wipe-transition" };
  const PRESETS = [
    ["Speicher-Diät", "Das Modell wiegt {strike}[25 GB|fünfundzwanzig Gigabyte], komprimiert nur noch {pop}[7,9 GB|sieben Komma neun Gigabyte]."],
    ["Countdown", "Mit Überlegen kam die Antwort nach {count}[91 s|einundneunzig Sekunden]. {wipe}Ohne Überlegen nach {count}[26 s|sechsundzwanzig Sekunden]."],
    ["Hype", "{pop}Lokal. {pop}Privat. {strike}Cloud? {wipe}Alles bleibt auf {pop}deinem Rechner."],
  ];

  function parseDSL(src) {
    const words = [], errs = [];
    let pending = null, m;
    const re = /\{([^{}\s]*)\}|\[([^[\]|]+)\|([^[\]]+)\]|([^\s{}[\]]+)|([{}[\]])/g;
    while ((m = re.exec(src))) {
      if (m[1] !== undefined) {
        const name = m[1].toLowerCase();
        if (!MARKERS[name]) { errs.push(`{${m[1]}} kenne ich nicht. Erlaubt sind {strike}, {pop}, {count} und {wipe}.`); continue; }
        if (pending) errs.push(`Zwei Marker direkt hintereinander: {${pending}} wird von {${name}} überschrieben.`);
        pending = name; continue;
      }
      if (m[5]) { errs.push(`Da ist eine Klammer „${m[5]}“ ohne Partner.`); continue; }
      const bracket = m[2] !== undefined;
      const d = bracket ? m[2].trim() : m[4], s = bracket ? m[3].trim() : m[4];
      if (!bracket && /^[.,!?;:…]+$/.test(d) && words.length) { const w = words[words.length - 1]; w.d += d; w.s += d; continue; }
      const w = { d, s, cue: pending };
      pending = null;
      if (w.cue === "count" && !/\d/.test(d)) errs.push(`{count} braucht eine Zahl, „${d}“ hat keine.`);
      words.push(w);
    }
    if (pending) errs.push(`{${pending}} steht ganz am Ende und zeigt ins Leere.`);
    let t = 0.3, spoken = "";
    words.forEach((w, i) => {
      w.i = i;
      const letters = w.s.replace(/[^\p{L}\p{N}]/gu, "").length;
      w.t0 = t; w.t1 = t + 0.14 + letters * 0.058;
      t = w.t1 + (/[.!?…]$/.test(w.s) ? 0.38 : /[,;:]$/.test(w.s) ? 0.2 : 0.04);
      if (spoken) spoken += " ";
      w.c0 = spoken.length; spoken += w.s; w.c1 = spoken.length;
    });
    return { words, errs, spoken, total: t + 0.7, cues: words.filter((w) => w.cue) };
  }

  function cardText(w, p) {
    const d = w.d.replace(/[.,!?;:…]+$/, "");
    return w.cue === "count" ? countText(d, p) : d;
  }
  function countText(d, p) {
    const m = d.match(/\d+(?:[.,]\d+)?/);
    if (!m) return d;
    const sep = m[0].includes(",") ? "," : ".", dec = (m[0].split(/[.,]/)[1] || "").length;
    const v = parseFloat(m[0].replace(",", ".")) * (1 - Math.pow(1 - p, 3));
    return d.replace(m[0], v.toFixed(dec).replace(".", sep));
  }

  function mountLab(L, el) {
    el.innerHTML = `
      <div class="lab-ed">
        <label for="labsrc">Dein Skript</label>
        <textarea id="labsrc" spellcheck="false" rows="3"></textarea>
        <div class="lab-presets">${PRESETS.map(([n], i) => `<button type="button" data-p="${i}">${esc(n)}</button>`).join("")}</div>
        <p class="lab-help"><code>{strike}</code> streicht durch, <code>{pop}</code> lässt aufpoppen, <code>{count}</code> zählt hoch, <code>{wipe}</code> macht einen Szenenwechsel. Und bei <code>[7,9 GB|sieben Komma neun Gigabyte]</code> steht links, was man sieht, rechts, was die Stimme sagt.</p>
        <ul class="lab-errs"></ul>
      </div>
      <div class="lab-view">
        <div class="phone"><div class="ph-stage"></div><div class="ph-wipe"></div><div class="ph-sub"></div><span class="ph-badge">Vorschau</span></div>
        <div class="lab-ctrl"><button class="lab-play" type="button" aria-label="Abspielen">▶</button><input class="lab-scrub" type="range" min="0" max="1000" value="0" aria-label="Zeit"><span class="lab-time">0,0 s</span></div>
        <label class="lab-tts" hidden><input type="checkbox"> 🔊 vorlesen lassen (Browser-Stimme)</label>
      </div>
      <p class="lab-spoken"><small>Die Stimme liest:</small><span></span></p>
      <details class="more lab-json"><summary>Storyboard-JSON · das füllt später die KI aus</summary><pre></pre></details>`;
    const ta = $("textarea", el), errsEl = $(".lab-errs", el), stage = $(".ph-stage", el), wipe = $(".ph-wipe", el), subEl = $(".ph-sub", el);
    const playBtn = $(".lab-play", el), scrub = $(".lab-scrub", el), timeEl = $(".lab-time", el), spokenEl = $(".lab-spoken span", el), pre = $("pre", el);
    const ttsLabel = $(".lab-tts", el), ttsBox = $(".lab-tts input", el);
    const hasTTS = "speechSynthesis" in window && typeof SpeechSynthesisUtterance === "function";
    if (hasTTS) { ttsLabel.hidden = false; speechSynthesis.getVoices(); }
    const COLORS = ["#c6ff3d", "#ff4fa3", "#b69cff", "#5ad1ff"];
    const cells = [];
    for (let r = 0; r < 10; r++) for (let c = 0; c < 6; c++) {
      const i = document.createElement("i");
      i.style.background = COLORS[(r + c) % 4];
      wipe.appendChild(i);
      cells.push({ el: i, th: ((c + r * 0.55) / 10.5) * 0.55 + Math.random() * 0.1 });
    }
    let P = parseDSL(""), t = 0, playing = false, raf = 0, base = 0, baseT = 0, prevT = 0, lastKey = null, lastSub = null, wipeOn = false;
    let anchorMax = Infinity, gotBoundary = false, speechDone = true, deb = 0;

    function reparse() {
      P = parseDSL(ta.value);
      store.set("lab", ta.value);
      const nCues = P.cues.length;
      errsEl.innerHTML = P.errs.length
        ? P.errs.map((e) => `<li>⚠ ${esc(e)}</li>`).join("")
        : P.words.length ? `<li class="ok">✓ Validator: alles sauber. ${P.words.length} Wörter, ${nCues} Marker.</li>` : "";
      spokenEl.textContent = P.spoken || "…";
      pre.textContent = JSON.stringify({
        spoken: P.spoken,
        words: P.words.map((w) => ({ i: w.i, display: w.d, spoken: w.s === w.d ? undefined : w.s, t0: +w.t0.toFixed(2), t1: +w.t1.toFixed(2) })),
        cues: P.cues.map((w) => ({ at: "word:" + w.i, t: +w.t0.toFixed(2), component: MARKERS[w.cue], text: w.d })),
      }, null, 2);
      pause(); t = 0; lastKey = null; lastSub = null; render();
    }
    function sfxFor(cue) { ({ pop: () => Snd.pop(), strike: () => Snd.slash(), count: () => Snd.tick(), wipe: () => Snd.whoosh() })[cue](); }
    function render() {
      const T = P.total || 1;
      scrub.value = String(Math.round((t / T) * 1000));
      timeEl.textContent = fmtNum(t) + " s";
      let idx = -1;
      for (const w of P.words) { if (w.t0 <= t) idx = w.i; else break; }
      let cards = [], wipeT = -9;
      for (const w of P.cues) { if (w.t0 > t) break; if (w.cue === "wipe") { cards = []; wipeT = w.t0; } else cards.push(w); }
      const shown = cards.slice(-3), key = shown.map((w) => w.i).join(",");
      if (key !== lastKey) {
        lastKey = key;
        stage.innerHTML = shown.length
          ? shown.map((w) => `<div class="ph-card ${w.cue}" data-i="${w.i}">${esc(cardText(w, 0))}</div>`).join("")
          : `<div class="ph-empty">${P.words.length ? (P.cues.length ? "▶ drücken" : "Füg einen Marker ein, z.B. {pop}") : "Schreib was ins Feld"}</div>`;
      }
      $$(".ph-card.count", stage).forEach((c) => { const w = P.words[+c.dataset.i]; c.textContent = cardText(w, clamp((t - w.t0) / 0.9, 0, 1)); });
      const wp = (t - wipeT) / 0.7;
      if (wp >= 0 && wp <= 1.05) { wipeOn = true; cells.forEach((c) => { c.el.style.opacity = wp > c.th && wp < c.th + 0.42 ? "1" : "0"; }); }
      else if (wipeOn) { wipeOn = false; cells.forEach((c) => { c.el.style.opacity = "0"; }); }
      const start = Math.floor(Math.max(idx, 0) / 4) * 4, subKey = start + ":" + idx;
      if (subKey !== lastSub) {
        lastSub = subKey;
        subEl.innerHTML = P.words.slice(start, start + 4).map((w) => `<span class="${w.i === idx ? "on" : ""}">${esc(w.d)}</span>`).join("");
      }
    }
    function loop(now) {
      t = baseT + (now - base) / 1000;
      if (gotBoundary) t = Math.min(t, anchorMax);
      for (const w of P.cues) if (w.t0 > prevT && w.t0 <= t) sfxFor(w.cue);
      prevT = t;
      if (t >= P.total && (!gotBoundary || speechDone)) { t = P.total; render(); pause(); finished(); return; }
      if (t > P.total) t = P.total;
      render();
      raf = requestAnimationFrame(loop);
    }
    function play() {
      if (!P.words.length) return;
      if (t >= P.total - 0.05) t = 0;
      playing = true; base = performance.now(); baseT = t; prevT = t - 0.001;
      playBtn.textContent = "❚❚"; playBtn.setAttribute("aria-label", "Pause");
      gotBoundary = false; anchorMax = Infinity; speechDone = true;
      if (hasTTS && ttsBox.checked && t < 0.05) speak();
      raf = requestAnimationFrame(loop);
    }
    function pause() {
      playing = false; cancelAnimationFrame(raf);
      playBtn.textContent = "▶"; playBtn.setAttribute("aria-label", "Abspielen");
      if (hasTTS) speechSynthesis.cancel();
    }
    function speak() {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(P.spoken);
      u.lang = "de-DE"; u.rate = 1;
      const v = speechSynthesis.getVoices().find((x) => /^de/i.test(x.lang));
      if (v) u.voice = v;
      speechDone = false;
      u.onboundary = (e) => {
        if (e.name && e.name !== "word") return;
        const w = P.words.find((x) => e.charIndex >= x.c0 && e.charIndex < x.c1) || P.words.find((x) => x.c0 >= e.charIndex);
        if (!w) return;
        gotBoundary = true;
        const nx = P.words[w.i + 1];
        baseT = w.t0; base = performance.now(); anchorMax = nx ? nx.t0 - 0.01 : P.total;
      };
      u.onend = u.onerror = () => { speechDone = true; anchorMax = Infinity; };
      speechSynthesis.speak(u);
    }
    function finished() {
      if (P.cues.length && !P.errs.length && markDone(L.id)) { Snd.win(); toast("⭐ Spielplatz geschafft. Du hast gerade ein Storyboard gebaut."); }
    }
    playBtn.addEventListener("click", () => (playing ? pause() : play()));
    scrub.addEventListener("input", () => { pause(); t = (+scrub.value / 1000) * P.total; render(); });
    ta.addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(reparse, 160); });
    $$(".lab-presets button", el).forEach((b) => b.addEventListener("click", () => { ta.value = PRESETS[+b.dataset.p][1]; reparse(); play(); }));
    ta.value = store.get("lab", PRESETS[0][1]);
    reparse();
    cleanup = () => { pause(); clearTimeout(deb); };
  }

  /* ================= header controls ================= */
  const sndBtn = $(".snd");
  function updateSnd() { sndBtn.setAttribute("aria-pressed", String(Snd.on)); sndBtn.firstChild.textContent = Snd.on ? "🔊" : "🔇"; }
  sndBtn.addEventListener("click", () => { Snd.on = !Snd.on; store.set("snd", Snd.on); if (Snd.on) { Snd.ensure(); Snd.pop(); } updateSnd(); });
  $(".reset").addEventListener("click", () => {
    if (!confirm("Fortschritt wirklich zurücksetzen?")) return;
    done.clear(); store.set("done", []); cur = null; store.set("cur", null);
    history.replaceState(null, "", location.pathname);
    refreshNodes(); updateRoad(); placePixel(true);
    if (desktopMQ.matches) renderWelcome(); else closeSheet();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { hideTip(); if (panel.classList.contains("open")) closeSheet(); } });
  let rz = 0;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout, 120); });
  desktopMQ.addEventListener("change", () => {
    if (desktopMQ.matches) { backdrop.classList.remove("show"); document.body.classList.remove("lock"); panel.classList.remove("open"); }
    layout();
  });
  addEventListener("hashchange", () => { const id = location.hash.slice(1); if (LEVELS.some((l) => l.id === id) && id !== cur) openStation(id, { fromHash: true }); });

  /* ================= init ================= */
  layout();
  refreshNodes();
  updateSnd();
  const hashId = location.hash.slice(1);
  if (LEVELS.some((l) => l.id === hashId)) openStation(hashId, { fromHash: true, quiet: true });
  else renderWelcome();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
})();
