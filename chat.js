/* EverSafe FAQ assistant. Automated answers from the FAQ page.
   It runs in the browser only. It sends nothing, stores nothing and uses no outside service.
   When a FAQ answer changes, change it here too. Do not put prices here.
   Tests: node tools/check-chat.js */
(function () {
  "use strict";
  var QUOTE = ["Get an instant quote", "/pe-stamping-plan-review.html#quote"], FORM = ["Request a Proposal", "#contact"];
  // [words that point to the topic (regular expression, weight)], answer, link
  var TOPICS = [
    { id: "price", on: [[/\b(cost|costs|price|prices|pricing|priced|fee|fees|rate|rates|charge|charges|how much|expensive|cheap|budget|estimate)\b/, 3], [/\bquote\b/, 2]],
      a: "We work on a fixed fee. For PE review and seal, the price depends on the system, the number of devices or sprinkler heads, the building type, the add-on systems, and the turnaround. The instant quote shows your price in under a minute. For design, code consulting, and other services, send your project details and we usually reply with a fixed-fee proposal within one business day.", l: QUOTE },
    { id: "speed", on: [[/\b(fast|quick|quickly|soon|turnaround|rush|urgent|asap|how long|24|48|deadline|same day|days|hours)\b/, 3]],
      a: "PE review and seal takes 5 business days. 48 hour and 24 hour rush are available. The time starts when we receive a complete package. Proposals usually take one business day.", l: ["See what to send", "/how-fast-fire-alarm-plans-stamped-florida.html"] },
    { id: "files", on: [[/\b(file|files|format|formats|pdf|dwg|dxf|rvt|revit|autocad|cad|zip|bim)\b/, 4], [/\b(upload|send|submit|attach)\b/, 2], [/\b(drawings?|calcs?)\b/, 1]],
      a: "For PE review we accept PDF, DWG, DXF, RVT, ZIP, JPG, and PNG files. Each file can be up to 100 MB, with up to 20 files and 500 MB per quote. Get your instant quote first. You can also email info@eversafe-fire.com.", l: QUOTE },
    { id: "area", on: [[/\b(where|located|location|area|areas|state|states|statewide|outside|orlando|tampa|miami|jacksonville|county|counties|remote|remotely|florida|near me)\b/, 2], [/\b(work|works|serve|cover|licensed|projects?) (in|outside|near|throughout)\b/, 3]],
      a: "We work on Florida projects only. We are based in Central Florida and serve all of Florida, including the Orlando, Tampa, Miami, and Jacksonville markets. We can coordinate remotely.", l: ["About EverSafe", "/about.html"] },
    { id: "included", on: [[/\b(include|includes|included|what do i get|scope|site visits?|inspections?)\b/, 4]],
      a: "PE review and seal includes a review of your drawings and calcs against NFPA 13 or NFPA 72, the Florida Building Code, and the Florida Fire Prevention Code, one round of review comments, a digital Florida PE seal, and one round of AHJ comment responses. It does not include design or drafting, site visits, field inspections, or AHJ fees.", l: ["What the fee includes", "/pe-review-and-seal-cost-florida.html"] },
    { id: "ahj", on: [[/\b(ahj|reject|rejects|rejected|rejection|comments?|permit|permits|fire marshal|revise|revisions?)\b/, 3]],
      a: "If the AHJ sends comments, we answer them and revise the drawings. The AHJ sets its own time for plan review and permits.", l: ["Read the FAQ", "/faq.html"] },
    { id: "who", on: [[/\b(who do you (serve|work)|clients?|customers?|contractors?|mep|architects?|owners?|small firm)\b/, 3]],
      a: "We work with MEP firms, general contractors, sprinkler and fire alarm contractors, architects, and building owners in Florida.", l: ["How we work with general contractors", "/for-general-contractors.html"] },
    { id: "license", on: [[/\b(registry|registered|registration|license|licensed|licence|fbpe|insured|legit|credentials?)\b/, 4]],
      a: "EverSafe Fire Protection is a registered Florida engineering firm, FBPE Registry No. 40449. Every deliverable is prepared or reviewed by a Florida-licensed Professional Engineer.", l: ["About EverSafe", "/about.html"] },
    { id: "stamp", on: [[/\bwho can (stamp|seal|sign)\b/, 9]],
      a: "Only a professional engineer licensed in the State of Florida can sign and seal fire sprinkler drawings submitted for permit.", l: ["Read the guide", "/who-can-stamp-fire-sprinkler-drawings-florida.html"] },
    { id: "services", on: [[/\b(services?|offer|do you (do|design|provide|make)|what do you do|design|modeling|hmis|maq|life safety|clean agent|data center|battery|energy storage|high.?piled)\b/, 2]],
      a: "We do three kinds of work. Review and seal: you have drawings and need a Florida PE seal. Design: you need sprinkler, fire alarm, life safety, or special hazards drawings and calculations. Code and analysis: you need a code answer or a report, such as HMIS, MAQ, or smoke modeling.", l: ["All services", "/services.html"] },
    { id: "private", on: [[/\b(private|privacy|confidential|secure|security|safe|store|stored|delete|deleted)\b/, 4]],
      a: "Drawings you send are not public. This chat runs in your browser. What you type here is not sent to us and is not stored.", l: ["Privacy", "/privacy.html"] },
    { id: "need", on: [[/\b(what do you need|need from me|to start|get started|how do i start|proposal|start)\b/, 3]],
      a: "A short description is enough to start: building type and size, location in Florida, the services you need, and your permit timeline. If you have plans, tell us. We usually reply with a fixed-fee proposal within one business day.", l: FORM },
    { id: "contact", on: [[/\b(contact|call|phone|email|talk|speak|human|person|someone|meeting|appointment|book)\b/, 3]],
      a: "Call 386-837-4057, email info@eversafe-fire.com, or send the Request a Proposal form. You can also book a free 30-minute call online.", l: ["Book a free call", "/book-a-call.html"] },
    { id: "codes", on: [[/\b(what|which) codes?\b/, 9]],
      a: "We design to the Florida Building Code and the NFPA standards it references, including NFPA 13, NFPA 72, NFPA 101, NFPA 80, NFPA 92, and NFPA 855, as they apply to each project.", l: ["Read the FAQ", "/faq.html"] }
  ];
  // Project and code questions need an engineer. The assistant does not answer them.
  var CODE = /\b(do i need|does (my|the|this|a)\b.*\b(need|require)|is (it|a|an|the|my)\b.*\b(required|allowed|needed)|am i required|can i (use|install|omit|remove|skip)|spacing|how many (sprinklers?|heads|detectors?|devices|smoke|strobes?|horns?)|occupant load|hazard class\w*|density|hydraulic|code (say|says|require|requires)|nfpa \d+.*\b(say|says|require|requires|section)|exempt|exemption|violation)\b/;
  var CODE_A = "That needs an engineer to look at your project. This assistant does not answer code or design questions. Send a short summary and we will reply, usually within one business day.";
  var NONE_A = "I do not have an answer for that. Please send the Request a Proposal form, call 386-837-4057, or email info@eversafe-fire.com.";

  function answer(q) {
    var t = " " + String(q).toLowerCase().replace(/[^a-z0-9.\s-]/g, " ").replace(/\s+/g, " ") + " ";
    var best = null, top = 0;
    TOPICS.forEach(function (x) {
      var s = x.on.reduce(function (n, r) { return n + (r[0].test(t) ? r[1] : 0); }, 0);
      if (s > top) { top = s; best = x; }
    });
    if (CODE.test(t) && top < 9) return { id: "code", a: CODE_A, l: FORM };
    return top >= 2 ? { id: best.id, a: best.a, l: best.l } : { id: "none", a: NONE_A, l: FORM };
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = answer; return; }

  var $ = function (id) { return document.getElementById(id); };
  var open = $("chatOpen"), panel = $("chatPanel"), log = $("chatLog"), input = $("chatInput");
  if (!open || !panel) return;
  function show(on) {
    panel.hidden = !on; open.hidden = on; open.setAttribute("aria-expanded", on ? "true" : "false");
    (on ? input : open).focus();
  }
  function say(text, cls, link) {
    var p = document.createElement("p"); p.className = "chat-msg" + (cls ? " " + cls : ""); p.textContent = text;
    if (link) {
      var a = document.createElement("a"); a.textContent = link[0];
      a.href = link[1] === "#contact" && !$("contact") ? "/#contact" : link[1];
      a.addEventListener("click", function () { show(false); });
      p.appendChild(document.createElement("br")); p.appendChild(a);
    }
    log.appendChild(p); log.scrollTop = p.offsetTop - log.offsetTop - 8;
  }
  function ask(q) { q = q.trim(); if (!q) return; say(q, "chat-me"); var r = answer(q); say(r.a, "", r.l); }
  open.addEventListener("click", function () { show(true); });
  $("chatClose").addEventListener("click", function () { show(false); });
  panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); show(false); } });
  $("chatForm").addEventListener("submit", function (e) { e.preventDefault(); ask(input.value); input.value = ""; input.focus(); });
  $("chatPicks").addEventListener("click", function (e) { if (e.target.tagName === "BUTTON") ask(e.target.textContent); });
  // On small screens the button steps aside while a form is on screen, so it never covers a field.
  if ("IntersectionObserver" in window) {
    var seen = new Set(), io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      open.classList.toggle("chat-aside", seen.size > 0);
    });
    ["contactForm", "evs-quote"].forEach(function (id) { if ($(id)) io.observe($(id)); });
  }
})();
