// Quiet motion for the Mako site: things rise in as you reach them, the sample conversation
// plays itself out, and progress rings draw. Everything is visible without it.
{
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const els = [...document.querySelectorAll(".reveal")];
  const plays = new WeakSet();

  // the sample conversation: messages arrive in turn, with typing dots before each of Mako's
  function play(box) {
    if (plays.has(box)) return;
    plays.add(box);
    const items = [...box.querySelectorAll(".msg,.cut")];
    if (reduce) return;
    items.forEach((m) => m.classList.add("wait"));
    const strike = box.querySelector(".msg s");
    if (strike) strike.classList.add("wait");
    let t = 250;
    items.forEach((m) => {
      const fromMako = m.classList.contains("j");
      if (fromMako) {
        const dots = document.createElement("div");
        dots.className = "typing";
        dots.setAttribute("aria-hidden", "true");
        dots.innerHTML = "<i></i><i></i><i></i>";
        setTimeout(() => m.before(dots), t);
        t += 750;
        setTimeout(() => dots.remove(), t);
      }
      setTimeout(() => m.classList.remove("wait"), t);
      if (m.querySelector("s")) setTimeout(() => strike && strike.classList.remove("wait"), t + 650);
      t += fromMako ? 700 : 550;
    });
  }

  function show(el) {
    el.classList.remove("pre");
    el.classList.add("in");
    if (el.matches("[data-play]")) play(el);
    el.querySelectorAll("[data-play]").forEach(play);
  }

  if (reduce || !("IntersectionObserver" in window)) {
    els.forEach(show);
  } else {
    const below = innerHeight * 0.92;
    els.forEach((el) => { if (el.getBoundingClientRect().top > below) el.classList.add("pre"); });
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -12% 0px" },
    );
    els.forEach((el) => (el.classList.contains("pre") ? io.observe(el) : show(el)));
  }
}

// hero dot field: dots pop in from the centre, ripple outward, and a voice waveform runs through them.
// It swells when the demo below is listening or speaking, and dots near the pointer lift.
{
  const cv = document.getElementById("dots");
  if (cv && cv.getContext) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = cv.getContext("2d");
    const css = getComputedStyle(document.documentElement);
    const ACC = css.getPropertyValue("--accent").trim() || "#6a4cff";
    const DOT = css.getPropertyValue("--dot").trim() || "#e2dcfa";
    let W = 0, H = 0, gap = 14, cols = 0, rows = 0, level = 0.62, target = 0.62;
    let mx = -1e4, my = -1e4, onScreen = true;
    const t0 = performance.now();

    function size() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gap = W < 600 ? 7 : 8;
      cols = Math.max(8, Math.floor(W / gap)); rows = Math.max(5, Math.floor(H / gap));
      if (reduce) draw(4000);
    }

    // dots are drawn in batches (one path per colour and brightness step) so thousands stay smooth
    const STEPS = 8;
    function draw(now) {
      const t = (now - t0) / 1000;
      level += (target - level) * 0.05;
      ctx.clearRect(0, 0, W, H);
      const litP = Array.from({ length: STEPS }, () => new Path2D());
      const dimP = Array.from({ length: STEPS }, () => new Path2D());
      const ox = (W - (cols - 1) * gap) / 2, oy = (H - (rows - 1) * gap) / 2;
      const cx = (cols - 1) / 2, cy = (rows - 1) / 2, maxd = Math.hypot(cx, cy * 1.6) || 1;
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const env = Math.max(0, 1 - ((u - 0.5) / 0.36) ** 2) ** 1.15;   // the wave lives in the middle
        const amp = env * level *
          (0.55 + 0.45 * Math.sin(u * 52 - t * 4.6)) *                  // the travelling wave
          (0.62 + 0.38 * Math.sin(u * 17 + t * 2.3)) *                  // slower swell, like phrasing
          (0.78 + 0.22 * Math.sin(u * 140 + t * 9.5)) *                 // syllable flicker
          (0.86 + 0.14 * Math.sin(u * 310 - t * 13));                   // fine texture
        const half = amp * rows / 2;
        for (let j = 0; j < rows; j++) {
          const x = ox + i * gap, y = oy + j * gap;
          const d = Math.hypot(i - cx, (j - cy) * 1.6) / maxd;
          const pop = Math.min(1, Math.max(0, (t - d * 0.9) / 0.3));   // askrema su-pop: centre first
          if (pop <= 0) continue;
          const grow = pop < 1 ? 1 + 0.6 * Math.sin(pop * Math.PI) * (1 - pop) : 1;
          const dy = Math.abs(j - cy), on = dy <= half;
          const ripple = 0.5 + 0.5 * Math.sin(t * 3.2 - d * 16);       // askrema su-wave: soft rings outward
          let r = on ? 1.45 : 0.8;
          const pd = Math.hypot(x - mx, y - my);
          if (pd < 80) r *= 1 + (1 - pd / 80) * 1.1;
          const a = (on ? 0.35 + 0.65 * Math.min(1, (half - dy) / 3 + 0.4) : 0.35 + 0.5 * ripple) * pop;
          const k = Math.min(STEPS - 1, Math.floor(a * STEPS));
          const p = (on ? litP : dimP)[k], rr = r * pop * grow;
          p.moveTo(x + rr, y); p.arc(x, y, rr, 0, 6.2832);
        }
      }
      for (let k = 0; k < STEPS; k++) {
        ctx.globalAlpha = (k + 0.5) / STEPS;
        ctx.fillStyle = DOT; ctx.fill(dimP[k]);
        ctx.fillStyle = ACC; ctx.fill(litP[k]);
      }
      ctx.globalAlpha = 1;
    }

    function loop(now) { if (onScreen && !document.hidden) draw(now); requestAnimationFrame(loop); }

    const ro = new ResizeObserver(size); ro.observe(cv); size();
    if (!reduce) {
      const io = new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; }); io.observe(cv);
      requestAnimationFrame(loop);
      const field = cv.parentElement;
      field.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
      field.addEventListener("pointerleave", () => { mx = my = -1e4; });
      // follow the demo: louder while Mako listens, loudest while she speaks
      const st = document.getElementById("state");
      if (st) {
        const follow = () => { const s = st.textContent || ""; target = /^Speaking/.test(s) ? 0.95 : /^Listening/.test(s) ? 0.8 : /^Thinking/.test(s) ? 0.72 : 0.62; };
        const mo = new MutationObserver(follow); mo.observe(st, { childList: true, characterData: true, subtree: true }); follow();
      }
    }
  }
}

