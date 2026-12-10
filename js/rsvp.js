(function () {
  const form = document.querySelector("#rsvp-form");
  if (!form) return;

  const status = document.querySelector("#form-status");
  const party = document.querySelector("[data-party]");
  const thankYou = document.querySelector("#thank-you");
  const button = form.querySelector("button[type=submit]");

  function say(message, kind) {
    status.textContent = message;
    status.className = "form-status" + (kind ? " is-" + kind : "");
    if (message) status.scrollIntoView({ block: "nearest" });
  }

  form.addEventListener("change", function (event) {
    if (event.target.name !== "attending" || !party) return;
    party.hidden = form.attending.value === "no";
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    say("");

    const data = new FormData(form);
    if (String(data.get("fax_number") || "").trim()) {
      form.hidden = true;
      thankYou.hidden = false;
      return;
    }

    const fullName = String(data.get("full_name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const attending = data.get("attending");
    const partyNames = String(data.get("party_names") || "").trim();
    const notes = String(data.get("notes") || "").trim();

    if (!fullName || !email || (attending !== "yes" && attending !== "no")) {
      say("Please add your name, email, and whether you can come.", "error");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      say("That email doesn't look quite right.", "error");
      return;
    }

    const config = window.WEDDING || {};
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      say("RSVPs aren't open just yet. Please check back soon.", "error");
      return;
    }

    button.disabled = true;
    const previousLabel = button.textContent;
    button.textContent = "Sending";

    try {
      const response = await fetch(config.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rsvps", {
        method: "POST",
        headers: {
          apikey: config.supabaseAnonKey,
          Authorization: "Bearer " + config.supabaseAnonKey,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          full_name: fullName,
          email: email,
          attending: attending === "yes",
          party_names: attending === "yes" && partyNames ? partyNames : null,
          notes: notes || null,
        }),
      });

      if (!response.ok) throw new Error("save failed");

      form.hidden = true;
      thankYou.hidden = false;
      thankYou.textContent = attending === "yes"
        ? "We'll save you a seat. Thank you."
        : "Thank you for telling us. We'll miss you.";
    } catch (error) {
      say("We couldn't save that. Please try again in a moment.", "error");
      button.disabled = false;
      button.textContent = previousLabel;
    }
  });
})();
