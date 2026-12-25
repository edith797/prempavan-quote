// PDF settings shared by the Download buttons and the backup page.

const FONTS = [
  '400 12px "DM Sans"',
  '700 12px "DM Sans"',
  '900 12px "Playfair Display"',
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The backup page makes many PDFs in a row, so it continues as soon as the
// fonts are ready instead of always waiting for the full time.
function waitForFonts(clonedDoc, limit, isBatch) {
  if (!isBatch) return wait(limit);
  const link = clonedDoc.querySelector("link[data-pdf-fonts]");
  const linkLoaded =
    !link || link.sheet
      ? Promise.resolve()
      : new Promise((resolve) => {
          link.onload = resolve;
          link.onerror = resolve;
        });
  const loaded = linkLoaded
    .then(() => Promise.all(FONTS.map((font) => clonedDoc.fonts.load(font))))
    .catch(() => {});
  return Promise.race([loaded, wait(limit)]);
}

// How many rows fit on the fullest page without running into the footer.
function countFittingRows(clonedDoc) {
  let fitting = Infinity;
  clonedDoc.querySelectorAll(".a4-page").forEach((page) => {
    const footer = page.querySelector(".footer-wrapper, .page-spacer");
    const rows = [...page.querySelectorAll(".data-table tbody tr")];
    const limit = footer.getBoundingClientRect().top;
    const fits = rows.filter((row) => row.getBoundingClientRect().bottom <= limit);
    if (fits.length < rows.length) fitting = Math.min(fitting, fits.length);
  });
  return fitting;
}

function styleQuotation(clonedDoc) {
  const clonedLink = clonedDoc.createElement("link");
  clonedLink.rel = "stylesheet";
  clonedLink.dataset.pdfFonts = "";
  clonedLink.href =
    "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;900&family=DM+Sans:wght@300;400;500;600;700&display=swap";
  clonedDoc.head.appendChild(clonedLink);

  clonedDoc.body.style.margin = "0";
  clonedDoc.body.style.padding = "0";

  const clonedPages = clonedDoc.querySelectorAll(".a4-page");

  clonedPages.forEach((p, index) => {
    p.style.display = "block";
    p.style.position = "relative";
    p.style.width = "210mm";
    p.style.height = "296mm";
    p.style.maxHeight = "296mm";
    p.style.boxSizing = "border-box";
    p.style.overflow = "hidden";
    p.style.margin = "0";
    p.style.padding = "10mm 12mm";
    p.style.borderTop = "5px solid #b49448";

    if (index < clonedPages.length - 1) {
      p.style.pageBreakAfter = "always";
    } else {
      p.style.pageBreakAfter = "avoid";
    }
  });

  clonedDoc.querySelectorAll(".footer-wrapper").forEach((el) => {
    el.style.position = "absolute";
    el.style.bottom = "10mm";
    el.style.left = "12mm";
    el.style.right = "12mm";
    el.style.margin = "0";
  });

  clonedDoc.querySelectorAll(".page-spacer").forEach((el) => {
    el.style.position = "absolute";
    el.style.bottom = "10mm";
    el.style.right = "12mm";
    el.style.margin = "0";
  });

  // ✅ THE FIX 2: Lock table and column widths to prevent shrinking
  clonedDoc.querySelectorAll(".data-table").forEach((table) => {
    table.style.width = "100%";
    table.style.tableLayout = "fixed";
    table.style.wordWrap = "break-word";
  });

  clonedDoc
    .querySelectorAll(".data-table th, .data-table td")
    .forEach((cell) => {
      cell.style.padding = "5px 6px";
      cell.style.fontSize = "10px";
      cell.style.wordBreak = "break-word";
    });

  clonedDoc.querySelectorAll(".desc-cell").forEach((cell) => {
    cell.style.fontSize = "9.5px";
  });
  clonedDoc.querySelectorAll(".q-lbl, .q-val").forEach((cell) => {
    cell.style.padding = "5px 8px";
  });

  clonedDoc.querySelectorAll(".data-table th").forEach((th) => {
    th.style.backgroundColor = "#0f1a2e";
    th.style.color = "#e8d99a";
  });
  clonedDoc
    .querySelectorAll(".data-table tbody tr")
    .forEach((tr, i) => {
      tr.style.backgroundColor = i % 2 === 0 ? "#fffef9" : "#faf8f2";
    });
  clonedDoc.querySelectorAll(".t-row.total").forEach((row) => {
    row.style.backgroundColor = "#0f1a2e";
    row.querySelectorAll("span").forEach((s) => {
      s.style.color = "#e8d99a";
    });
  });
  clonedDoc.querySelectorAll(".terms-left").forEach((el) => {
    el.style.backgroundColor = "#faf8f2";
  });
  clonedDoc.querySelectorAll(".q-lbl").forEach((el) => {
    el.style.backgroundColor = "#f5f1e8";
  });
}

function stylePurchaseOrder(clonedDoc) {
  const paper = clonedDoc.getElementById("po-content");
  if (!paper) return;

  Object.assign(paper.style, {
    boxShadow: "none",
    minWidth: "unset",
    width: "100%",
    maxWidth: "none",
    padding: "6mm 8mm 6mm",
    background: "#fffef9",
    borderTop: "4px solid #b49448",
    boxSizing: "border-box",
    margin: "0",
    // ✅ FLEXBOX + MIN-HEIGHT forces footer to the bottom!
    display: "flex",
    flexDirection: "column",
    minHeight: "180mm",
    position: "relative",
  });

  [
    ".po-action-bar",
    ".no-print",
    ".po-add-row-btn",
    ".po-del-btn",
    ".vendor-search-container",
    ".search-icon",
  ].forEach((sel) =>
    clonedDoc.querySelectorAll(sel).forEach((el) => {
      el.style.display = "none";
    }),
  );

  clonedDoc
    .querySelectorAll(".po-table td input, .po-table td textarea")
    .forEach((el) => {
      el.style.display = "none";
    });

  clonedDoc.querySelectorAll(".print-val").forEach((el) => {
    Object.assign(el.style, {
      display: "block",
      fontFamily: '"DM Sans", sans-serif',
      fontSize: "7.5pt",
      lineHeight: "1.4",
      color: "#000",
      padding: "1px 3px",
      height: "auto",
      maxHeight: "none",
      minHeight: "0",
      overflow: "visible",
      background: "transparent",
      border: "none",
      whiteSpace: "normal",
      wordBreak: "normal",
    });
  });

  // ✅ TEXT WRAPPING FIX FOR PDF (Applies to DRG No & QUOTE No)
  clonedDoc
    .querySelectorAll(".print-val.break-text")
    .forEach((el) => {
      el.style.whiteSpace = "normal";
      el.style.wordBreak = "break-all";
      el.style.overflowWrap = "break-word";
    });

  clonedDoc.querySelectorAll(".print-val.desc").forEach((el) => {
    el.style.whiteSpace = "pre-wrap";
    el.style.wordBreak = "break-word";
    el.style.fontWeight = "700";
  });
  clonedDoc.querySelectorAll(".print-val.nowrap").forEach((el) => {
    el.style.whiteSpace = "nowrap";
    el.style.wordBreak = "normal";
    el.style.overflowWrap = "normal";
  });
  clonedDoc.querySelectorAll(".print-val.bold").forEach((el) => {
    el.style.fontWeight = "700";
  });
  clonedDoc.querySelectorAll(".print-val.right").forEach((el) => {
    el.style.textAlign = "right";
  });
  clonedDoc.querySelectorAll(".print-val.center").forEach((el) => {
    el.style.textAlign = "center";
  });
  clonedDoc.querySelectorAll(".print-val.italic").forEach((el) => {
    el.style.fontStyle = "italic";
  });

  clonedDoc.querySelectorAll(".po-input").forEach((el) => {
    Object.assign(el.style, {
      border: "none",
      background: "transparent",
      boxShadow: "none",
      outline: "none",
      color: "#000",
      padding: "0 2px",
      fontSize: "7.5pt",
    });
  });

  clonedDoc.querySelectorAll(".po-table th").forEach((th) => {
    Object.assign(th.style, {
      backgroundColor: "#0f1a2e",
      color: "#e8d99a",
      whiteSpace: "normal",
      overflow: "visible",
      fontSize: "6.5pt",
      padding: "4px 3px",
      lineHeight: "1.2",
    });
  });

  clonedDoc
    .querySelectorAll(".po-table tbody tr")
    .forEach((tr, i) => {
      const bg = i % 2 === 0 ? "#fffef9" : "#faf8f2";
      tr.querySelectorAll("td").forEach((td) => {
        Object.assign(td.style, {
          backgroundColor: bg,
          padding: "1px 3px",
          fontSize: "7.5pt",
          height: "auto",
          overflow: "visible",
        });
      });
    });

  clonedDoc.querySelectorAll(".po-section-title").forEach((el) => {
    el.style.color = "#b49448";
    el.style.borderBottom = "none";
    el.style.fontSize = "7px";
    el.style.marginBottom = "4px";
    el.style.paddingBottom = "2px";
  });

  clonedDoc.querySelectorAll(".po-grand-total").forEach((el) => {
    el.style.borderTopColor = "#b49448";
  });

  clonedDoc.querySelectorAll(".po-header").forEach((el) => {
    el.style.borderBottom = "2px solid #0f1a2e";
    el.style.paddingBottom = "8px";
    el.style.marginBottom = "3px";
    const goldLine = clonedDoc.createElement("div");
    goldLine.style.cssText =
      "height:1px;background:#b49448;margin-bottom:8px;width:100%;";
    el.after(goldLine);
  });

  clonedDoc.querySelectorAll(".po-company-info h1").forEach((el) => {
    el.style.fontSize = "11px";
    el.style.marginBottom = "2px";
  });
  clonedDoc.querySelectorAll(".po-title-section h2").forEach((el) => {
    el.style.fontSize = "16px";
  });
  clonedDoc.querySelectorAll(".po-company-info p").forEach((el) => {
    el.style.fontSize = "8.5px";
    el.style.margin = "1px 0";
  });
  clonedDoc.querySelectorAll(".po-logo-box img").forEach((el) => {
    el.style.maxHeight = "48px";
  });
  clonedDoc.querySelectorAll(".po-vendor-name").forEach((el) => {
    el.style.fontSize = "11px";
    el.style.marginBottom = "2px";
  });
  clonedDoc.querySelectorAll(".po-vendor-addr").forEach((el) => {
    el.style.fontSize = "8.5px";
    el.style.lineHeight = "1.3";
  });
  clonedDoc.querySelectorAll(".po-label").forEach((el) => {
    el.style.fontSize = "7px";
  });
  clonedDoc.querySelectorAll(".po-detail-row").forEach((el) => {
    el.style.marginBottom = "1px";
  });

  const infoGrid = paper.querySelector(".po-info-grid");
  if (infoGrid) {
    infoGrid.style.gap = "12px";
    infoGrid.style.marginBottom = "6px";
  }

  const tableContainer = paper.querySelector(".po-table-container");
  if (tableContainer) {
    tableContainer.style.marginTop = "6px";
    tableContainer.style.marginBottom = "6px";
    tableContainer.style.overflow = "visible";
    // ✅ Allow the table to grow, helping push footer down
    tableContainer.style.flexGrow = "1";
  }

  const footer = paper.querySelector(".po-footer");
  if (footer) {
    // ✅ MARGIN-TOP AUTO forces the footer to stick to the absolute bottom!
    footer.style.marginTop = "auto";
    footer.style.paddingTop = "6px";
    footer.style.pageBreakInside = "avoid";
    footer.style.breakInside = "avoid";
  }
  clonedDoc.querySelectorAll(".po-sign-box p").forEach((el) => {
    el.style.fontSize = "7px";
  });
  clonedDoc.querySelectorAll(".po-sign-name").forEach((el) => {
    el.style.fontSize = "10px";
  });
  clonedDoc.querySelectorAll(".po-total-label").forEach((el) => {
    el.style.fontSize = "7.5px";
  });
  clonedDoc.querySelectorAll(".po-total-value").forEach((el) => {
    el.style.fontSize = "10px";
  });
  clonedDoc.querySelectorAll(".po-total-row").forEach((el) => {
    el.style.padding = "3px 0";
    el.style.width = "220px";
  });
  clonedDoc
    .querySelectorAll(".po-grand-total .po-total-value")
    .forEach((el) => {
      el.style.fontSize = "16px";
    });
}

// Returns an html2pdf worker, ready for .save() or .outputPdf("blob").
export function quotationPdf(html2pdf, element, filename, { isBatch, onOverflow } = {}) {
  const expectedPageCount = element.querySelectorAll(".a4-page").length;
  return html2pdf()
    .set({
      margin: 0,
      filename,
      image: { type: "jpeg", quality: isBatch ? 0.92 : 1 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        scrollY: 0,
        onclone: async (clonedDoc) => {
          styleQuotation(clonedDoc);
          await waitForFonts(clonedDoc, 1500, isBatch);
          const fitting = onOverflow ? countFittingRows(clonedDoc) : Infinity;
          if (fitting !== Infinity) onOverflow(fitting);
        },
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css"] },
    })
    .from(element)
    .toPdf()
    .get("pdf")
    .then((pdf) => {
      for (let i = pdf.internal.getNumberOfPages(); i > expectedPageCount; i--) {
        pdf.deletePage(i);
      }
    });
}

export function purchaseOrderPdf(html2pdf, element, filename, { isBatch } = {}) {
  return html2pdf()
    .set({
      margin: [5, 6, 5, 6],
      filename,
      image: { type: "jpeg", quality: isBatch ? 0.92 : 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
          stylePurchaseOrder(clonedDoc);
          return waitForFonts(clonedDoc, 800, isBatch);
        },
      },
      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "landscape",
        compress: true,
      },
      pagebreak: {
        mode: ["avoid-all", "css", "legacy"],
        avoid: [".po-item-row", ".po-footer"],
      },
    })
    .from(element);
}
