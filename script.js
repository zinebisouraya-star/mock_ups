// ============================================================
// Supplier Mock-up — Frontend Logic (Dual-Mode)
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  // --- View Toggle ---
  document.getElementById("btnSupplier").addEventListener("click", () => switchView("supplier"));
  document.getElementById("btnEngie").addEventListener("click", () => switchView("engie"));

  // --- Chat Input ---
  const input = document.getElementById("chatInput");
  const sendBtn = document.getElementById("sendBtn");
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  });
  sendBtn.addEventListener("click", handleSend);

  // --- File Upload (chat) ---
  document.getElementById("fileInput").addEventListener("change", handleFileSelect);

  // --- Inquiry Form (supplier view) ---
  document.getElementById("inquiryForm").addEventListener("submit", handleFormSubmit);

  // --- Supplier Login ---
  document.getElementById("loginForm").addEventListener("submit", handleLogin);
  document.getElementById("logoutBtn").addEventListener("click", handleLogout);
  renderDemoAccounts();

  // --- Initialize ---
  renderSidebars();
  showSupplierLoginState();
  renderSuggestedPrompts();
  addWelcomeMessage();
});

// ============================================================
// SUPPLIER AUTHENTICATION
// ============================================================

function handleLogin(e) {
  e.preventDefault();
  const company = document.getElementById("loginCompany").value;
  const siren = document.getElementById("loginSiren").value;
  const result = authenticateSupplier(company, siren);

  if (!result) {
    document.getElementById("loginError").style.display = "block";
    return;
  }

  document.getElementById("loginError").style.display = "none";
  showSupplierLoginState();
  renderSupplierInquiryList();
  clearChat();
  renderSuggestedPrompts();
  addWelcomeMessage();
}

function handleLogout() {
  logoutSupplier();
  showSupplierLoginState();
  document.getElementById("loginCompany").value = "";
  document.getElementById("loginSiren").value = "";
  clearChat();
  addWelcomeMessage();
}

function showSupplierLoginState() {
  const isLoggedIn = authenticatedSupplier !== null;
  document.getElementById("supplierLogin").style.display = isLoggedIn ? "none" : "";
  document.getElementById("supplierAuth").style.display = isLoggedIn ? "" : "none";

  if (isLoggedIn) {
    document.getElementById("authSupplierName").textContent = authenticatedSupplier.name;
    document.getElementById("authSupplierSiren").textContent = "SIREN: " + authenticatedSupplier.siren;
    // Pre-fill SIREN in the inquiry form
    document.getElementById("formSiren").value = authenticatedSupplier.siren;
    document.getElementById("formSiren").readOnly = true;
  }
}

function renderDemoAccounts() {
  const container = document.getElementById("demoAccounts");
  container.innerHTML = "";
  // Show unique suppliers as demo buttons
  const seen = new Set();
  INQUIRIES.forEach(inq => {
    if (seen.has(inq.siren)) return;
    seen.add(inq.siren);
    const btn = document.createElement("button");
    btn.className = "demo-account-btn";
    btn.innerHTML = `<strong>${inq.supplierName}</strong><span>${inq.siren}</span>`;
    btn.addEventListener("click", () => {
      document.getElementById("loginCompany").value = inq.supplierName;
      document.getElementById("loginSiren").value = inq.siren;
      document.getElementById("loginForm").dispatchEvent(new Event("submit"));
    });
    container.appendChild(btn);
  });
}

// ============================================================
// VIEW SWITCHING
// ============================================================

function switchView(view) {
  currentView = view;
  document.body.dataset.view = view;

  // Toggle buttons
  document.getElementById("btnSupplier").classList.toggle("active", view === "supplier");
  document.getElementById("btnEngie").classList.toggle("active", view === "engie");

  // Toggle sidebars
  document.getElementById("sidebarSupplier").style.display = view === "supplier" ? "" : "none";
  document.getElementById("sidebarEngie").style.display = view === "engie" ? "" : "none";

  // Update topbar label
  document.getElementById("topbarLabel").textContent =
    view === "supplier" ? "Supplier Invoice Inquiry" : "ENGIE Internal \u2014 Invoice Status";

  // Update chat header
  document.getElementById("chatTitle").textContent =
    view === "supplier" ? "Invoice Inquiry Status" : "Supplier Query Assistant";
  document.getElementById("chatSubtitle").textContent =
    view === "supplier" ? "Online \u2014 Supplier Portal" : "Online \u2014 Process FI02.02.03.02";

  // Update placeholder
  document.getElementById("chatInput").placeholder =
    view === "supplier"
      ? "Type your invoice number or question..."
      : "Search by supplier, invoice, inquiry ID, or ask a question...";

  // Refresh chat
  clearChat();
  renderSuggestedPrompts();
  addWelcomeMessage();
}

// ============================================================
// SIDEBAR RENDERING
// ============================================================

function renderSidebars() {
  renderSupplierInquiryList();
  renderEngieQuickActions();
  renderEngieInquiryList();
}

