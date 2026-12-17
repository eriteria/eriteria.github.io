{
  const $ = id => document.getElementById(id);
  const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };
  const LOOK = 2;   // minutes to read one kind of evidence
  const TABS = [["graphs", "Graphs"], ["logs", "Logs"], ["trace", "Trace"], ["changes", "Changes"]];
  const flat = (n, v, wobble = 0) => Array.from({ length: n }, (_, i) => +(v + Math.sin(i * 2.1) * wobble).toFixed(2));

  // Every incident, name and number here is invented
  const INCIDENTS = [
    {
      name: "Slow checkout", at: 14 * 60 + 7, from: 13 * 60 + 47,
      title: "Checkout is slow",
      alert: "95 in 100 checkouts finish within 3.1 seconds. The target is half a second.",
      bad: "Slow",
      graphs: {
        remark: "It's slow, but the app's CPU has little to do. So what is it waiting for?",
        mark: [14, "v2.8.0"],
        charts: [
          { name: "Checkout time, p95", unit: " s", max: 4, data: [...flat(15, .3, .03), .9, 1.6, 2.3, 2.8, 3, 3.1] },
          { name: "Database connections, limit 20", unit: "", max: 22, data: [...flat(15, 6, 1).map(Math.round), 11, 17, 20, 20, 20, 20] },
          { name: "App CPU", unit: "%", max: 100, data: flat(21, 22, 2).map(Math.round) }
        ]
      },
      logs: {
        remark: "Requests are queuing for a database connection. Something is holding on to them.",
        lines: [
          ["14:05:58", "info", "order paid"],
          ["14:06:21", "warn", "slow query, 2,870 ms, trace_id=7d1f"],
          ["14:06:40", "error", "timeout waiting for a free database connection"],
          ["14:06:52", "error", "timeout waiting for a free database connection"],
          ["14:07:03", "info", "health check ok"]
        ]
      },
      trace: {
        remark: "One step takes nearly all the time. Was it always in there?",
        name: "POST /checkout, trace 7d1f, 3,080 ms",
        spans: [["Wait for a connection", 0, 140], ["Load the cart", 140, 12], ["Find past orders", 152, 2870], ["Save the order", 3022, 38], ["Send the receipt", 3060, 20]],
        total: 3080,
        out: "SELECT * FROM orders WHERE email = $1\nSeq Scan on orders, 2,000,000 rows read, 3 returned"
      },
      changes: {
        remark: "Something changed a few minutes before the alert. I've marked it on the graphs.",
        list: [["Today, 14:01", "Shop v2.8.0 released: show past orders at checkout"], ["Yesterday", "Login page text corrected"], ["Monday", "Nightly database backup moved to 02:00"]]
      },
      acts: [
        { label: "Restart the app", mins: 4, says: "Fast for about a minute, while the connections were free. Then the same query used them all up again.", after: [[.4, 1.4, 2.6, 3.1], [3, 12, 20, 20], [35, 24, 22, 22]] },
        { label: "Roll back to v2.7.3", mins: 3, fix: true, says: "v2.7.3 doesn't run that query. The connections are free again and checkout is fast.", after: [[2.2, .8, .3, .3, .3], [17, 9, 6, 6, 5], [24, 23, 22, 21, 22]] },
        { label: "Run three copies of the app instead of one", mins: 6, says: "Now three copies send the same slow query and fight over the same 20 connections. Checkout gets slower.", after: [[3.2, 3.5, 3.7, 3.8], [20, 20, 20, 20], [9, 8, 8, 8]] },
        { label: "Run CREATE INDEX on the orders table", mins: 9, says: "The right index at the wrong moment. A plain CREATE INDEX blocks every write to the table while it builds, so nobody can order at all. You cancel it.", after: [[3.4, 3.9, 4, 3.2], [20, 20, 20, 20], [12, 4, 3, 21]] }
      ],
      cause: "v2.8.0 looked up past orders by email, and that column had no index. With test data nobody noticed. On the real table, every checkout read two million rows and kept a connection busy while it did.",
      next: "Build the index without blocking writes, then release v2.8.0 again. Test new queries against a table as big as the real one.",
      code: "CREATE INDEX CONCURRENTLY orders_email_idx ON orders (email);"
    },
    {
      name: "Failed uploads", at: 9 * 60 + 32, from: 9 * 60 + 32 - 1440,
      title: "Photo uploads are failing",
      alert: "Every upload in the last five minutes returned an error. The pages still open.",
      bad: "Failing",
      graphs: {
        remark: "One of these lines has been heading for the top since yesterday.",
        mark: [0, "debug on"],
        charts: [
          { name: "Uploads that fail", unit: "%", max: 100, data: [...flat(23, 0), 12, 100] },
          { name: "Disk used on /data", unit: "%", max: 100, data: Array.from({ length: 25 }, (_, i) => Math.round(29 + i * 71 / 24)) },
          { name: "Memory used", unit: "%", max: 100, data: flat(25, 48, 2).map(Math.round) }
        ]
      },
      logs: {
        remark: "The error is clear enough. Now look at how many of the other lines are debug.",
        lines: [
          ["09:31:40", "debug", "cart cache lookup key=cart:5512 hit=true"],
          ["09:31:40", "debug", "cart cache lookup key=cart:5513 hit=true"],
          ["09:31:41", "debug", "cart cache lookup key=cart:5514 hit=false"],
          ["09:31:41", "error", "upload failed: ENOSPC, no space left on device"],
          ["09:31:41", "debug", "cart cache lookup key=cart:5515 hit=true"]
        ],
        out: "$ du -sh /data/*\n8G   /data/database\n71G  /data/logs\n19G  /data/photos"
      },
      trace: {
        remark: "Everything works until the app has to write something.",
        name: "POST /photos, trace c20b, 41 ms",
        spans: [["Check the sign-in", 0, 7], ["Make it smaller", 7, 32], ["Write the file", 39, 2, true]],
        total: 41,
        out: "open /data/photos/8841.webp: ENOSPC"
      },
      changes: {
        remark: "Only one of these could write 71 GB in a day.",
        list: [["Yesterday, 09:30", "Log level set to debug, to chase a cart bug"], ["Yesterday, 16:00", "Shop v2.8.1 released: past orders, now with an index"], ["Last week", "Photo uploads moved to /data"]]
      },
      acts: [
        { label: "Empty the log file and turn debug off", mins: 3, fix: true, says: "71 GB is free at once, and uploads work again.", after: [[60, 0, 0, 0], [29, 29, 29, 29], [48, 47, 48, 48]] },
        { label: "Restart the app", mins: 3, says: "It starts, writes a few more debug lines and hits the same full disk.", after: [[100, 100, 100], [100, 100, 100], [30, 44, 48]] },
        { label: "Delete the database's WAL files to make room", mins: 35, says: "Those files are how PostgreSQL recovers, and now it won't start. You restore last night's backup, so this morning's orders are gone. The disk is still filling.", after: [[100, 100, 100, 100], [96, 97, 99, 100], [20, 22, 40, 48]] },
        { label: "Roll back to v2.8.0", mins: 5, says: "The log level is a setting, so the old version writes debug lines just as fast. It also brings the slow checkout back. You undo it.", after: [[100, 100, 100], [100, 100, 100], [46, 47, 48]] }
      ],
      cause: "Debug logging was switched on to chase a bug and nobody switched it off. Nothing limited the size of the log, so it filled the disk in a day.",
      next: "Cap the size of every log, and alert when a disk is on its way to full. And empty a log that's in use instead of deleting it: after rm, the space only comes back when the app closes the file.",
      code: "truncate -s 0 /data/logs/shop.log\n\n# alert: full within 24 hours at this rate\npredict_linear(node_filesystem_avail_bytes{mountpoint=\"/data\"}[6h], 24 * 3600) < 0"
    },
    {
      name: "Silence", at: 7 * 60 + 5, from: 6 * 60 + 45,
      title: "Orders have stopped",
      alert: "No orders for ten minutes. At this hour there are usually twelve a minute.",
      bad: "No orders",
      graphs: {
        remark: "There are no errors at all. Is that good news?",
        mark: null,
        charts: [
          { name: "Requests a minute", unit: "", max: 300, data: [...flat(10, 240, 14).map(Math.round), 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3] },
          { name: "Requests that fail", unit: "%", max: 100, data: flat(21, 0) },
          { name: "App CPU", unit: "%", max: 100, data: [...flat(10, 24, 2).map(Math.round), ...flat(11, 2)] }
        ]
      },
      logs: {
        remark: "The app is fine. It just has nobody to talk to.",
        lines: [
          ["06:54:31", "info", "order paid"],
          ["06:54:58", "info", "page opened"],
          ["07:00:00", "info", "health check ok"],
          ["07:05:00", "info", "health check ok"]
        ]
      },
      trace: {
        remark: "No traces means the requests never reach the app. So I knocked on the front door.",
        name: "No traces since 06:55",
        spans: [],
        out: "$ curl https://shop.example\ncurl: (60) SSL certificate problem:\ncertificate has expired"
      },
      changes: {
        remark: "Nothing today. But a file on disk and a file in use are two different things.",
        list: [["Last month", "Certificate renewed automatically and saved to disk"], ["Three months ago", "nginx restarted. It has been running since"]]
      },
      acts: [
        { label: "Restart the app", mins: 3, says: "The app was healthy before, and it's healthy now. Customers still can't reach it.", after: [[2, 3, 2], [0, 0, 0], [12, 3, 2]] },
        { label: "Point DNS at the spare server", mins: 20, says: "Some phones find it in minutes. Others hold on to the old address, and the spare doesn't have the latest orders. You switch back.", after: [[2, 40, 70, 3], [0, 0, 0, 0], [2, 2, 2, 2]] },
        { label: "Reload nginx", mins: 1, fix: true, says: "nginx picks up the new certificate and the orders come straight back.", after: [[130, 235, 250, 242], [0, 0, 0, 0], [14, 24, 25, 24]] },
        { label: "Renew the certificate", mins: 4, says: "There's nothing to renew. The certificate on disk is good for another 60 days.", after: [[3, 2, 3], [0, 0, 0], [2, 2, 2]] }
      ],
      cause: "The certificate was renewed a month ago, but nginx keeps the one it read when it started. It went on serving the old certificate until that expired at 06:55.",
      next: "Reload nginx after every renewal. And check the certificate that customers are given, from outside, because the file on disk looked fine.",
      code: "certbot renew --deploy-hook \"systemctl reload nginx\"\n\n# alert: less than 14 days left\nprobe_ssl_earliest_cert_expiry - time() < 14 * 86400"
    }
  ];

  const clock = t => { const m = ((Math.round(t) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const minutes = n => `${n} ${n === 1 ? "minute" : "minutes"}`;
  const results = [];
  let no, inc, now, seen, tab, tried, story, fixed, lines;

  function start(i) {
    no = i; inc = INCIDENTS[i]; now = inc.at; seen = new Set(); tab = null; tried = new Set(); fixed = false;
    story = [[inc.at, `Alert: ${inc.title.toLowerCase()}.`]];
    const step = (inc.at - inc.from) / (inc.graphs.charts[0].data.length - 1);
    lines = inc.graphs.charts.map(c => c.data.map((v, k) => [inc.from + k * step, v]));
    $("title").textContent = inc.title;
    $("alert").textContent = inc.alert;
    $("view").replaceChildren();
    $("remark").textContent = "You're on. Look around first, or go straight for a fix. Either way, the clock runs.";
    $("report").hidden = true;
    $("acts").replaceChildren(...inc.acts.map((a, k) => make("li", {}, make("button", { type: "button", textContent: a.label, onclick: () => act(k) }))));
    draw();
  }

  function draw() {
    $("clock").textContent = clock(now);
    $("spent").textContent = fixed ? `Fixed after ${minutes(now - inc.at)}` : now === inc.at ? "The alert just fired" : `${minutes(now - inc.at)} since the alert`;
    $("state").textContent = fixed ? "✓ Working" : `! ${inc.bad}`;
    $("ops").classList.toggle("fixed", fixed);
    $("shifts").replaceChildren(...INCIDENTS.map((x, i) => {
      const b = make("button", { type: "button", onclick: () => start(i) }, `${i + 1}. ${x.name}`);
      if (results[i]) b.append(make("small", { textContent: `✓ ${results[i]} min` }));
      b.setAttribute("aria-pressed", i === no);
      return b;
    }));
    $("tabs").replaceChildren(...TABS.map(([id, name]) => {
      const b = make("button", { type: "button", textContent: name, onclick: () => look(id) });
      b.setAttribute("aria-pressed", id === tab);
      return b;
    }));
    if (tab) $("view").replaceChildren(...VIEWS[tab](inc[tab]));
  }

  function look(id) {
    tab = id;
    if (!seen.has(id) && !fixed) {
      seen.add(id); now += LOOK;
      lines.forEach(l => l.push([now, l.at(-1)[1]]));
      story.push([now, `Read the ${TABS.find(t => t[0] === id)[1].toLowerCase()}.`]);
    }
    $("remark").textContent = fixed && id === "graphs" ? "There it is: the lines are back where they belong." : inc[id].remark;
    draw();
    $("tabs").children[TABS.findIndex(t => t[0] === id)].focus({ preventScroll: true });
  }

  function act(k) {
    const a = inc.acts[k], li = $("acts").children[k], began = now;
    now += a.mins; tried.add(k);
    lines.forEach((l, i) => a.after[i].forEach((v, j) => l.push([began + a.mins * (j + 1) / a.after[i].length, v])));
    story.push([now, `${a.label}. ${a.says}`]);
    li.className = a.fix ? "right" : "wrong";
    li.append(make("p", {}, make("b", { textContent: `${a.fix ? "✓" : "✗"} ${minutes(a.mins)}. ` }), a.says));
    li.firstChild.disabled = true;
    if (a.fix) return finish();
    $("remark").textContent = seen.size ? "That wasn't it. The graphs show what it did." : "That was a guess. Have a look around before the next one.";
    draw();
    li.querySelector("p").scrollIntoView({ block: "nearest" });
  }

  function finish() {
    fixed = true; tab = "graphs";
    const total = now - inc.at, wrong = tried.size - 1;
    const lost = inc.acts.reduce((s, a, k) => s + (tried.has(k) && !a.fix ? a.mins : 0), 0);
    results[no] = Math.min(results[no] || Infinity, total);
    $("remark").textContent = "There it is: the lines are back where they belong.";
    for (const b of $("acts").querySelectorAll("button")) b.disabled = true;
    draw();
    $("verdict").textContent = wrong ? `${minutes(lost)} of those went on ${wrong === 1 ? "a fix that didn't help" : "fixes that didn't help"}.`
      : seen.size ? "You looked first, then changed one thing. That's the job."
      : "You didn't look at anything first. Either you've seen this one before, or you were lucky.";
    $("total").textContent = `Fixed in ${minutes(total)}`;
    $("story").replaceChildren(...story.map(([t, text]) => make("li", {}, make("b", { textContent: clock(t) }), make("span", { textContent: text }))));
    $("cause").textContent = inc.cause;
    $("next").textContent = inc.next;
    $("code").textContent = inc.code;
    const left = INCIDENTS.findIndex((_, i) => !results[i]);
    $("on").textContent = left < 0 ? "Start again" : "Next incident";
    $("on").onclick = () => { if (left < 0) results.length = 0; start(Math.max(left, 0)); $("ops").scrollIntoView(); $("title").focus({ preventScroll: true }); };
    $("done").hidden = left >= 0;
    if (left < 0) $("done").firstElementChild.textContent = `Three incidents, ${minutes(results.reduce((a, b) => a + b))} in all. Look first, change one thing, write it down. That's how I like to work.`;
    $("report").hidden = false;
    $("total").focus({ preventScroll: true });
    $("report").scrollIntoView({ block: "start" });
  }

  const output = text => text ? [make("pre", {}, make("code", { textContent: text }))] : [];
  const VIEWS = {
    graphs: g => g.charts.map((c, i) => {
      const pts = lines[i], n = pts.length - 1, y = v => 100 - Math.min(v / c.max, 1) * 96 - 2;
      const val = k => `${pts[k][1].toLocaleString("en")}${c.unit}`;
      const fig = make("figure", { className: "graph" });
      const read = make("b", { textContent: val(n) });
      const plot = make("div", { className: "plot" });
      plot.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${pts.map((p, k) => `${(k / n * 100).toFixed(2)} ${y(p[1]).toFixed(2)}`).join("L")}"/></svg><i hidden></i>`;
      if (g.mark && seen.has("changes")) {
        const m = make("span", { className: "mark", textContent: i ? "" : g.mark[1] });
        m.style.left = `${g.mark[0] / n * 100}%`;
        plot.append(m);
      }
      const hair = plot.querySelector("i");
      plot.onpointermove = e => {
        const box = plot.getBoundingClientRect(), k = Math.max(0, Math.min(n, Math.round((e.clientX - box.left) / box.width * n)));
        hair.hidden = false; hair.style.left = `${k / n * 100}%`;
        read.textContent = `${clock(pts[k][0])}, ${val(k)}`;
      };
      plot.onpointerleave = () => { hair.hidden = true; read.textContent = val(n); };
      plot.setAttribute("role", "img");
      plot.setAttribute("aria-label", `${c.name}: ${val(0)} at the start, highest ${Math.max(...pts.map(p => p[1]))}${c.unit}, ${val(n)} now`);
      fig.append(make("figcaption", {}, make("span", { textContent: c.name }), read), plot);
      if (i === g.charts.length - 1) fig.append(make("div", { className: "ends" }, make("span", { textContent: (inc.at - inc.from > 600 ? "yesterday " : "") + clock(pts[0][0]) }), make("span", { textContent: clock(now) })));
      return fig;
    }),
    logs: l => [make("ol", { className: "lines" }, ...l.lines.map(([t, level, msg]) => make("li", { className: level }, make("span", { textContent: t }), make("b", { textContent: level }), make("span", { textContent: msg })))), ...output(l.out)],
    trace: t => [make("p", { className: "name", textContent: t.name }), ...t.spans.map(([name, from, ms, failed]) => {
      const bar = make("i"), row = make("div", { className: `span${failed ? " failed" : ""}` }, make("span", {}, name, make("small", { textContent: `${ms.toLocaleString("en")} ms${failed ? ", failed" : ""}` })), bar);
      bar.style.marginLeft = `${from / t.total * 100}%`;
      bar.style.width = `max(4px, ${ms / t.total * 100}%)`;
      return row;
    }), ...output(t.out)],
    changes: c => [make("ul", { className: "changes" }, ...c.list.map(([when, what]) => make("li", {}, make("b", { textContent: when }), make("span", { textContent: what }))))]
  };

  start(0);
}
