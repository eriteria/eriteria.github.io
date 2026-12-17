// The same question the API answers, asked of the sample homes' real streets in Lagos.
// Street names and positions are from OpenStreetMap (openstreetmap.org/copyright).
{
  const AREAS = [
    ["Ikoyi", [["Agodogba Avenue", 6.460925, 3.437082], ["Bankole Cardoso Avenue", 6.452989, 3.437644], ["Femi Okunnu Road", 6.449926, 3.442251], ["Ikoya Avenue", 6.444517, 3.440546], ["Oba Elegushi Road", 6.45444, 3.42776], ["Olumegbon Road", 6.450022, 3.431233], ["Onisiwo Road", 6.448009, 3.4392], ["Reeve Road", 6.453321, 3.440918]]],
    ["Lekki Phase 1", [["Abayomi Shonuga Crescent", 6.441154, 3.471045], ["Ahmad Tijani Otton Street", 6.444928, 3.473609], ["Charles Ifeanyi Street", 6.443695, 3.466547], ["Dapo Solanke Close", 6.449531, 3.476663], ["Godwin Omene Street", 6.441315, 3.477856], ["Jolayemi Street", 6.455045, 3.476213], ["Olarenwaju Ninalowo Crescent", 6.441946, 3.470143], ["Segun Oshin Close", 6.454484, 3.477497]]],
    ["Ikeja GRA", [["Adeyemo Alakija Street", 6.577284, 3.354132], ["Ayoola Coker Street", 6.582394, 3.351996], ["Harold Sodipo Crescent", 6.58853, 3.352489], ["Ladoke Akintola Street", 6.5785, 3.356085], ["Oba Dosumu Street", 6.58197, 3.357464], ["Oduduwa Way", 6.570513, 3.350896], ["Olatunbosun Street", 6.576587, 3.363417], ["Sasegbon Street", 6.575045, 3.356081]]],
    ["Yaba", [["Abudu Street", 6.518399, 3.382102], ["Ageshin Street", 6.515699, 3.382836], ["Andoyi Street", 6.510609, 3.384815], ["Dapo Bode-Thomas Street", 6.508273, 3.373796], ["Ireti Street", 6.508855, 3.377853], ["Little Road", 6.510578, 3.376492], ["Montgomery Road", 6.508904, 3.37354], ["Sawyer Street", 6.508321, 3.378276]]],
    ["Surulere", [["Abiodun Ogunayo Street", 6.498981, 3.346163], ["Adetayo Shode Street", 6.494924, 3.343751], ["Awoyemi Close", 6.503462, 3.352441], ["Femi Ayantuga Crescent", 6.495387, 3.351351], ["Ishau Adewale Street", 6.491098, 3.358837], ["Modupe Johnson Crescent", 6.492971, 3.357341], ["Olayemi Street", 6.499278, 3.346585], ["Rasaq Balogun Street", 6.49325, 3.361291]]]
  ];
  const $ = id => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const add = (name, attrs) => {
    const el = document.createElementNS(NS, name);
    for (const key in attrs) el.setAttribute(key, attrs[key]);
    return $("plot").appendChild(el);
  };

  // Kilometres on a flat sheet are close enough for drawing a city; the list uses the real distance
  const LAT = 6.52, LNG = 3.40, KM = 110.6, WIDE = KM * Math.cos(LAT * Math.PI / 180) * 1.0067, SCALE = 24;
  const toX = lng => 300 + (lng - LNG) * WIDE * SCALE, toY = lat => 220 - (lat - LAT) * KM * SCALE;
  const km = (a, b) => {
    const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  };

  const circle = add("circle", { class: "reach" });
  const homes = AREAS.flatMap(([area, streets]) => streets.map(([street, lat, lng]) => ({ area, street, lat, lng, dot: add("circle", { class: "home", r: 6, cx: toX(lng), cy: toY(lat) }) })));
  for (const [area, streets] of AREAS) {
    const x = streets.reduce((sum, s) => sum + toX(s[2]), 0) / streets.length, y = Math.min(...streets.map(s => toY(s[1]))) - 14;
    add("text", { x, y, "text-anchor": "middle" }).textContent = area;
  }
  const pin = add("path", { class: "pin", d: "M0 0C-5 -12 -15 -17 -15 -28a15 15 0 0 1 30 0C15 -17 5 -12 0 0z" });
  const here = { lat: 6.512, lng: 3.379 };

  function search() {
    const radius = Number($("radius").value);
    $("km").textContent = radius + " km";
    circle.setAttribute("cx", toX(here.lng)); circle.setAttribute("cy", toY(here.lat)); circle.setAttribute("r", radius * SCALE);
    pin.setAttribute("transform", `translate(${toX(here.lng)} ${toY(here.lat)})`);
    const found = homes.map(h => ({ ...h, d: km(here, h) })).filter(h => { h.dot.classList.toggle("in", h.d <= radius); return h.d <= radius; }).sort((a, b) => a.d - b.d);
    $("found").textContent = `${found.length} of ${homes.length} streets within ${radius} km, nearest first` + (found.length ? "" : ". Try a wider circle.");
    $("query").textContent = `?lat=${here.lat.toFixed(3)}&lng=${here.lng.toFixed(3)}&radius=${radius}`;
    $("nearest").replaceChildren(...found.slice(0, 5).map(h => {
      const li = document.createElement("li"), b = document.createElement("b");
      b.textContent = h.d.toFixed(1) + " km";
      li.append(b, ` ${h.street}, ${h.area}`);
      return li;
    }));
  }

  $("radius").addEventListener("input", search);
  $("plot").addEventListener("click", event => {
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform($("plot").getScreenCTM().inverse());
    here.lng = LNG + (at.x - 300) / SCALE / WIDE; here.lat = LAT - (at.y - 220) / SCALE / KM;
    search();
  });
  search();
}
