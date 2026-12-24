window.Format = (function () {
  const ALLOWED = new Set(["P", "BR", "STRONG", "B", "EM", "I", "U", "H2", "H3", "UL", "OL", "LI"]);

  function looksLikeHtml(value) {
    return /<\/?[a-z][\s\S]*>/i.test(String(value || ""));
  }

  function escapeText(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function plainToHtml(value) {
    const text = String(value || "").trim();
    if (!text) return "";
    return text
      .split(/\n{2,}/)
      .map((block) => "<p>" + escapeText(block).replace(/\n/g, "<br>") + "</p>")
      .join("");
  }

  function toEditorHtml(value) {
    if (Array.isArray(value)) {
      return value.map((item) => toEditorHtml(item)).join("");
    }
    const text = String(value || "").trim();
    if (!text) return "";
    return sanitize(looksLikeHtml(text) ? text : plainToHtml(text));
  }

  function sanitize(html) {
    const source = document.createElement("div");
    source.innerHTML = String(html || "");
    const clean = document.createElement("div");
    copyClean(source, clean);
    if (!clean.innerHTML.trim()) return "";
    if (![...clean.childNodes].some((node) => node.nodeType === 1)) {
      return plainToHtml(clean.textContent);
    }
    unwrapBlocks(clean);
    clean.querySelectorAll("p, h2, h3").forEach((node) => {
      if (!node.textContent.trim() && !node.querySelector("br")) node.remove();
    });
    return clean.innerHTML;
  }

  function unwrapBlocks(root) {
    [...root.querySelectorAll("p")].forEach((paragraph) => {
      if (paragraph.querySelector("ul, ol, h2, h3, p")) {
        paragraph.replaceWith(...paragraph.childNodes);
      }
    });
  }

  function copyClean(from, to) {
    from.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        to.append(node.textContent);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = node.tagName === "DIV" ? "P" : node.tagName === "H1" ? "H2" : node.tagName;
      if (!ALLOWED.has(tag) && tag !== "SPAN") {
        copyClean(node, to);
        return;
      }
      if (tag === "SPAN") {
        copyClean(node, to);
        return;
      }
      const next = document.createElement(tag.toLowerCase());
      if (tag !== "BR") copyClean(node, next);
      to.append(next);
    });
  }

  function bindEditor(toolbar, area) {
    toolbar.addEventListener("mousedown", (event) => {
      if (event.target.closest("button")) event.preventDefault();
    });
    toolbar.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      area.focus();
      const command = button.dataset.cmd;
      const value = button.dataset.value || null;
      document.execCommand(command, false, value);
    });
    area.addEventListener("paste", (event) => {
      event.preventDefault();
      const html = event.clipboardData.getData("text/html");
      const text = event.clipboardData.getData("text/plain");
      document.execCommand("insertHTML", false, html ? sanitize(html) : plainToHtml(text));
    });
  }

  return { looksLikeHtml, plainToHtml, toEditorHtml, sanitize, bindEditor };
})();
