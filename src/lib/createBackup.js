import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import QuotationDocument from "../components/QuotationDocument";
import PurchaseOrderDocument from "../components/PurchaseOrderDocument";
import { purchaseOrderPdf, quotationPdf } from "./documentPdf";
import { buildCsvFiles, groupBy, nameFiles } from "./backupData";
import { loadPdfTool } from "./loadPdfTool";

const NO_ITEMS = [{ description: "[No line items are saved for this record]" }];

// Draws one document off screen and hands its element to `handle`.
async function withDocument(element, handle) {
  const host = document.createElement("div");
  host.style.cssText = "position:absolute;top:0;left:-10000px;";
  document.body.append(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(element));
    return await handle(host.firstElementChild);
  } finally {
    root.unmount();
    host.remove();
    // html2pdf leaves this behind when it fails.
    document.querySelectorAll(".html2pdf__overlay").forEach((el) => el.remove());
  }
}

async function renderQuotation(html2pdf, props) {
  let itemsPerPage = 9;
  for (;;) {
    let fitting = Infinity;
    const blob = await withDocument(
      createElement(QuotationDocument, { ...props, itemsPerPage }),
      (element) =>
        quotationPdf(html2pdf, element, "", {
          isBatch: true,
          onOverflow: (rows) => {
            fitting = rows;
          },
        }).outputPdf("blob"),
    );
    // Long item text can run into the totals; use more pages when it does.
    if (fitting === Infinity || itemsPerPage === 1) return blob;
    itemsPerPage = Math.max(1, Math.min(fitting, itemsPerPage - 1));
  }
}

// Builds a ZIP from data returned by fetchBackupData. Returns null if cancelled.
export async function createBackup(
  data,
  { includePdfs, label, onProgress = () => {}, isCancelled = () => false },
) {
  const { Zip, ZipPassThrough, strToU8 } = await import("fflate");
  // Finished parts are kept as Blobs, which the browser can move out of memory.
  const parts = [];
  let zipError = null;
  const zip = new Zip((error, chunk) => {
    if (error) zipError = error;
    else parts.push(new Blob([chunk]));
  });
  const addFile = (name, bytes) => {
    const file = new ZipPassThrough(name);
    file.mtime = new Date();
    zip.add(file);
    file.push(bytes, true);
    if (zipError) throw zipError;
  };

  const quotationItems = groupBy(data.quotation_items, "quotation_id");
  const orderItems = groupBy(data.purchase_order_items, "po_id");
  const quotationNames = nameFiles(
    data.quotations,
    (q) =>
      q.quotation_number +
      (q.revision_no > 0 ? `_REV${q.revision_no}` : "") +
      (quotationItems.has(q.id) ? "" : "_NO-ITEMS"),
  );
  const orderNames = nameFiles(
    data.purchase_orders,
    (o) => o.po_number + (orderItems.has(o.id) ? "" : "_NO-ITEMS"),
  );

  for (const [name, text] of Object.entries(
    buildCsvFiles(data, { quotationNames, orderNames }),
  )) {
    addFile(name, strToU8(text));
  }
  addFile("backup-data.json", strToU8(JSON.stringify(data, null, 1)));

  const problems = [];
  if (includePdfs) {
    const html2pdf = await loadPdfTool();
    const settings = data.system_settings[0] || {
      company_name: "PREMPAVAN ENGINEERS INDIA PVT LTD",
    };
    const companies = new Map(data.companies.map((c) => [c.id, c]));
    const employees = new Map(data.employees.map((e) => [e.id, e]));

    const jobs = [
      ...data.quotations.map((quotation) => ({
        path: `quotations/${quotationNames.get(quotation.id)}.pdf`,
        render: () =>
          renderQuotation(html2pdf, {
            quotation,
            items: quotationItems.get(quotation.id) || NO_ITEMS,
            company: companies.get(quotation.company_id),
            signatory: employees.get(quotation.authorised_signatory_id),
            settings,
          }),
      })),
      ...data.purchase_orders.map((order) => ({
        path: `purchase-orders/${orderNames.get(order.id)}.pdf`,
        render: () =>
          withDocument(
            createElement(PurchaseOrderDocument, {
              order,
              items: orderItems.get(order.id) || NO_ITEMS,
              settings,
            }),
            (element) =>
              purchaseOrderPdf(html2pdf, element, "", { isBatch: true }).outputPdf("blob"),
          ),
      })),
    ];

    for (const [index, job] of jobs.entries()) {
      if (isCancelled()) return null;
      onProgress({ done: index, total: jobs.length });
      try {
        const blob = await job.render();
        addFile(job.path, new Uint8Array(await blob.arrayBuffer()));
      } catch (error) {
        if (zipError) throw error;
        console.error("Could not create", job.path, error);
        problems.push(`${job.path}: ${error?.message || error}`);
      }
    }
    onProgress({ done: jobs.length, total: jobs.length });
  }
  if (isCancelled()) return null;

  addFile(
    "README.txt",
    strToU8(
      [
        `PremPavan backup: ${label}`,
        `Created: ${new Date().toLocaleString("en-IN")}`,
        `Quotations: ${data.quotations.length} (${data.quotation_items.length} items)`,
        `Purchase orders: ${data.purchase_orders.length} (${data.purchase_order_items.length} items)`,
        includePdfs ? "" : "PDFs were not included.",
        "The .csv files open in Excel. backup-data.json holds the full records.",
        problems.length > 0
          ? `\r\nThese PDFs could not be created:\r\n${problems.join("\r\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\r\n"),
    ),
  );
  zip.end();
  if (zipError) throw zipError;
  return { blob: new Blob(parts, { type: "application/zip" }), problems };
}