// ask from anywhere: keys go down, the bar listens and types, searches, then a result pops up.
// Cycles through three examples while on screen; the tabs or Option+Space pick one.
{
  const box = document.getElementById("aw");
  if (box) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const caps = [...box.querySelectorAll(".key")];
    const bar = box.querySelector(".bar"), txt = box.querySelector(".bar .t"), res = box.querySelector(".res");
    const tabs = [...box.querySelectorAll(".pick button")];
    const SC = [
      { q: "Find the email where Priya sent the venue", s: "Searching 2,418 emails",
        r: '<div class="rh"><b>Priya Shah</b><span>Re: Friday lunch</span></div><p>It\'s <mark>Rosa\'s on 5th, by the station</mark>. Table\'s booked for 1.</p><div class="acts"><span class="go">Add to reminders</span><span>Reply</span></div>' },
      { q: "Find what's breaking the checkout tests", s: "Searching checkout-web",
        r: '<div class="rh"><b>cart/totals.ts</b><span>line 42</span></div><pre><code>const tax = <u>round(subtotal * rate)</u></code></pre><p>Tax is rounded before the discount, so some totals are off by a cent.</p><div class="acts"><span class="go">Fix it</span><span>Show me</span></div>' },
      { q: "Did anyone move tomorrow's standup?", s: "Searching email and messages",
        r: '<div class="rh"><b>Sam</b><span>Message, 8:12 PM</span></div><p>heads up, <mark>standup moved to 9:30 tomorrow</mark></p><p class="warn">Clashes with design review at 9:30</p><div class="acts"><span class="go">Ask Sam to shift it</span><span>Update reminder</span></div>' },
    ];
    let k = 0, timers = [], running = false;
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    function show(i, still) {
      clear(); k = i;
      tabs.forEach((b, n) => b.setAttribute("aria-pressed", String(n === k)));
      const s = SC[i];
      if (still || reduce) { caps.forEach((c) => c.classList.remove("down")); bar.className = "bar done"; txt.textContent = s.q; res.innerHTML = s.r; res.classList.remove("off"); return; }
      res.classList.add("off"); bar.className = "bar off"; txt.textContent = "";
      later(() => { caps.forEach((c) => c.classList.add("down")); bar.className = "bar listening"; }, 450);
      let t = 850;
      for (let n = 1; n <= s.q.length; n++) { later(() => { txt.textContent = s.q.slice(0, n); }, t); t += 36; }
      t += 380;
      later(() => { caps.forEach((c) => c.classList.remove("down")); bar.className = "bar searching"; txt.textContent = s.s + "…"; }, t);
      t += 1150;
      later(() => { bar.className = "bar done"; txt.textContent = s.q; res.innerHTML = s.r; res.classList.remove("off"); }, t);
      t += 4300;
      later(() => { if (running) show((k + 1) % SC.length); }, t);
    }
    tabs.forEach((b, n) => b.addEventListener("click", () => { running = true; show(n); }));
    if (reduce) show(0, true);
    else {
      const io = new IntersectionObserver((es) => {
        const v = es[0].isIntersecting;
        if (v && !running) { running = true; show(k); } else if (!v && running) { running = false; clear(); }
      }, { threshold: 0.35 });
      io.observe(box);
      document.addEventListener("keydown", (e) => {
        if (!running || !e.altKey || e.code !== "Space" || e.repeat) return;
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        if (/TEXTAREA|INPUT|SELECT/.test(tag)) return;
        e.preventDefault(); show((k + 1) % SC.length);
      });
    }
  }
}
