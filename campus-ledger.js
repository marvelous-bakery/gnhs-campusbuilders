(() => {
  "use strict";

  const AUTH_URL = "/api/admin-session";
  const DATA_URL = "/api/admin/submissions";
  const $ = (selector) => document.querySelector(selector);

  const loginView = $("#loginView");
  const dashboardView = $("#dashboardView");
  const loginForm = $("#loginForm");
  const loginButton = $("#loginButton");
  const loginFeedback = $("#loginFeedback");
  const listFeedback = $("#listFeedback");
  const submissionList = $("#submissionList");
  const searchInput = $("#searchInput");
  const stateFilter = $("#stateFilter");
  const detailDialog = $("#detailDialog");

  let currentPage = 1;
  let hasMore = false;
  let submissions = [];
  let visibleSubmissions = [];
  let formCount = 0;
  let loading = false;

  async function request(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });
    let result = {};
    try { result = await response.json(); } catch { /* The status is enough for an empty response. */ }
    if (!response.ok) {
      const error = new Error(result.error || `Request failed (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function setLoginMessage(message, isError = true) {
    loginFeedback.textContent = message;
    loginFeedback.style.color = isError ? "#b42318" : "#47773a";
  }

  function setListMessage(message, isError = false) {
    listFeedback.textContent = message;
    listFeedback.style.color = isError ? "#b42318" : "";
  }

  function showLogin(message = "") {
    dashboardView.hidden = true;
    loginView.hidden = false;
    loginForm.reset();
    loginButton.disabled = false;
    if (message) setLoginMessage(message);
    window.setTimeout(() => $("#adminPassword").focus(), 30);
  }

  async function checkSession() {
    try {
      const status = await request(AUTH_URL);
      if (!status.configured) {
        showLogin("The private workspace has not been configured in Cloudflare yet.");
        return;
      }
      if (status.authenticated) await enterDashboard();
      else showLogin();
    } catch (error) {
      showLogin(error.message || "Unable to check the sign-in session.");
    }
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginButton.disabled = true;
    loginButton.textContent = "Checking…";
    setLoginMessage("");
    try {
      await request(AUTH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", password: $("#adminPassword").value }),
      });
      await enterDashboard();
    } catch (error) {
      setLoginMessage(error.message || "Sign-in failed.");
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "Sign in";
    }
  });

  async function enterDashboard() {
    loginView.hidden = true;
    dashboardView.hidden = false;
    currentPage = 1;
    await loadSubmissions();
  }

  async function signOut() {
    const button = $("#logoutButton");
    button.disabled = true;
    try {
      await request(AUTH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      submissions = [];
      showLogin("You have signed out.", false);
    } catch (error) {
      button.disabled = false;
      setListMessage(error.message || "Unable to sign out. Please try again.", true);
    }
  }

  $("#logoutButton").addEventListener("click", signOut);

  async function loadSubmissions() {
    if (loading) return;
    loading = true;
    setListMessage("Loading registrations…");
    submissionList.replaceChildren();
    $("#refreshButton").disabled = true;
    try {
      const state = stateFilter.value;
      const params = new URLSearchParams({ page: String(currentPage), state });
      const result = await request(`${DATA_URL}?${params}`);
      submissions = Array.isArray(result.submissions) ? result.submissions : [];
      formCount = Number(result.form?.submissionCount || 0);
      hasMore = Boolean(result.hasMore);
      renderSubmissions();
      $("#totalCount").textContent = String(formCount);
      $("#pageLabel").textContent = `Page ${currentPage}`;
      $("#previousPage").disabled = currentPage <= 1;
      $("#nextPage").disabled = !hasMore;
    } catch (error) {
      if (error.status === 401) {
        showLogin("Your session expired. Please sign in again.");
      } else {
        setListMessage(error.message || "Unable to load registrations.", true);
      }
    } finally {
      loading = false;
      $("#refreshButton").disabled = false;
    }
  }

  function formatDate(value) {
    if (!value) return "Date unavailable";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";
    return new Intl.DateTimeFormat("en-PH", {
      month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
    }).format(date);
  }

  function safeText(value) {
    const cleaned = String(value ?? "").trim();
    return cleaned || "—";
  }

  function makeText(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = value;
    return element;
  }

  function renderSubmissions() {
    const term = searchInput.value.trim().toLocaleLowerCase();
    visibleSubmissions = submissions.filter((entry) => {
      const haystack = [entry.fullName, entry.gradeLevel, entry.section, entry.contact, entry.facebookUser]
        .join(" ").toLocaleLowerCase();
      return !term || haystack.includes(term);
    });

    const verified = submissions.filter((entry) => entry.state !== "spam").length;
    const spam = submissions.filter((entry) => entry.state === "spam").length;
    $("#loadedCount").textContent = String(submissions.length);
    $("#verifiedCount").textContent = String(verified);
    $("#spamCount").textContent = String(spam);

    submissionList.replaceChildren();
    if (!visibleSubmissions.length) {
      const emptyText = term ? "No registrations on this page match your search." : "There are no registrations in this view yet.";
      submissionList.appendChild(makeText("div", "empty-state", emptyText));
      setListMessage(term ? `No matches on page ${currentPage}.` : "Showing 0 registrations.");
      return;
    }

    visibleSubmissions.forEach((entry) => submissionList.appendChild(createSubmissionRow(entry)));
    const first = (currentPage - 1) * 100 + 1;
    setListMessage(`Showing ${visibleSubmissions.length} matching ${visibleSubmissions.length === 1 ? "registration" : "registrations"} from page ${currentPage}.`);
  }

  function createSubmissionRow(entry) {
    const row = document.createElement("article");
    row.className = "submission-row";

    const student = document.createElement("div");
    student.className = "student-cell";
    student.append(
      makeText("strong", "", safeText(entry.fullName)),
      makeText("small", "", `Grade ${safeText(entry.gradeLevel)} · ${safeText(entry.section)}`),
    );

    const date = makeText("div", "row-meta", formatDate(entry.createdAt));
    const contact = makeText("div", "row-meta", safeText(entry.contact));
    const state = makeText("span", `state-pill ${entry.state === "spam" ? "state-spam" : "state-verified"}`, entry.state === "spam" ? "Spam" : "Verified");

    const actions = document.createElement("div");
    actions.className = "row-actions";
    const view = makeText("button", "text-action", "View details");
    view.type = "button";
    view.addEventListener("click", () => showDetails(entry));

    const toggle = makeText("button", "text-action", entry.state === "spam" ? "Restore" : "Mark spam");
    toggle.type = "button";
    toggle.addEventListener("click", () => mutateSubmission(entry, entry.state === "spam" ? "verified" : "spam"));

    const remove = makeText("button", "text-action danger", "Delete");
    remove.type = "button";
    remove.addEventListener("click", () => deleteSubmission(entry));
    actions.append(view, toggle, remove);
    row.append(student, date, contact, state, actions);
    return row;
  }

  function showDetails(entry) {
    $("#detailTitle").textContent = safeText(entry.fullName);
    const fields = [
      ["Full name", entry.fullName],
      ["Grade level", entry.gradeLevel ? `Grade ${entry.gradeLevel}` : ""],
      ["Section", entry.section],
      ["Contact number / email", entry.contact],
      ["Facebook profile", entry.facebookUser],
      ["Submission status", entry.state === "spam" ? "Spam" : "Verified"],
    ];
    const grid = $("#detailGrid");
    grid.replaceChildren();
    fields.forEach(([label, value]) => {
      const wrapper = document.createElement("div");
      wrapper.append(makeText("dt", "", label), makeText("dd", "", safeText(value)));
      grid.appendChild(wrapper);
    });
    $("#detailMeta").textContent = `Received ${formatDate(entry.createdAt)}${entry.number ? ` · Submission #${entry.number}` : ""}`;
    if (typeof detailDialog.showModal === "function") detailDialog.showModal();
    else detailDialog.setAttribute("open", "");
  }

  function closeDetails() {
    if (typeof detailDialog.close === "function") detailDialog.close();
    else detailDialog.removeAttribute("open");
  }
  $("#closeDetails").addEventListener("click", closeDetails);
  $("#closeDetailsBottom").addEventListener("click", closeDetails);
  detailDialog.addEventListener("click", (event) => {
    if (event.target === detailDialog) closeDetails();
  });

  async function mutateSubmission(entry, action) {
    const label = action === "spam" ? "mark this registration as spam" : "restore this registration as verified";
    if (!window.confirm(`Are you sure you want to ${label}?`)) return;
    await runMutation({ action, id: entry.id }, "Updating registration…");
  }

  async function deleteSubmission(entry) {
    if (!window.confirm(`Permanently delete the registration from ${safeText(entry.fullName)}? This cannot be undone.`)) return;
    await runMutation({ action: "delete", id: entry.id }, "Deleting registration…");
  }

  async function runMutation(payload, message) {
    setListMessage(message);
    try {
      await request(DATA_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await loadSubmissions();
    } catch (error) {
      if (error.status === 401) showLogin("Your session expired. Please sign in again.");
      else setListMessage(error.message || "The update could not be completed.", true);
    }
  }

  function exportCsv() {
    if (!visibleSubmissions.length) {
      setListMessage("There are no visible registrations to export.", true);
      return;
    }
    const columns = ["Full name", "Grade level", "Section", "Contact number / email", "Facebook profile", "Status", "Submitted at"];
    const rows = visibleSubmissions.map((entry) => [
      entry.fullName, entry.gradeLevel, entry.section, entry.contact, entry.facebookUser,
      entry.state === "spam" ? "Spam" : "Verified", formatDate(entry.createdAt),
    ]);
    const escapeCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = [columns, ...rows].map((row) => row.map(escapeCell).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `campus-builders-registrations-page-${currentPage}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  $("#refreshButton").addEventListener("click", loadSubmissions);
  $("#exportButton").addEventListener("click", exportCsv);
  searchInput.addEventListener("input", renderSubmissions);
  stateFilter.addEventListener("change", () => { currentPage = 1; loadSubmissions(); });
  $("#previousPage").addEventListener("click", () => {
    if (currentPage > 1) { currentPage -= 1; loadSubmissions(); }
  });
  $("#nextPage").addEventListener("click", () => {
    if (hasMore) { currentPage += 1; loadSubmissions(); }
  });

  checkSession();
})();
