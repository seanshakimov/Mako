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
