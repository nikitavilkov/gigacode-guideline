(function () {
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseInline(text) {
    let result = escapeHtml(text);
    result = result.replace(/`([^`]+)`/g, "<code>$1</code>");
    result = result.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    result = result.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
    return result;
  }

  function flushParagraph(buffer, blocks) {
    if (buffer.length) {
      blocks.push("<p>" + parseInline(buffer.join(" ")) + "</p>");
      buffer.length = 0;
    }
  }

  function parse(markdown) {
    const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    const paragraph = [];
    let inCode = false;
    let codeLang = "";
    let codeBuffer = [];
    let listType = null;

    function closeList() {
      if (!listType) return;
      blocks.push(listType === "ol" ? "</ol>" : "</ul>");
      listType = null;
    }

    for (const line of lines) {
      if (/^```/.test(line)) {
        flushParagraph(paragraph, blocks);
        closeList();
        if (!inCode) {
          inCode = true;
          codeLang = line.replace(/^```\s*/, "").trim();
          codeBuffer = [];
        } else {
          const className = codeLang ? ' class="language-' + escapeHtml(codeLang) + '"' : "";
          blocks.push("<pre><code" + className + ">" + escapeHtml(codeBuffer.join("\n")) + "</code></pre>");
          inCode = false;
          codeLang = "";
          codeBuffer = [];
        }
        continue;
      }

      if (inCode) {
        codeBuffer.push(line);
        continue;
      }

      if (!line.trim()) {
        flushParagraph(paragraph, blocks);
        closeList();
        continue;
      }

      const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        flushParagraph(paragraph, blocks);
        closeList();
        const level = headingMatch[1].length;
        blocks.push("<h" + level + ">" + parseInline(headingMatch[2].trim()) + "</h" + level + ">");
        continue;
      }

      if (/^---+$/.test(line.trim())) {
        flushParagraph(paragraph, blocks);
        closeList();
        blocks.push("<hr>");
        continue;
      }

      const ulMatch = line.match(/^[-*+]\s+(.+)$/);
      if (ulMatch) {
        flushParagraph(paragraph, blocks);
        if (listType !== "ul") {
          closeList();
          blocks.push("<ul>");
          listType = "ul";
        }
        blocks.push("<li>" + parseInline(ulMatch[1]) + "</li>");
        continue;
      }

      const olMatch = line.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        flushParagraph(paragraph, blocks);
        if (listType !== "ol") {
          closeList();
          blocks.push("<ol>");
          listType = "ol";
        }
        blocks.push("<li>" + parseInline(olMatch[1]) + "</li>");
        continue;
      }

      const quoteMatch = line.match(/^>\s?(.+)$/);
      if (quoteMatch) {
        flushParagraph(paragraph, blocks);
        closeList();
        blocks.push("<blockquote><p>" + parseInline(quoteMatch[1]) + "</p></blockquote>");
        continue;
      }

      closeList();
      paragraph.push(line.trim());
    }

    if (inCode) {
      const className = codeLang ? ' class="language-' + escapeHtml(codeLang) + '"' : "";
      blocks.push("<pre><code" + className + ">" + escapeHtml(codeBuffer.join("\n")) + "</code></pre>");
    }

    flushParagraph(paragraph, blocks);
    closeList();
    return blocks.join("\n");
  }

  window.miniMarked = { parse: parse };
})();
