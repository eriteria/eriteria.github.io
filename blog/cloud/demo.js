// A small cluster to play with: machines run on one server, their disks have copies on three.
{
  const $ = id => document.getElementById(id);
  const COLOURS = ["#ffd166", "#ff8a6b", "#7ee2c4", "#b9d9ff", "#f3ead9", "#e6b8ff"];
  const tell = text => { $("tell").textContent = text; };
  const list = names => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names.at(-1);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const machines = [];
  let resting = null;

  const servers = [1, 2, 3, 4].map(n => {
    const el = document.createElement("li");
    el.innerHTML = `<div class="name">Server ${n}</div><small>Machines</small><div class="vms"></div><small>Disk copies</small><div class="copies"></div><button class="btn" type="button">Restart</button>`;
    $("servers").append(el);
    const server = { n, el, vms: el.querySelector(".vms"), copies: el.querySelector(".copies"), button: el.querySelector("button") };
    server.button.addEventListener("click", () => restart(server));
    return server;
  });

  const load = server => machines.filter(m => m.host === server).length;
  const quietest = except => servers.filter(s => s !== resting && s !== except).sort((a, b) => load(a) - load(b))[0];

  function place(machine, host) {
    const from = machine.el.isConnected && machine.el.getBoundingClientRect();
    machine.host = host;
    host.vms.append(machine.el);
    if (!from || still.matches) return;
    const to = machine.el.getBoundingClientRect();
    machine.el.animate([{ transform: `translate(${from.x - to.x}px,${from.y - to.y}px)` }, { transform: "none" }], { duration: 650, easing: "ease-in-out" });
  }

  function start(quiet) {
    const i = machines.length, name = "ABCDEF"[i], host = quietest();
    const el = document.createElement("button");
    el.type = "button"; el.className = "vm"; el.textContent = name; el.style.background = COLOURS[i];
    el.setAttribute("aria-label", `Move machine ${name} to another server`);
    const machine = { name, el };
    el.addEventListener("click", () => move(machine));
    const homes = [0, 1, 2].map(k => servers[(i + k) % 4]);
    for (const s of homes) {
      const copy = document.createElement("i");
      copy.textContent = name; copy.style.background = COLOURS[i];
      s.copies.append(copy);
    }
    place(machine, host);
    machines.push(machine);
    $("add").disabled = machines.length === 6;
    if (!quiet) tell(`Machine ${name} runs on server ${host.n}. Its disk is stored three times, on servers ${list(homes.map(s => s.n).sort())}.`);
  }

  function move(machine) {
    if (machine.host === resting) return tell(`Server ${resting.n} is restarting. Machine ${machine.name} will be back with it in a moment.`);
    const to = quietest(machine.host);
    place(machine, to);
    tell(`Machine ${machine.name} moved to server ${to.n} and kept running. Its disk didn't move at all, because every server can reach every copy.`);
  }

  function restart(server) {
    resting = server;
    server.el.classList.add("off");
    servers.forEach(s => { s.button.disabled = true; });
    const here = machines.filter(m => m.host === server).map(m => m.name);
    tell(`Server ${server.n} is restarting. Look at its disk copies: each one has twins on other servers, so all the data is still there.`);
    setTimeout(() => {
      resting = null;
      server.el.classList.remove("off");
      servers.forEach(s => { s.button.disabled = false; });
      tell(`Server ${server.n} is back and its copies have caught up. ${here.length ? `Machine${here.length > 1 ? "s" : ""} ${list(here)} started again without anyone's help.` : "It's ready for new machines."}`);
    }, 4500);
  }

  $("add").addEventListener("click", () => start());
  start(true); start(true); start(true);
}
