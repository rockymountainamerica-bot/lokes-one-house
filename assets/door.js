/* LOKES ONE front door: lead intake and click-through beacons.
   Leads and counters land in the shared C3i control room at
   https://c3i.vanism.ai/control/ (api on the same host, CORS-open for POST).
   No build step. */
(function () {
  "use strict";

  var API = window.LOKES_DOOR_API || "https://c3i.vanism.ai/api"; // override for local preview
  var SOURCE = "lokes.one";

  function post(path, body) {
    return fetch(API + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    });
  }

  function track(event, target) {
    post("/track", { event: event, target: target }).catch(function () {});
  }

  track("page_view", "lokes_home");

  document.addEventListener("click", function (clickEvent) {
    var node = clickEvent.target && clickEvent.target.closest ? clickEvent.target.closest("[data-track]") : null;
    if (node && node.getAttribute("data-track")) {
      track("cta_click", node.getAttribute("data-track"));
    }
  });

  var form = document.getElementById("lead-form");
  var status = document.getElementById("lead-status");
  if (!form || !status) return;

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  form.addEventListener("submit", function (submitEvent) {
    submitEvent.preventDefault();
    var data = new FormData(form);
    var lead = {
      name: String(data.get("name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      organization: String(data.get("organization") || "").trim(),
      interest: String(data.get("interest") || ""),
      message: String(data.get("message") || "").trim(),
      source: SOURCE,
    };
    if (!lead.name) {
      status.textContent = "Please tell us your name.";
      status.setAttribute("data-tone", "error");
      return;
    }
    if (!EMAIL.test(lead.email)) {
      status.textContent = "Please use a valid work email.";
      status.setAttribute("data-tone", "error");
      return;
    }

    var button = form.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    status.textContent = "Sending…";
    status.setAttribute("data-tone", "busy");

    post("/leads", lead)
      .then(function (response) {
        if (!response.ok) throw new Error("lead submit failed: " + response.status);
        track("lead_submitted", lead.interest);
        form.reset();
        status.textContent = "Received. We respond within one business day.";
        status.setAttribute("data-tone", "ok");
      })
      .catch(function () {
        status.innerHTML =
          'Could not send right now — email us at <a href="mailto:nicholas@vanism.ai?subject=C3i%20Engine%20inquiry">nicholas@vanism.ai</a>.';
        status.setAttribute("data-tone", "error");
      })
      .then(function () {
        if (button) button.disabled = false;
      });
  });
})();
