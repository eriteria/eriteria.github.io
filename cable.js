// The "Pull a cable" button: the coral cable drops out of the last rack,
// its lights go red, then the traffic takes the other cable.
{
  const $ = id => document.getElementById(id);
  const button = $("pull"), status = $("status"), far = $("far"), flow = $("flow");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const IN = { x: 662, y: 165, c1: 330, c2: 390, turn: 0 };
  const OUT = { x: 496, y: 540, c1: 300, c2: 400, turn: 176 };
  let at = { ...IN }, out = false, frame = 0, timers = [];

  function draw() {
    const d = `M480 95C480 ${at.c1} ${at.x} ${at.c2} ${at.x} ${at.y}`;
    $("wire").setAttribute("d", d);
    $("wireShade").setAttribute("d", d);
    $("plug").setAttribute("transform", `translate(${at.x} ${at.y}) rotate(${at.turn})`);
  }

  function move(to, ms, ease) {
    cancelAnimationFrame(frame);
    const from = { ...at }, start = performance.now();
    const step = now => {
      const t = still.matches ? 1 : Math.min(1, Math.max(0, (now - start) / ms)), k = ease(t);
      for (const key in to) at[key] = from[key] + (to[key] - from[key]) * k;
      draw();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const swing = t => t === 1 ? 1 : 1 - Math.cos(t * 11) * Math.exp(-5 * t);
  const smooth = t => t * t * (3 - 2 * t);

  function toggle() {
    timers.forEach(clearTimeout);
    timers = [];
    out = !out;
    if (out) {
      button.textContent = "Plug it back in";
      status.textContent = "Cable out. Looking for another way…";
      move(OUT, 1500, swing);
      later(250, () => far.classList.add("down"));
      later(1700, () => {
        far.classList.remove("down");
        flow.classList.add("on");
        status.textContent = "Found one. Everything is still up.";
      });
    } else {
      button.textContent = "Pull a cable";
      status.textContent = "Good as new.";
      far.classList.remove("down");
      flow.classList.remove("on");
      move(IN, 600, smooth);
    }
  }

  button.addEventListener("click", toggle);
  $("loose").addEventListener("click", toggle);
}
