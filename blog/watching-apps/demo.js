{
  const $ = id => document.getElementById(id);

  // The histogram: cumulative buckets, and a p95 worked out the way Prometheus does it
  const BOXES = [10, 25, 50, 100, 250];
  const times = [6, 9, 21, 44, 88, 190];
  const bars = [...document.querySelectorAll("#boxes i")];
  function count() {
    const inside = BOXES.map(b => times.filter(t => t <= b).length);
    bars.forEach((bar, i) => { bar.textContent = inside[i]; bar.style.width = Math.max(9, inside[i] / times.length * 100) + "%"; });
    $("clicks").textContent = times.length;
    const rank = times.length * .95, i = inside.findIndex(n => n >= rank), low = BOXES[i - 1] || 0, under = inside[i - 1] || 0;
    const p95 = low + (BOXES[i] - low) * (rank - under) / (inside[i] - under);
    $("p95").textContent = `p95 ≈ ${Math.round(p95)} ms, estimated inside the ${low} to ${BOXES[i]} ms bucket`;
  }
  $("send").addEventListener("click", () => {
    for (let i = 0; i < 5; i++) times.push(Math.random() < .993 ? 3 + Math.random() * 45 : 60 + Math.random() * 150);
    count();
  });
  count();

  // The incident: that, why, where
  const tell = text => { $("clue").textContent = text; };
  const open = id => { $(id).hidden = false; };
  const done = (el, id) => { el.classList.add("right"); $(id).classList.add("solved"); };

  const errors = [1, 0, 1, 2, 1, 0, 1, 1, 0, 14, 17, 15, 1, 0, 1];
  errors.forEach((n, i) => {
    const bar = document.createElement("button");
    bar.type = "button";
    bar.style.setProperty("--h", (n + 1) / 18);
    bar.setAttribute("aria-label", `14:${String(i).padStart(2, "0")}, ${n} errors`);
    bar.addEventListener("click", () => {
      if (n < 10) return tell(`At 14:${String(i).padStart(2, "0")} ${["there were no errors", "there was one error", "there were two errors"][n]}. That's an ordinary minute. Look for the jump.`);
      done(bar, "that");
      open("why");
      tell("That's it: errors jumped at 14:09. The metric tells you that something happened, and when. Now open the logs for those minutes.");
    });
    $("chart").append(bar);
  });

  const lines = [
    ["info", "cart updated", "A normal entry. Someone changed their cart."],
    ["info", "order page opened", "Nothing wrong here. Look at the level at the start of each line."],
    ["error", "payment not confirmed: bank took too long to reply", ""],
    ["info", "receipt emailed", "This one went well. Keep reading."]
  ];
  for (const [level, msg, hint] of lines) {
    const line = document.createElement("button");
    line.type = "button";
    line.innerHTML = `<b>${level}</b> ${msg}`;
    line.addEventListener("click", () => {
      if (hint) return tell(hint);
      done(line, "why");
      open("where");
      tell("The log tells you why: the app was waiting for an answer. The line carries a trace ID, so follow that one request and see where the time went.");
    });
    $("book").append(line);
  }

  const spans = [["Request", 0, 100, "2,140 ms"], ["Check the cart", 1, 6, "20 ms"], ["Save the order", 7, 8, "35 ms"], ["Ask the bank", 15, 82, "2,000 ms"], ["Write the receipt", 97, 3, "15 ms"]];
  spans.forEach(([name, from, width, time], i) => {
    const row = document.createElement("button");
    row.type = "button";
    row.innerHTML = `<span>${name} <small>${time}</small></span><i style="margin-left:${from}%;width:${width}%"></i>`;
    row.addEventListener("click", () => {
      if (i === 0) return tell("That's the whole request. Which span inside it used up the time?");
      if (i !== 3) return tell(`Only ${time}. Look for the longest span.`);
      done(row, "where");
      tell("Solved. 2,000 of the 2,140 ms went on one call to the bank. Three clicks, and you can contact the bank with the exact minute and the exact call.");
    });
    $("journey").append(row);
  });
}
