(function () {
  const config = window.WEDDING || {};
  const base = String(config.supabaseUrl || "").replace(/\/$/, "");
  const key = config.supabaseAnonKey || "";
  const ready = Boolean(base && key);
  const storageKey = "lt-admin-session";

  const loginPanel = document.querySelector("#login-panel");
  const listPanel = document.querySelector("#list-panel");
  const loginForm = document.querySelector("#admin-login");
  const loginStatus = document.querySelector("#login-status");
  const rowsEl = document.querySelector("#rsvp-rows");
  const emptyState = document.querySelector("#empty-state");
  const signedInAs = document.querySelector("#signed-in-as");
  const countAll = document.querySelector("#count-all");
  const countYes = document.querySelector("#count-yes");
  const countNo = document.querySelector("#count-no");
  const heading = document.querySelector("#admin-heading");
  const deck = document.querySelector("#admin-deck");
  const responsesPanel = document.querySelector("#responses-panel");
  const partiesPanel = document.querySelector("#parties-panel");
  const tabResponses = document.querySelector("#tab-responses");
  const tabParties = document.querySelector("#tab-parties");
  const partyGrid = document.querySelector("#party-grid");
  const partiesEmpty = document.querySelector("#parties-empty");
  const partySearch = document.querySelector("#party-search");
  const countParties = document.querySelector("#count-parties");
  const countGuests = document.querySelector("#count-guests");
  const rsvpSwitchCopy = document.querySelector("#rsvp-switch-copy");
  const rsvpSwitchButton = document.querySelector("#rsvp-switch-button");
  const rsvpSwitchStatus = document.querySelector("#rsvp-switch-status");

  let rsvpOpen = false;

  let currentTab = "responses";
  let parties = [];

  function say(message, kind) {
    loginStatus.textContent = message;
    loginStatus.className = "form-status" + (kind ? " is-" + kind : "");
  }

  function loadSession() {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || "null");
    } catch (error) {
      return null;
    }
  }

  function saveSession(data) {
    localStorage.setItem(storageKey, JSON.stringify({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at,
      email: data.user && data.user.email,
    }));
  }

  function clearSession() {
    localStorage.removeItem(storageKey);
  }

  function authHeaders(token) {
    return {
      apikey: key,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    };
  }

  async function refreshSession(session) {
    const response = await fetch(base + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });

    if (!response.ok) {
      clearSession();
      return null;
    }

    const data = await response.json();
    if (session.email && (!data.user || !data.user.email)) {
      data.user = { email: session.email };
    }
    saveSession(data);
    return loadSession();
  }

  async function ensureToken() {
    const session = loadSession();
    if (!session || !session.access_token) return null;
    const expiresAt = Number(session.expires_at) || 0;
    if (Date.now() / 1000 < expiresAt - 60) return session.access_token;
    const refreshed = await refreshSession(session);
    return refreshed && refreshed.access_token;
  }

  function showLogin() {
    listPanel.hidden = true;
    loginPanel.hidden = false;
    heading.textContent = "Responses";
    deck.textContent = "This page is just for us. Only a signed-in admin can read replies or open the form.";
  }

  function cell(label, text, className) {
    const td = document.createElement("td");
    td.dataset.label = label;
    td.textContent = text || "—";
    if (className) td.className = className;
    return td;
  }

  function render(rows) {
    rowsEl.replaceChildren();
    const coming = rows.filter((row) => row.attending).length;
    countAll.textContent = String(rows.length);
    countYes.textContent = String(coming);
    countNo.textContent = String(rows.length - coming);
    emptyState.hidden = rows.length > 0;

    const when = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

    rows.forEach(function (row) {
      const tr = document.createElement("tr");
      tr.append(
        cell("Received", row.created_at ? when.format(new Date(row.created_at)) : ""),
        cell("Name", row.full_name),
        cell("Email", row.email),
        cell("Attending", row.attending ? "Yes" : "No", row.attending ? "yes" : "no"),
        cell("Party", row.party_names, "pre"),
        cell("Notes", row.notes, "pre")
      );
      rowsEl.append(tr);
    });
  }

  function partyMatches(party, query) {
    if (!query) return true;
    const haystack = [party.label].concat((party.guests || []).map(function (guest) {
      return guest.full_name;
    })).join(" ").toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  function renderParties() {
    const query = String(partySearch.value || "").trim().toLowerCase();
    const visible = parties.filter(function (party) {
      return partyMatches(party, query);
    });
    const guestCount = parties.reduce(function (total, party) {
      return total + ((party.guests && party.guests.length) || 0);
    }, 0);

    countParties.textContent = String(parties.length);
    countGuests.textContent = String(guestCount);
    partyGrid.replaceChildren();
    partiesEmpty.hidden = visible.length > 0;
    partiesEmpty.textContent = parties.length ? "No parties match that search." : "No parties yet.";

    visible.forEach(function (party) {
      const guests = Array.isArray(party.guests) ? party.guests : [];
      const card = document.createElement("article");
      card.className = "party-card";

      const title = document.createElement("h2");
      title.textContent = party.label || "Party " + party.id;

      const meta = document.createElement("p");
      meta.className = "party-meta";
      meta.textContent = guests.length + (guests.length === 1 ? " person" : " people") + " · Party " + party.id;

      const list = document.createElement("ol");
      guests.forEach(function (guest) {
        const item = document.createElement("li");
        item.textContent = guest.full_name;
        list.append(item);
      });

      card.append(title, meta, list);
      partyGrid.append(card);
    });
  }

  function setTab(tab) {
    currentTab = tab === "parties" ? "parties" : "responses";
    const showingParties = currentTab === "parties";
    tabResponses.setAttribute("aria-selected", showingParties ? "false" : "true");
    tabParties.setAttribute("aria-selected", showingParties ? "true" : "false");
    responsesPanel.hidden = showingParties;
    partiesPanel.hidden = !showingParties;
    heading.textContent = showingParties ? "Parties" : "Responses";
    deck.textContent = showingParties
      ? "These are the invitations currently set up. Each group RSVPs together."
      : "This page is just for us. Only a signed-in admin can read replies or open the form.";
  }

  async function loadRows(token) {
    const response = await fetch(base + "/rest/v1/rpc/list_wedding_rsvps", {
      method: "POST",
      headers: authHeaders(token),
      body: "{}",
    });
    if (response.status === 401) {
      clearSession();
      throw new Error("Session expired. Sign in again.");
    }
    if (!response.ok) throw new Error("We couldn't load the replies.");
    return response.json();
  }

  async function loadParties(token) {
    const response = await fetch(base + "/rest/v1/rpc/list_wedding_parties", {
      method: "POST",
      headers: authHeaders(token),
      body: "{}",
    });
    if (response.status === 401) {
      clearSession();
      throw new Error("Session expired. Sign in again.");
    }
    if (!response.ok) throw new Error("We couldn't load the parties.");
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  }

  function renderRsvpSwitch() {
    rsvpSwitchCopy.textContent = rsvpOpen
      ? "The form is open. Guests can send a reply."
      : "The form is closed. Guests cannot send a reply.";
    rsvpSwitchButton.textContent = rsvpOpen ? "Close the form" : "Open the form";
  }

  function saySwitch(message, kind) {
    rsvpSwitchStatus.textContent = message;
    rsvpSwitchStatus.className = "form-status" + (kind ? " is-" + kind : "");
  }

  async function loadRsvpOpen(token) {
    const response = await fetch(base + "/rest/v1/rpc/wedding_rsvp_open", {
      method: "POST",
      headers: authHeaders(token),
      body: "{}",
    });
    if (response.status === 401) {
      clearSession();
      throw new Error("Session expired. Sign in again.");
    }
    if (!response.ok) throw new Error("We couldn't read whether the form is open.");
    rsvpOpen = Boolean(await response.json());
    renderRsvpSwitch();
  }

  async function setRsvpOpen(nextOpen) {
    const token = await ensureToken();
    if (!token) {
      showLogin();
      return;
    }

    rsvpSwitchButton.disabled = true;
    saySwitch("");

    try {
      const response = await fetch(base + "/rest/v1/rpc/set_wedding_rsvp_open", {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify({ is_open: nextOpen }),
      });
      if (response.status === 401) {
        clearSession();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok) throw new Error("We couldn't change the form.");
      rsvpOpen = Boolean(await response.json());
      renderRsvpSwitch();
    } catch (error) {
      saySwitch(error.message || "We couldn't change the form.", "error");
    } finally {
      rsvpSwitchButton.disabled = false;
    }
  }

  async function checkAdmin(token) {
    const response = await fetch(base + "/rest/v1/rpc/wedding_is_admin", {
      method: "POST",
      headers: authHeaders(token),
      body: "{}",
    });
    if (!response.ok) return false;
    return Boolean(await response.json());
  }

  async function showList() {
    const token = await ensureToken();
    if (!token) {
      showLogin();
      return;
    }

    const allowed = await checkAdmin(token);
    if (!allowed) {
      clearSession();
      showLogin();
      say("You're signed in, but this email isn't on the admin list.", "error");
      return;
    }

    const session = loadSession();
    signedInAs.textContent = session && session.email ? session.email : "Signed in";
    loginPanel.hidden = true;
    listPanel.hidden = false;
    setTab(currentTab);

    const rows = await loadRows(token);
    render(rows);
    parties = await loadParties(token);
    renderParties();
    await loadRsvpOpen(token);
  }

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    say("");

    if (!ready) {
      say("Sign-in isn't available yet.", "error");
      return;
    }

    const data = new FormData(loginForm);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const submit = loginForm.querySelector("button[type=submit]");
    submit.disabled = true;

    try {
      const response = await fetch(base + "/auth/v1/token?grant_type=password", {
        method: "POST",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email, password: password }),
      });
      const body = await response.json().catch(function () { return {}; });

      if (!response.ok) {
        const detail = String(body.error_description || body.msg || body.error || "");
        if (/confirm/i.test(detail)) {
          say("Confirm that email in Supabase, then try again.", "error");
        } else {
          say("That email and password didn't match.", "error");
        }
        return;
      }

      saveSession(body);
      await showList();
    } catch (error) {
      say(error.message || "We couldn't sign you in.", "error");
    } finally {
      submit.disabled = false;
    }
  });

  document.querySelector("#sign-out").addEventListener("click", async function () {
    const session = loadSession();
    clearSession();
    if (session && session.access_token) {
      await fetch(base + "/auth/v1/logout", {
        method: "POST",
        headers: authHeaders(session.access_token),
      }).catch(function () {});
    }
    loginForm.reset();
    say("");
    currentTab = "responses";
    parties = [];
    partySearch.value = "";
    showLogin();
  });

  rsvpSwitchButton.addEventListener("click", function () {
    setRsvpOpen(!rsvpOpen);
  });

  document.querySelector("#refresh").addEventListener("click", function () {
    showList().catch(function (error) {
      showLogin();
      say(error.message || "We couldn't load the admin page.", "error");
    });
  });

  tabResponses.addEventListener("click", function () {
    setTab("responses");
  });

  tabParties.addEventListener("click", function () {
    setTab("parties");
  });

  partySearch.addEventListener("input", function () {
    renderParties();
  });

  if (ready && loadSession()) {
    showList().catch(function (error) {
      showLogin();
      say(error.message || "We couldn't load the admin page.", "error");
    });
  }
})();