function renderSupplierInquiryList() {
  const container = document.getElementById("supplierInquiryList");
  container.innerHTML = "";

  const inquiries = getSupplierInquiries();
  if (inquiries.length === 0) {
    container.innerHTML = '<div class="no-inquiries">No inquiries found for your account.</div>';
    return;
  }

  inquiries.forEach(inq => {
    const sc = SCENARIO_STATUS[inq.scenario] || SCENARIO_STATUS.unclassified;
    const inv = inq.invoices[0];
    const item = document.createElement("div");
    item.className = "inquiry-item";
    item.innerHTML = `
      <span class="status-dot" style="background:${sc.color}"></span>
      <div class="inquiry-item-info">
        <div class="inquiry-item-id">#${inv.invoiceNumber}</div>
        <div class="inquiry-item-supplier">${sc.icon} ${sc.label}</div>
      </div>
      <div class="inquiry-item-right">
        <div class="inquiry-item-count">${inq.receivedDate}</div>
      </div>
    `;
    item.addEventListener("click", () => {
      document.getElementById("chatInput").value = `Show inquiry ${inq.id}`;
      handleSend();
    });
    container.appendChild(item);
  });
}

function renderEngieQuickActions() {
  const container = document.getElementById("quickActions");
  container.innerHTML = "";

  const actions = [
    { icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 13h6M9 17h4"/></svg>', label: "All Inquiries", query: "Show all inquiries" },
    { icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>', label: "SLA Overview", query: "Which invoices are overdue on SLA?" },
    { icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>', label: "Analyst Assignments", query: "Who is handling the inquiries?" },
  ];

  actions.forEach(a => {
    const btn = document.createElement("button");
    btn.className = "quick-action-btn";
    btn.innerHTML = `${a.icon} ${a.label}`;
    btn.addEventListener("click", () => {
      document.getElementById("chatInput").value = a.query;
      handleSend();
    });
    container.appendChild(btn);
  });
}

function renderEngieInquiryList() {
  const container = document.getElementById("engieInquiryList");
  container.innerHTML = "";

  INQUIRIES.forEach(inq => {
    const sc = SCENARIO_STATUS[inq.scenario] || SCENARIO_STATUS.unclassified;
    const sla = SLA_CONFIG[inq.slaStatus] || SLA_CONFIG.on_time;
    const route = determineRouting(inq.invoiceCount);
    const item = document.createElement("div");
    item.className = "inquiry-item";
    item.innerHTML = `
      <span class="status-dot" style="background:${sc.color}"></span>
      <div class="inquiry-item-info">
        <div class="inquiry-item-id">${inq.id} ${sla.icon}</div>
        <div class="inquiry-item-supplier">${inq.supplierName}</div>
      </div>
      <div class="inquiry-item-right">
        <div class="inquiry-item-count">${inq.invoiceCount} inv.</div>
        <div class="inquiry-item-routing ${route.routing}">${route.routing === "rpa" ? "RPA" : "Manual"}</div>
      </div>
    `;
    item.addEventListener("click", () => {
      document.getElementById("chatInput").value = `Show inquiry ${inq.id}`;
      handleSend();
    });
    container.appendChild(item);
  });
}

// ============================================================
// SUGGESTED PROMPTS
// ============================================================

function renderSuggestedPrompts() {
  const container = document.getElementById("suggestedPrompts");
  container.innerHTML = "";
  container.style.display = "flex";

  const prompts = currentView === "supplier"
    ? [
        "Show all my inquiries",
        "What is the status of FA-2026-1001?",
        "Check invoice GL-8801",
        "Invoice EP-7701 status",
      ]
    : [
        "Show all inquiries",
        "Which invoices are overdue on SLA?",
        "Who is handling TechComponents?",
        "Show inquiry INQ-002",
        "Analyst assignments",
      ];

  prompts.forEach(p => {
    const btn = document.createElement("button");
    btn.className = "suggested-prompt";
    btn.textContent = p;
    btn.addEventListener("click", () => {
      document.getElementById("chatInput").value = p;
      handleSend();
    });
    container.appendChild(btn);
  });
}

// ============================================================
// CHAT HANDLING
// ============================================================

function handleSend() {
  const input = document.getElementById("chatInput");
  const text = input.value.trim();
  if (!text) return;

  appendMessage("user", text);
  input.value = "";
  input.style.height = "auto";

  // Hide prompts after first message
  const sp = document.querySelector(".suggested-prompts");
  if (sp) sp.style.display = "none";

  showTyping();
  const delay = 400 + Math.random() * 800;
  setTimeout(() => {
    hideTyping();
    const response = generateAIResponse(text);
    appendMessage("ai", response.text, response.actions || []);
    scrollToBottom();
  }, delay);
}

function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  appendMessage("user", `\ud83d\udcc1 Uploaded file: ${file.name}`);
  showTyping();
  setTimeout(() => {
    hideTyping();
    appendMessage("ai", `\ud83d\udcc1 **File received:** ${file.name}\n\nYour file has been received and is being analyzed. We will update the status of your inquiry once processing is complete.`);
    scrollToBottom();
  }, 800);
  e.target.value = "";
}

function handleFormSubmit(e) {
  e.preventDefault();
  const siren = document.getElementById("formSiren").value.trim();
  const invoice = document.getElementById("formInvoice").value.trim();
  const date = document.getElementById("formDate").value;
  const amount = document.getElementById("formAmount").value.trim();
  const po = document.getElementById("formPO").value.trim();

  // Validate required fields
  if (!siren || !invoice || !date || !amount || !po) {
    appendMessage("ai", "**Please fill in all required fields** (marked with *) before submitting your inquiry.");
    scrollToBottom();
    return;
  }

  const data = JSON.stringify({ siren, invoice, date, amount, po });
  appendMessage("user", `Submitted inquiry for invoice #${invoice} (\u20ac${amount})`);

  showTyping();
  setTimeout(() => {
    hideTyping();
    const response = generateAIResponse(`form_submit:${data}`);
    appendMessage("ai", response.text, response.actions || []);
    scrollToBottom();
    // Reset form
    document.getElementById("inquiryForm").reset();
  }, 600);
}

function appendMessage(sender, text, actions) {
  const container = document.getElementById("chatMessages");
  const msgDiv = document.createElement("div");
  msgDiv.className = `message ${sender}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.innerHTML = sender === "ai"
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a4 4 0 014 4v1a1 1 0 01-1 1H9a1 1 0 01-1-1V6a4 4 0 014-4z"/><path d="M5 12h14M8 16l-3 4M16 16l3 4M12 12v4"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';

  const contentWrapper = document.createElement("div");
  contentWrapper.className = "message-content-wrapper";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.innerHTML = renderMarkdown(text);
  contentWrapper.appendChild(bubble);

  const ts = document.createElement("div");
  ts.className = "message-timestamp";
  ts.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  contentWrapper.appendChild(ts);

  if (sender === "ai" && actions && actions.length > 0) {
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "message-actions";
    actions.forEach(action => {
      const btn = document.createElement("button");
      btn.className = "action-btn";
      btn.textContent = action.label;
      btn.addEventListener("click", () => {
        document.getElementById("chatInput").value = action.query;
        handleSend();
        actionsDiv.querySelectorAll(".action-btn").forEach(b => {
          b.disabled = true;
          b.style.opacity = "0.5";
          b.style.pointerEvents = "none";
        });
      });
      actionsDiv.appendChild(btn);
    });
    contentWrapper.appendChild(actionsDiv);
  }

  msgDiv.appendChild(avatar);
  msgDiv.appendChild(contentWrapper);
  container.appendChild(msgDiv);
  scrollToBottom();
}

function showTyping() {
  const container = document.getElementById("chatMessages");
  const typing = document.createElement("div");
  typing.className = "message ai";
  typing.id = "typingIndicator";

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a4 4 0 014 4v1a1 1 0 01-1 1H9a1 1 0 01-1-1V6a4 4 0 014-4z"/><path d="M5 12h14M8 16l-3 4M16 16l3 4M12 12v4"/></svg>';

  const bubble = document.createElement("div");
  bubble.className = "message-bubble typing-indicator";
  bubble.innerHTML = "<span></span><span></span><span></span>";

  typing.appendChild(avatar);
  typing.appendChild(bubble);
  container.appendChild(typing);
  scrollToBottom();
}

function hideTyping() {
  const el = document.getElementById("typingIndicator");
  if (el) el.remove();
}

function clearChat() {
  document.getElementById("chatMessages").innerHTML = "";
}

function scrollToBottom() {
  const el = document.getElementById("chatMessages");
  el.scrollTop = el.scrollHeight;
}

function addWelcomeMessage() {
  const greeting = generateAIResponse("hello");
  appendMessage("ai", greeting.text, greeting.actions);
}

// ============================================================
// MARKDOWN RENDERER
// ============================================================

function renderMarkdown(text) {
  let html = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Tables
  html = html.replace(/^\|(.+)\|\s*\n\|[-| ]+\|\s*\n((?:\|.+\|\s*\n?)*)/gm, (match, headerRow, bodyRows) => {
    const headers = headerRow.split("|").map(h => h.trim()).filter(Boolean);
    const rows = bodyRows.trim().split("\n").map(row =>
      row.split("|").map(c => c.trim()).filter(Boolean)
    );
    let table = "<table><thead><tr>" + headers.map(h => `<th>${h}</th>`).join("") + "</tr></thead><tbody>";
    rows.forEach(r => {
      table += "<tr>" + r.map(c => `<td>${c}</td>`).join("") + "</tr>";
    });
    table += "</tbody></table>";
    return table;
  });

  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/_(.+?)_/g, "<em>$1</em>");
  html = html.replace(/^---$/gm, "<hr>");
  html = html.replace(/^- (.+)$/gm, "<li>$1</li>");
  html = html.replace(/(<li>.*<\/li>)/s, "<ul>$1</ul>");
  html = html.replace(/<\/ul>\s*<ul>/g, "");
  html = html.replace(/\n\n/g, "</p><p>");
  html = html.replace(/\n/g, "<br>");
  html = "<p>" + html + "</p>";
  html = html.replace(/<p>\s*<\/p>/g, "");

  return html;
}
