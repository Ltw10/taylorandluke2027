(async function () {
  const form = document.querySelector("#rsvp-form");
  if (!form) return;

  const closed = document.querySelector("#rsvp-closed");
  const deckClosed = document.querySelector("#rsvp-deck-closed");
  const deckOpen = document.querySelector("#rsvp-deck-open");

  function showClosed() {
    form.hidden = true;
    if (closed) closed.hidden = false;
    if (deckClosed) deckClosed.hidden = false;
    if (deckOpen) deckOpen.hidden = true;
  }

  async function rsvpIsOpen() {
    const wedding = window.WEDDING || {};
    if (!wedding.supabaseUrl || !wedding.supabaseAnonKey) return false;

    try {
      const response = await fetch(
        String(wedding.supabaseUrl).replace(/\/$/, "") + "/rest/v1/rpc/wedding_rsvp_open",
        {
          method: "POST",
          headers: {
            apikey: wedding.supabaseAnonKey,
            Authorization: "Bearer " + wedding.supabaseAnonKey,
            "Content-Type": "application/json",
          },
          body: "{}",
        }
      );
      if (!response.ok) return false;
      return Boolean(await response.json());
    } catch (error) {
      return false;
    }
  }

  if (!(await rsvpIsOpen())) return;

  form.hidden = false;
  if (closed) closed.hidden = true;
  if (deckClosed) deckClosed.hidden = true;
  if (deckOpen) deckOpen.hidden = false;

  const status = document.querySelector("#form-status");
  const thankYou = document.querySelector("#thank-you");
  const lookupStep = form.querySelector("[data-step=lookup]");
  const partyStep = form.querySelector("[data-step=party]");
  const dietStep = form.querySelector("[data-step=diet]");
  const partyList = form.querySelector("[data-party-list]");
  const dietList = form.querySelector("[data-diet-list]");
  const partyContinue = form.querySelector("[data-party-continue]");
  const nameInput = form.querySelector("[name=full_name]");
  const suggestionList = form.querySelector("#name-suggestions");
  const lookupButton = lookupStep.querySelector("button[type=submit]");

  let currentStep = "lookup";
  let lookupName = "";
  let suggestions = [];
  let activeSuggestion = -1;
  let suggestTimer = 0;
  let suggestRequest = 0;

  function say(message, kind) {
    status.textContent = message;
    status.className = "form-status" + (kind ? " is-" + kind : "");
    if (message) status.scrollIntoView({ block: "nearest" });
  }

  function config() {
    return window.WEDDING || {};
  }

  function ready() {
    const wedding = config();
    return Boolean(wedding.supabaseUrl && wedding.supabaseAnonKey);
  }

  function apiHeaders() {
    const wedding = config();
    return {
      apikey: wedding.supabaseAnonKey,
      Authorization: "Bearer " + wedding.supabaseAnonKey,
      "Content-Type": "application/json",
    };
  }

  function apiUrl(path) {
    return String(config().supabaseUrl || "").replace(/\/$/, "") + path;
  }

  function hideSuggestions() {
    suggestions = [];
    activeSuggestion = -1;
    suggestionList.replaceChildren();
    suggestionList.hidden = true;
    nameInput.setAttribute("aria-expanded", "false");
    nameInput.removeAttribute("aria-activedescendant");
  }

  function highlightSuggestion(index) {
    const buttons = suggestionList.querySelectorAll("button");
    buttons.forEach(function (button, buttonIndex) {
      const active = buttonIndex === index;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    activeSuggestion = index;
    if (index >= 0 && buttons[index]) {
      nameInput.setAttribute("aria-activedescendant", buttons[index].id);
    } else {
      nameInput.removeAttribute("aria-activedescendant");
    }
  }

  function chooseSuggestion(name) {
    nameInput.value = name;
    hideSuggestions();
    nameInput.focus();
  }

  function renderSuggestions(names) {
    suggestions = names;
    activeSuggestion = -1;
    suggestionList.replaceChildren();

    if (!names.length) {
      hideSuggestions();
      return;
    }

    names.forEach(function (name, index) {
      const item = document.createElement("li");
      item.setAttribute("role", "presentation");
      const button = document.createElement("button");
      button.type = "button";
      button.id = "name-suggestion-" + index;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", "false");
      button.textContent = name;
      button.addEventListener("mousedown", function (event) {
        event.preventDefault();
        chooseSuggestion(name);
      });
      item.append(button);
      suggestionList.append(item);
    });

    suggestionList.hidden = false;
    nameInput.setAttribute("aria-expanded", "true");
  }

  async function loadSuggestions() {
    const query = String(nameInput.value || "").trim();
    if (!ready() || query.length < 2) {
      hideSuggestions();
      return;
    }

    const requestId = ++suggestRequest;
    try {
      const response = await fetch(apiUrl("/rest/v1/rpc/suggest_wedding_guests"), {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({ guest_name: query }),
      });
      if (!response.ok) throw new Error("suggest failed");
      const names = await response.json();
      if (requestId !== suggestRequest) return;
      renderSuggestions(Array.isArray(names) ? names : []);
    } catch (error) {
      if (requestId === suggestRequest) hideSuggestions();
    }
  }

  function queueSuggestions() {
    window.clearTimeout(suggestTimer);
    suggestTimer = window.setTimeout(loadSuggestions, 160);
  }

  function showStep(step) {
    currentStep = step;
    lookupStep.hidden = step !== "lookup";
    partyStep.hidden = step !== "party";
    dietStep.hidden = step !== "diet";
    say("");

    const focusTarget = step === "lookup"
      ? nameInput
      : form.querySelector("[data-step=" + step + "] input, [data-step=" + step + "] button");
    if (focusTarget) focusTarget.focus();
  }

  function selectedGuests() {
    return Array.prototype.map.call(partyList.querySelectorAll("[data-guest]"), function (row) {
      const checkbox = row.querySelector("input[type=checkbox]");
      const nameField = row.querySelector("[data-guest-name]");
      const listedName = row.dataset.listedName;
      const typedName = nameField ? String(nameField.value || "").trim() : "";
      return {
        listedName: listedName,
        name: typedName || listedName,
        attending: Boolean(checkbox && checkbox.checked),
        placeholder: row.dataset.placeholder === "true",
        nameField: nameField,
      };
    });
  }

  function renderParty(guests) {
    partyList.replaceChildren();
    guests.forEach(function (guest, index) {
      const listedName = guest.name;
      const placeholder = Boolean(guest.placeholder);
      const row = document.createElement("div");
      row.className = "party-guest";
      row.dataset.guest = String(index);
      row.dataset.listedName = listedName;
      row.dataset.placeholder = placeholder ? "true" : "false";

      const label = document.createElement("label");
      label.className = "choice";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "guest_" + index;
      const text = document.createElement("span");
      text.textContent = listedName;
      label.append(checkbox, text);
      row.append(label);

      if (placeholder) {
        const nameLabel = document.createElement("label");
        nameLabel.className = "guest-name";
        nameLabel.hidden = true;
        const caption = document.createElement("span");
        caption.textContent = "Guest name";
        const input = document.createElement("input");
        input.type = "text";
        input.dataset.guestName = "true";
        input.autocomplete = "name";
        const namedPlusOne = listedName.match(/\(([^)]+)\)/);
        if (namedPlusOne && !/[?]/.test(namedPlusOne[1])) {
          input.value = namedPlusOne[1].trim();
        }
        nameLabel.append(caption, input);
        row.append(nameLabel);

        checkbox.addEventListener("change", function () {
          nameLabel.hidden = !checkbox.checked;
          if (checkbox.checked) input.focus();
        });
      }

      partyList.append(row);
    });
  }

  function renderDiet(guests) {
    dietList.replaceChildren();
    guests.forEach(function (guest, index) {
      const label = document.createElement("label");
      const caption = document.createElement("span");
      caption.textContent = guest.name;
      const input = document.createElement("input");
      input.type = "text";
      input.name = "diet_" + index;
      input.dataset.dietFor = guest.name;
      input.placeholder = "None";
      label.append(caption, input);
      dietList.append(label);
    });
  }

  function comingGuests() {
    return selectedGuests().filter(function (guest) {
      return guest.attending;
    });
  }

  function updatePartyButton() {
    const anyComing = comingGuests().length > 0;
    partyContinue.textContent = anyComing ? "Continue" : "Send reply";
  }

  async function goToParty() {
    hideSuggestions();
    lookupName = String(nameInput.value || "").trim();

    if (!lookupName) {
      say("Please enter your name.", "error");
      nameInput.focus();
      return;
    }

    if (!ready()) {
      say("RSVPs aren't open just yet. Please check back soon.", "error");
      return;
    }

    lookupButton.disabled = true;
    const previousLabel = lookupButton.textContent;
    lookupButton.textContent = "Looking";

    try {
      const response = await fetch(apiUrl("/rest/v1/rpc/lookup_wedding_party"), {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({ guest_name: lookupName }),
      });
      if (!response.ok) throw new Error("lookup failed");
      const result = await response.json();

      if (result.status === "closed") {
        showClosed();
        return;
      }
      if (result.status === "not_ready") {
        say("The guest list isn't ready yet. Please check back soon.", "error");
        return;
      }
      if (result.status === "ambiguous") {
        say("A few invitations match that name. Please enter the full name from your invitation.", "error");
        return;
      }
      if (result.status !== "ok" || !Array.isArray(result.guests) || !result.guests.length) {
        say("We couldn't find that name. Try it as it appears on your invitation.", "error");
        return;
      }

      renderParty(result.guests);
      updatePartyButton();
      showStep("party");
    } catch (error) {
      say("We couldn't look that up. Please try again in a moment.", "error");
    } finally {
      lookupButton.disabled = false;
      lookupButton.textContent = previousLabel;
    }
  }

  function goToDietOrSend() {
    const guests = selectedGuests();
    const missingName = guests.find(function (guest) {
      return guest.attending && guest.placeholder && guest.nameField && !String(guest.nameField.value || "").trim();
    });
    if (missingName) {
      say("Please add the name of your guest.", "error");
      missingName.nameField.focus();
      return;
    }

    const coming = guests.filter(function (guest) {
      return guest.attending;
    });
    if (!coming.length) {
      submitReply([]);
      return;
    }

    renderDiet(coming);
    showStep("diet");
  }

  function replyPayload(coming) {
    const dietByName = {};
    coming.forEach(function (guest) {
      const field = Array.prototype.find.call(dietList.querySelectorAll("[data-diet-for]"), function (input) {
        return input.dataset.dietFor === guest.name;
      });
      dietByName[guest.name] = field ? String(field.value || "").trim() : "";
    });

    return selectedGuests().map(function (guest) {
      return {
        listed_name: guest.listedName,
        name: guest.name,
        attending: guest.attending,
        dietary: guest.attending ? (dietByName[guest.name] || "") : "",
      };
    });
  }

  async function submitReply(coming) {
    if (!ready()) {
      say("RSVPs aren't open just yet. Please check back soon.", "error");
      return;
    }

    const submitButtons = form.querySelectorAll("button[type=submit]");
    submitButtons.forEach(function (button) { button.disabled = true; });
    const activeButton = currentStep === "diet"
      ? dietStep.querySelector("button[type=submit]")
      : partyContinue;
    const previousLabel = activeButton.textContent;
    activeButton.textContent = "Sending";

    try {
      const response = await fetch(apiUrl("/rest/v1/rpc/submit_wedding_rsvp"), {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({
          guest_name: lookupName,
          replies: replyPayload(coming),
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(function () { return {}; });
        if (/closed/i.test(String(body.message || ""))) {
          showClosed();
          return;
        }
        throw new Error("save failed");
      }

      form.hidden = true;
      thankYou.hidden = false;
      thankYou.textContent = coming.length
        ? "We'll save you a seat. Thank you."
        : "Thank you for telling us. We'll miss you.";
    } catch (error) {
      say("We couldn't save that. Please try again in a moment.", "error");
      submitButtons.forEach(function (button) { button.disabled = false; });
      activeButton.textContent = previousLabel;
    }
  }

  nameInput.addEventListener("input", queueSuggestions);

  nameInput.addEventListener("keydown", function (event) {
    if (suggestionList.hidden) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      highlightSuggestion(Math.min(activeSuggestion + 1, suggestions.length - 1));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      highlightSuggestion(Math.max(activeSuggestion - 1, 0));
      return;
    }

    if (event.key === "Enter" && activeSuggestion >= 0) {
      event.preventDefault();
      chooseSuggestion(suggestions[activeSuggestion]);
      return;
    }

    if (event.key === "Escape") {
      hideSuggestions();
    }
  });

  nameInput.addEventListener("blur", function () {
    window.setTimeout(hideSuggestions, 120);
  });

  partyList.addEventListener("change", function (event) {
    if (event.target.matches("input[type=checkbox]")) updatePartyButton();
  });

  form.querySelectorAll("[data-back]").forEach(function (button) {
    button.addEventListener("click", function () {
      showStep(button.dataset.back);
    });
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

    if (currentStep === "lookup") {
      await goToParty();
      return;
    }

    if (currentStep === "party") {
      goToDietOrSend();
      return;
    }

    submitReply(comingGuests());
  });
})();
