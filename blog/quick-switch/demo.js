// Two databases, a list of changes between them, and a worker that carries the list across.
{
  const $ = id => document.getElementById(id);
  const WORDS = ["Good morning", "Meeting at 2?", "On my way", "Sent the file", "Thank you", "Call me", "Lunch?", "See you there"];
  const oldRows = [], newRows = [], queue = [];
  let next = 1, working = true, moved = false, switching = false;
  const tell = text => { $("tell").textContent = text; };
  const make = () => { const n = next++; return { n, text: WORDS[(n - 1) % WORDS.length] }; };

  function show(id, rows, limit = 5) {
    $(id).replaceChildren(...rows.slice(-limit).map(row => {
      const li = document.createElement("li"), b = document.createElement("b");
      b.textContent = row.n;
      li.append(b, " " + row.text);
      return li;
    }));
  }
  function draw() {
    show("old", oldRows); show("list", queue); show("new", newRows);
    $("oldCount").textContent = oldRows.length;
    $("listCount").textContent = queue.length;
    $("newCount").textContent = newRows.length;
    $("worker").textContent = working ? "Stop the worker" : "Start the worker";
    $("worker").disabled = $("go").disabled = moved || switching;
    $("send").disabled = switching;
  }
  function carry() {
    if (!queue.length) return;
    newRows.push(queue.shift());
    draw();
    if (!queue.length && !moved && !switching) tell(`Both sides match: ${oldRows.length} messages here, ${newRows.length} there.`);
  }

  $("send").addEventListener("click", () => {
    const row = make();
    if (moved) {
      newRows.push(row);
      tell(`Message ${row.n} went straight to the new home. The counter carried on from ${row.n - 1}, so every ID is still unique.`);
    } else {
      oldRows.push(row); queue.push(row);
      tell(working ? `Message ${row.n} was saved, and its entry went on the list in the same moment.`
        : `Message ${row.n} was saved as usual. The worker is off, so ${queue.length === 1 ? "its entry waits" : queue.length + " entries wait"} on the list.`);
    }
    draw();
  });
  $("worker").addEventListener("click", () => {
    working = !working;
    tell(working ? `The worker picks up where it left off. ${queue.length ? "Watch the list empty, in order." : "Nothing was waiting."}`
      : "The worker is off. Send a few messages: people notice nothing, and the list remembers everything.");
    draw();
  });

  const steps = [...document.querySelectorAll("#steps li")], at = [300, 600, 1500, 1700];   // the measured times
  $("go").addEventListener("click", () => {
    if (!working) return tell("The switch script checks first, and it refuses: the worker is off. Start it, then try again.");
    switching = true;
    draw();
    tell("Switching…");
    const start = performance.now();
    const tick = now => {
      const t = Math.min(1700, Math.max(0, now - start));
      $("clock").textContent = (t / 1000).toFixed(1) + " s";
      steps.forEach((s, i) => s.classList.toggle("done", t >= at[i]));
      while (queue.length && t > 300 + 200 / (queue.length + 1)) { newRows.push(queue.shift()); draw(); }
      if (t < 1700) return requestAnimationFrame(tick);
      moved = true; switching = false; working = true;
      $("sync").classList.add("moved");
      tell(`Done. nginx now sends everyone to the new home, where all ${newRows.length} messages are waiting. Send another one.`);
      draw();
    };
    requestAnimationFrame(tick);
  });

  for (let i = 0; i < 3; i++) { const row = make(); oldRows.push(row); newRows.push(row); }
  setInterval(() => { if (working && !moved && !switching) carry(); }, 900);
  draw();
}
