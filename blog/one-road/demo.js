// Send a change down the road and see which station stops a mistake.
{
  const $ = id => document.getElementById(id);
  const stations = [...document.querySelectorAll("#stations li")];
  const tell = text => { $("tell").textContent = text; };
  const CATCH = {
    test: [0, "A unit test failed, soon after the push. Nothing was built or deployed, and only the developer saw it."],
    secret: [1, "The secret scan reads the whole Git history, so deleting the line in a later commit doesn't hide it. The password has to be changed too."],
    root: [2, "The tests were happy with the code. The contract test looked at the container itself, saw that it runs as root, and stopped it."],
    button: [4, "Every automatic check passed, because nothing is broken. It took a person trying it on staging to see it."],
    start: [6, "The smoke test failed twice, so v1.4.0 went back by itself. The database copy from before the deploy is there if somebody needs it."]
  };
  const PASSED = ["Every unit test passed.", "No secrets, and no known holes in the dependencies.", "The container started and kept its contract.", "The image is on staging, and the short load test passed.", "A person tried it and approved it, so this commit is tagged v1.4.1.", "Somebody pressed deploy. The database was copied first.", "The smoke test passed. v1.4.1 is live."];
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
