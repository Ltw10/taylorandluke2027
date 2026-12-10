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

  async function loadRows(token) {
    const response = await fetch(
      base + "/rest/v1/rsvps?select=id,created_at,full_name,email,attending,party_names,notes&order=created_at.desc",
      { headers: authHeaders(token) }
    );
    if (response.status === 401) {
      clearSession();
      throw new Error("Session expired. Sign in again.");
    }
    if (!response.ok) throw new Error("We couldn't load the replies.");
    return response.json();
  }

  async function checkAdmin(token) {
    const response = await fetch(base + "/rest/v1/rpc/is_admin", {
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
    const rows = await loadRows(token);
    render(rows);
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
    showLogin();
  });

  document.querySelector("#refresh").addEventListener("click", function () {
    showList().catch(function (error) {
      showLogin();
      say(error.message || "We couldn't load the replies.", "error");
    });
  });

  if (ready && loadSession()) {
    showList().catch(function (error) {
      showLogin();
      say(error.message || "We couldn't load the replies.", "error");
    });
  }
})();
