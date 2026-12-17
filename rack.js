// The server racks at the top of the home page.
// Cables are small rope simulations, the drives are a step sequencer, and a robot plugs loose cables back in.
{
  const $ = id => document.getElementById(id);
  const svg = $("racks"), bot = $("bot"), eyes = $("eyes"), status = $("status"), play = $("play");
  const NS = "http://www.w3.org/2000/svg";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const make = (name, attrs, parent) => {
    const el = document.createElementNS(NS, name);
    for (const key in attrs) el.setAttribute(key, attrs[key]);
    return parent.appendChild(el);
  };
  const say = text => { status.textContent = text; };

  /* ---------- Cables ---------- */

  const ports = [];
  for (const [rack, x, tops] of [[0, 50, [150, 506]], [1, 340, [60, 314, 636]], [2, 630, [130, 384]]])
    for (const top of tops) for (let i = 0; i < 5; i++) ports.push({ rack, x: x + 32 + i * 36, y: top + 35, end: null });
  const portAt = (x, y) => ports.find(p => p.x === x && p.y === y);

  const N = 16;
  const cables = [...svg.querySelectorAll(".cable")].map(g => {
    const [x1, y1, x2, y2, length] = g.dataset.rope.split(" ").map(Number);
    const points = Array.from({ length: N }, (_, i) => {
      const t = i / (N - 1), x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * 120;
      return { x, y, px: x, py: y };
    });
    const cable = { points, gap: length / (N - 1), lines: g.querySelectorAll("path.line"), ends: [] };
    cable.ends = [...g.querySelectorAll(".plug")].map((el, i) => {
      const home = portAt(i ? x2 : x1, i ? y2 : y1);
      const end = { cable, el, home, port: home, held: null, tip: i ? N - 1 : 0, next: i ? N - 2 : 1 };
      home.end = end;
      return end;
    });
    return cable;
  });
  const ends = cables.flatMap(c => c.ends);

  function simulate() {
    let speed = 0;
    for (const { points, gap, ends } of cables) {
      for (const p of points) {
        const vx = (p.x - p.px) * .975, vy = (p.y - p.py) * .975;
        p.px = p.x; p.py = p.y;
        p.x += vx; p.y += vy + .32;
        if (p.y > 610) { p.y = 610; p.px += (p.x - p.px) * .3; }
        p.x = Math.max(70, Math.min(830, p.x));
      }
      for (let pass = 0; pass < 14; pass++) {
        for (const end of ends) {
          const at = end.port || end.held;
          if (!at) continue;
          points[end.tip].x = at.x; points[end.tip].y = at.y;
          if (end.port) { points[end.next].x = at.x; points[end.next].y = at.y + gap; }
        }
        for (let i = 1; i < N; i++) {
          const a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          const k = (d - gap) / d / 2;
          a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k;
        }
      }
      for (const p of points) speed = Math.max(speed, Math.hypot(p.x - p.px, p.y - p.py));
    }
    return speed;
  }

  function draw() {
    for (const { points, lines, ends } of cables) {
      for (const end of ends) if (end.port) { points[end.tip].x = end.port.x; points[end.tip].y = end.port.y; }
      let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
      for (let i = 1; i < N - 1; i++) {
        const p = points[i], q = points[i + 1], last = i === N - 2;
        d += `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${(last ? q.x : (p.x + q.x) / 2).toFixed(1)} ${(last ? q.y : (p.y + q.y) / 2).toFixed(1)}`;
      }
      lines.forEach(line => line.setAttribute("d", d));
      for (const end of ends) {
        const tip = points[end.tip], next = points[end.tip ? N - 3 : 2];
        const turn = end.port ? 0 : Math.atan2(next.y - tip.y, next.x - tip.x) * 180 / Math.PI - 90;
        end.el.setAttribute("transform", `translate(${tip.x.toFixed(1)} ${tip.y.toFixed(1)}) rotate(${turn.toFixed(1)})`);
      }
    }
  }

  /* ---------- Which racks are up ---------- */

  let down = new Set(), downSince = 0;

  function check() {
    const up = new Set([0]);
    for (let round = 0; round < 3; round++)
      for (const { ends: [a, b] } of cables)
        if (a.port && b.port && (up.has(a.port.rack) || up.has(b.port.rack))) { up.add(a.port.rack); up.add(b.port.rack); }
    const now = new Set([0, 1, 2].filter(r => !up.has(r)));
    if (now.size && !down.size) downSince = performance.now();
    [0, 1, 2].forEach(r => {
      $("rack" + r).classList.toggle("down", now.has(r));
      if (audio) audio.tracks[r].gain.setTargetAtTime(now.has(r) ? 0 : 1, audio.ctx.currentTime, .04);
    });
    for (const c of cables) c.lines[2].classList.toggle("on", c.ends.every(e => e.port));
    const loose = ends.some(e => !e.port);
    if (now.size) say("Robot on the way…");
    else if (down.size) say(`Back up in ${((performance.now() - downSince) / 1000).toFixed(1)} seconds.`);
    else if (loose) say("Rerouted. Everything is still up.");
    else say("All plugged in. Try two cables at once.");
    down = now;
  }

  function unplug(end) {
    if (!end.port) return;
    end.port.end = null;
    end.port = null;
    end.looseAt = performance.now();
    check();
    wake();
  }

  function plugIn(end, port) {
    end.held = null;
    end.port = port;
    port.end = end;
    sparks(port);
    beep(660, .09);
    check();
    wake();
  }

  function sparks({ x, y }) {
    if (still.matches) return;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, el = make("circle", { cx: x, cy: y, r: 5, fill: ["#ffd166", "#7ee2c4", "#ff8a6b"][i % 3] }, svg);
      el.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${Math.cos(a) * 48}px,${Math.sin(a) * 48}px)`, opacity: 0 }],
        { duration: 450, easing: "ease-out" }).onfinish = () => el.remove();
    }
  }

  /* ---------- The robot ---------- */

  const REST = { x: 305, y: 560 }, robot = { x: REST.x, y: REST.y, job: null, carrying: false }, claw = { x: 0, y: 0 };

  function fly(now) {
    let { job } = robot;
    if (job && (job.port || (job.held && job.held !== claw))) { job = robot.job = null; robot.carrying = false; }
    if (!job) {
      const next = ends.find(e => !e.port && !e.held && now - e.looseAt > 1300);
      if (next) { job = robot.job = next; robot.carrying = false; }
    }
    let target = REST;
    if (job) {
      const tip = job.cable.points[job.tip];
      if (robot.carrying) {
        if (!job.goal || job.goal.end) job.goal = job.home.end ? ports.find(p => p.rack === job.home.rack && !p.end) : job.home;
        target = job.goal;
      } else target = tip;
      target = { x: target.x, y: target.y - 44 };
    }
    const dx = target.x - robot.x, dy = target.y - robot.y, far = Math.hypot(dx, dy);
    const k = still.matches ? 1 : Math.min(1, .02 + 1.4 / (far + 1));
    robot.x += dx * k; robot.y += dy * k;
    claw.x = robot.x; claw.y = robot.y + 44;
    bot.setAttribute("transform", `translate(${robot.x.toFixed(1)} ${robot.y.toFixed(1)}) rotate(${Math.max(-16, Math.min(16, dx * .08)).toFixed(1)})`);
    if (job && far < 7) {
      if (!robot.carrying) { job.held = claw; robot.carrying = true; }
      else { const end = job, goal = job.goal; end.goal = robot.job = null; robot.carrying = false; plugIn(end, goal); }
    }
    return far > .5 || !!job || ends.some(e => !e.port);
  }

  /* ---------- The loop: it sleeps when nothing moves ---------- */

  let frame = 0, last = 0, owed = 0, calm = 0;
  function wake() { calm = 0; if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now) {
    owed = Math.min(owed + now - last, 50);
    last = now;
    let moving = owed < 1000 / 120; // a fast screen can draw again before the next step is due
    for (; owed >= 1000 / 120; owed -= 1000 / 120) {
      for (let i = still.matches ? 60 : 1; i--;) calm = simulate() > .12 ? 0 : calm + 1;
      moving = calm < 90 || moving;
      moving = fly(now) || moving;
    }
    draw();
    const busy = moving || ends.some(e => e.held) || now - stirred < 500;
    frame = busy ? requestAnimationFrame(tick) : 0;
  }

  /* ---------- Hands on ---------- */

  const spot = event => new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  let stirred = 0, before = null;

  for (const end of ends) {
    end.el.addEventListener("pointerdown", event => {
      event.preventDefault();
      end.el.setPointerCapture(event.pointerId);
      const hand = spot(event);
      unplug(end);
      end.held = end.hand = { x: hand.x, y: hand.y };
      wake();
    });
    end.el.addEventListener("pointermove", event => {
      if (!end.hand || end.held !== end.hand) return;
      const at = spot(event);
      end.hand.x = at.x; end.hand.y = at.y;
    });
    const drop = () => {
      if (!end.hand) return;
      const { hand } = end;
      end.hand = null;
      if (end.held !== hand) return;
      end.held = null;
      end.looseAt = performance.now();
      const near = ports.filter(p => !p.end).map(p => [Math.hypot(p.x - hand.x, p.y - hand.y), p]).sort((a, b) => a[0] - b[0])[0];
      if (near[0] < 34) plugIn(end, near[1]);
      wake();
    };
    end.el.addEventListener("pointerup", drop);
    end.el.addEventListener("pointercancel", drop);
  }

  // Cables sway when the mouse brushes past, and the robot watches it
  addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") return;
    const at = spot(event), dx = at.x - robot.x, dy = at.y - robot.y, d = Math.hypot(dx, dy) || 1;
    eyes.setAttribute("transform", `translate(${(dx / d * 5).toFixed(1)} ${(dy / d * 3).toFixed(1)})`);
    if (before && !still.matches) {
      const mx = Math.max(-14, Math.min(14, at.x - before.x)), my = Math.max(-14, Math.min(14, at.y - before.y));
      for (const { points } of cables) for (const p of points)
        if (Math.hypot(p.x - at.x, p.y - at.y) < 34) { p.px -= mx * .12; p.py -= my * .12; stirred = performance.now(); wake(); }
    }
    before = at;
  }, { passive: true });

  $("pull").addEventListener("click", () => {
    const choices = cables.filter(c => c.ends.every(e => e.port));
    if (!choices.length) return;
    const cable = choices[Math.floor(Math.random() * choices.length)], end = cable.ends[1];
    unplug(end);
    for (const p of cable.points.slice(-5)) { p.px -= 9; p.py += 7; }
  });

  /* ---------- Music: one part per rack, eight steps each ---------- */

  const STEP = 60 / 104 / 2;
  const tune = ["10011010", "10010100", "10110101"].map(bar => [...bar].map(Number));
  const BASS = [45, 41, 48, 43];
  const LEAD = [[69, 72, 76, 79, 76, 72, 74, 72], [69, 72, 77, 81, 77, 72, 74, 72], [67, 72, 76, 79, 76, 72, 74, 72], [67, 71, 74, 79, 74, 71, 72, 74]];
  const hertz = note => 440 * 2 ** ((note - 69) / 12);
  let audio = null, timer = 0, step = 0, nextAt = 0;

  function sound() {
    if (!audio) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const master = new GainNode(ctx, { gain: .5 }), squash = new DynamicsCompressorNode(ctx);
      master.connect(squash).connect(ctx.destination);
      const tracks = [0, 1, 2].map(r => { const g = new GainNode(ctx, { gain: down.has(r) ? 0 : 1 }); g.connect(master); return g; });
      const echo = new DelayNode(ctx, { delayTime: STEP * 1.5 }), fade = new GainNode(ctx, { gain: .28 });
      tracks[2].connect(echo).connect(fade).connect(echo);
      fade.connect(master);
      const noise = new AudioBuffer({ length: ctx.sampleRate / 4, sampleRate: ctx.sampleRate });
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      audio = { ctx, master, tracks, noise };
    }
    audio.ctx.resume();
    return audio;
  }

  function tone(out, at, { from, to = from, type = "sine", level, length }) {
    const { ctx } = audio, osc = new OscillatorNode(ctx, { type, frequency: from }), vol = new GainNode(ctx, { gain: 0 });
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + Math.min(.12, length));
    vol.gain.setValueAtTime(.0001, at);
    vol.gain.exponentialRampToValueAtTime(level, at + .006);
    vol.gain.exponentialRampToValueAtTime(.0001, at + length);
    osc.connect(vol).connect(out);
    osc.start(at); osc.stop(at + length + .02);
  }

  function hiss(out, at, { type, frequency, level, length }) {
    const { ctx, noise } = audio, src = new AudioBufferSourceNode(ctx, { buffer: noise });
    const tone = new BiquadFilterNode(ctx, { type, frequency }), vol = new GainNode(ctx, { gain: level });
    vol.gain.setValueAtTime(level, at);
    vol.gain.exponentialRampToValueAtTime(.0001, at + length);
    src.connect(tone).connect(vol).connect(out);
    src.start(at, 0, length + .02);
  }

  function hit(rack, s, bar, at) {
    const out = audio.tracks[rack];
    if (rack === 0) {
      if (s === 0 || s === 4) tone(out, at, { from: 150, to: 48, level: 1, length: .3 });
      else if (s === 3 || s === 6) { hiss(out, at, { type: "bandpass", frequency: 1900, level: .8, length: .1 }); tone(out, at, { from: 420, to: 300, level: .25, length: .07 }); }
      else tone(out, at, { from: s % 2 ? 300 : 230, to: s % 2 ? 210 : 160, level: .5, length: .16 });
    } else if (rack === 1) {
      tone(out, at, { from: hertz(BASS[bar]), type: "triangle", level: .75, length: .42 });
      tone(out, at, { from: hertz(BASS[bar] + 12), level: .2, length: .25 });
    } else {
      tone(out, at, { from: hertz(LEAD[bar][s]), level: .34, length: .55 });
      tone(out, at, { from: hertz(LEAD[bar][s] + 24), level: .08, length: .12 });
    }
  }

  function beep(frequency, length) {
    if (audio && audio.ctx.state === "running") tone(audio.master, audio.ctx.currentTime, { from: frequency, to: frequency * 1.5, level: .2, length });
  }

  const drives = [[50, [234, 404]], [340, [212, 466]], [630, [214, 536]]].map(([x, tops], rack) => tops.flatMap((top, half) =>
    [0, 1, 2, 3].map(i => {
      const s = half * 4 + i;
      const light = make("rect", { x: x + 16 + i * 50, y: top + 16, width: 38, height: 58, rx: 4, class: "drive" }, $("lights" + rack));
      light.classList.toggle("lit", !!tune[rack][s]);
      light.addEventListener("click", () => {
        tune[rack][s] ^= 1;
        light.classList.toggle("lit", !!tune[rack][s]);
        const { ctx } = sound();
        if (!timer || !tune[rack][s]) { if (!timer) hit(rack, s, 0, ctx.currentTime + .02); }
        flash(light);
      });
      return light;
    })));

  function flash(light) {
    if (!still.matches) light.animate([{ fill: "#fff", fillOpacity: 1 }, { fill: getComputedStyle(light).fill, fillOpacity: getComputedStyle(light).fillOpacity }], { duration: 340, easing: "ease-out" });
  }

  function schedule() {
    const { ctx, tracks } = audio;
    while (nextAt < ctx.currentTime + .12) {
      const s = step % 8, bar = Math.floor(step / 8) % 4, at = nextAt;
      for (const part of [0, .5]) hiss(tracks[0], at + part * STEP, { type: "highpass", frequency: 7500, level: part ? .05 : .09, length: .045 });
      tune.forEach((steps, rack) => { if (steps[s]) hit(rack, s, bar, at); });
      setTimeout(() => {
        if (timer) tune.forEach((steps, rack) => { if (steps[s] && !down.has(rack)) flash(drives[rack][s]); });
      }, Math.max(0, (at - ctx.currentTime) * 1000));
      nextAt += STEP;
      step++;
    }
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = 0;
    play.textContent = "Play the servers";
    svg.classList.remove("playing");
    say("Grab a cable, or tap the drives.");
  }

  play.addEventListener("click", () => {
    if (timer) return stop();
    const { ctx } = sound();
    step = 0;
    nextAt = ctx.currentTime + .08;
    timer = setInterval(schedule, 25);
    play.textContent = "Stop the music";
    svg.classList.add("playing");
    say("Tap the drives to change the tune.");
  });

  bot.addEventListener("click", () => {
    sound();
    beep(520, .12);
    if (!still.matches) $("body").animate([{ transform: "none" }, { transform: "rotate(360deg)" }], { duration: 600, easing: "ease-in-out" });
  });

  // No music once the racks are off the screen
  const watch = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop(); });
  watch.observe(svg);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

  for (let i = 0; i < 900; i++) simulate();
  draw();
  for (const c of cables) c.lines[2].classList.add("on");
}
