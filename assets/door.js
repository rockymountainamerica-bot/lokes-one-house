/* LOKES ONE thin desk door.
   Clicks post to the shared C3i door at https://c3i.vanism.ai/api/door.
   Replies are scripted on that server. This file does not invent answers.
   If the door is unreachable, the page falls back to email. */
(function () {
  "use strict";

  var API = window.LOKES_DOOR_API || "https://c3i.vanism.ai/api";
  var SOURCE = "lokes.one";
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var replyEl = document.getElementById("door-reply");
  var choicesEl = document.getElementById("door-choices");
  var captureForm = document.getElementById("door-capture");
  var statusEl = document.getElementById("door-status");
  var sessionId = "";

  function track(event, target) {
    fetch(API + "/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: event, target: target }),
      keepalive: true,
    }).catch(function () {});
  }

  function post(body) {
    return fetch(API + "/door", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.assign({ source: SOURCE, sessionId: sessionId || undefined }, body)),
    }).then(function (response) {
      if (!response.ok) throw new Error("door " + response.status);
      return response.json();
    });
  }

  function render(view) {
    if (!replyEl || !choicesEl || !captureForm) return;
    replyEl.textContent = view.reply;
    choicesEl.textContent = "";
    (view.choices || []).forEach(function (choice) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "door-choice";
      button.textContent = choice.label;
      button.addEventListener("click", function () {
        choose(choice.id);
      });
      choicesEl.appendChild(button);
    });
    captureForm.hidden = !view.capture;
  }

  function fail() {
    if (!statusEl) return;
    statusEl.innerHTML =
      'The desk is offline — email <a href="mailto:nicholas@vanism.ai?subject=C3i%20Engine%20inquiry">nicholas@vanism.ai</a>.';
    statusEl.setAttribute("data-tone", "error");
  }

  function choose(choiceId) {
    if (statusEl) {
      statusEl.textContent = "";
      statusEl.removeAttribute("data-tone");
    }
    post({ choice: choiceId })
      .then(function (view) {
        sessionId = view.sessionId || sessionId;
        render(view);
      })
      .catch(fail);
  }

  function begin(choiceId) {
    sessionId = "";
    var engage = document.getElementById("engage");
    if (engage && engage.scrollIntoView) engage.scrollIntoView({ behavior: "smooth" });
    choose(choiceId);
  }

  track("page_view", "lokes_home");

  document.addEventListener("click", function (clickEvent) {
    var node = clickEvent.target && clickEvent.target.closest ? clickEvent.target.closest("[data-track]") : null;
    if (node && node.getAttribute("data-track")) track("cta_click", node.getAttribute("data-track"));
    var door = clickEvent.target && clickEvent.target.closest ? clickEvent.target.closest("[data-door]") : null;
    if (door && door.getAttribute("data-door")) {
      clickEvent.preventDefault();
      begin(door.getAttribute("data-door"));
    }
  });

  if (captureForm) {
    captureForm.addEventListener("submit", function (submitEvent) {
      submitEvent.preventDefault();
      var data = new FormData(captureForm);
      var name = String(data.get("name") || "").trim();
      var email = String(data.get("email") || "").trim();
      var organization = String(data.get("organization") || "").trim();
      if (!name || !EMAIL.test(email)) {
        if (statusEl) {
          statusEl.textContent = "Please leave a name and a valid work email.";
          statusEl.setAttribute("data-tone", "error");
        }
        return;
      }
      var button = captureForm.querySelector("button[type=submit]");
      if (button) button.disabled = true;
      if (statusEl) {
        statusEl.textContent = "Sending…";
        statusEl.setAttribute("data-tone", "busy");
      }
      post({ capture: true, name: name, email: email, organization: organization })
        .then(function () {
          track("lead_submitted", "door");
          captureForm.reset();
          captureForm.hidden = true;
          if (choicesEl) choicesEl.textContent = "";
          if (replyEl) replyEl.textContent = "Received. We respond within one business day.";
          if (statusEl) {
            statusEl.textContent = "";
            statusEl.setAttribute("data-tone", "ok");
          }
          sessionId = "";
        })
        .catch(fail)
        .then(function () {
          if (button) button.disabled = false;
        });
    });
  }

  render({
    reply: "The desk is open. What do you need?",
    choices: [
      { id: "install", label: "Install it" },
      { id: "info", label: "More information" },
      { id: "briefing", label: "A briefing" },
    ],
    capture: false,
  });
})();
