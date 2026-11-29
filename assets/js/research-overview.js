(function () {
  "use strict";
  var credit = document.querySelector(".research-map__credit");
  if (credit) {
    document.addEventListener("click", function (event) {
      if (!credit.contains(event.target)) credit.removeAttribute("open");
    });
    credit.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        credit.removeAttribute("open");
        credit.querySelector("summary").focus();
        event.stopPropagation();
      }
    });
  }
  var video = document.getElementById("research-4d-video");
  if (!video) return;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var visible = false;
  var userPaused = reducedMotion.matches;
  var automaticPause = false;
  function updatePlayback() {
    if (visible && !document.hidden && !userPaused) {
      var promise = video.play();
      if (promise) promise.catch(function () { /* Native controls remain available. */ });
    } else if (!video.paused) {
      automaticPause = true;
      video.pause();
    }
  }
  video.addEventListener("pause", function () {
    if (automaticPause) automaticPause = false;
    else userPaused = true;
  });
  video.addEventListener("play", function () { userPaused = false; });
  document.addEventListener("visibilitychange", updatePlayback);
  reducedMotion.addEventListener("change", function (event) {
    userPaused = event.matches;
    updatePlayback();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      updatePlayback();
    }, { threshold: 0.15 }).observe(video);
  }
}());
