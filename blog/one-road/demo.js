// Send a change down the road and see which station stops a mistake.
{
  const $ = id => document.getElementById(id);
  const stations = [...document.querySelectorAll("#stations li")];
  const tell = text => { $("tell").textContent = text; };
  const CATCH = {
    test: [1, "The tests stopped it, soon after the push. Only the developer saw it, while it was still fresh in their mind."],
    secret: [2, "The security scan found the password and stopped the change before it became part of an image."],
    button: [4, "The machines were happy, but the inspector wasn't. QA spotted it on staging, and it went back to the station."],
    start: [6, "The check right after the deploy noticed, and the road put v1.4.0 back by itself. The database copy was there too, just in case."]
  };
  const PASSED = ["Pushed from the developer's own branch.", "Every test passed.", "The security scan is clean.", "Cooked once: the image is built and on staging.", "QA approved it. This exact image is now v1.4.1.", "One person pressed deploy. The database was copied first.", "Checked and live. Nobody cooked it twice."];
  let timer = 0;

  function reset() {
    clearTimeout(timer);
    stations.forEach(s => { s.className = ""; });
    $("version").textContent = "v1.4.0";
    $("go").disabled = false;
  }

  function walk(i, mistake) {
    stations.forEach((s, k) => s.classList.toggle("here", k === i));
    const [where, why] = CATCH[mistake] || [];
    timer = setTimeout(() => {
      stations[i].classList.remove("here");
      if (i === where) {
        stations[i].classList.add("caught");
        tell(why);
        $("go").disabled = false;
        return;
      }
      stations[i].classList.add("done");
      tell(PASSED[i]);
      if (i < stations.length - 1) return walk(i + 1, mistake);
      $("version").textContent = "v1.4.1";
      $("go").disabled = false;
    }, 1150);
  }

  $("go").addEventListener("click", () => {
    reset();
    $("go").disabled = true;
    tell("On its way…");
    walk(0, document.querySelector("input[name=mistake]:checked").value);
  });
  document.querySelectorAll("input[name=mistake]").forEach(input => input.addEventListener("change", () => {
    reset();
    tell(input.value === "none" ? "A good change. Send it." : "Send it, and see which station notices.");
  }));
}
