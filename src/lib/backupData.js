const PAGE_SIZE = 1000;
const IDS_PER_REQUEST = 100;

// Supabase returns at most 1000 rows per request, so keep asking until the
// reported total is reached. A short result is an error, never a partial backup.
export async function fetchAllRows(buildQuery) {
  const rows = [];
  for (;;) {
    const { data, error, count } = await buildQuery().range(
      rows.length,
      rows.length + PAGE_SIZE - 1,
    );
    if (error) throw error;
    rows.push(...data);
    if (rows.length >= count) return rows;
    if (data.length === 0) {
      throw new Error("Some records could not be read. Please try again.");
    }
  }
}

const selectAll = (supabase, table) =>
  supabase.from(table).select("*", { count: "exact" }).order("id");

async function fetchItems(supabase, table, parentColumn, parents) {
  const rows = [];
  for (let i = 0; i < parents.length; i += IDS_PER_REQUEST) {
    const ids = parents.slice(i, i + IDS_PER_REQUEST).map((parent) => parent.id);
    rows.push(
      ...(await fetchAllRows(() => selectAll(supabase, table).in(parentColumn, ids))),
    );
  }
  return rows;
}

const DOCUMENTS = {
  quotations: { table: "quotations", date: "quotation_date" },
  purchaseOrders: { table: "purchase_orders", date: "po_date" },
};

export async function countDocuments(supabase, type, { from, to }) {
  const { table, date } = DOCUMENTS[type];
  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .gte(date, from)
    .lte(date, to);
  if (error) throw error;
  return count;
}

export async function fetchBackupData(supabase, { from, to, quotations, purchaseOrders }) {
  const inRange = ({ table, date }) =>
    fetchAllRows(() => selectAll(supabase, table).gte(date, from).lte(date, to));
  const everything = (table) => fetchAllRows(() => selectAll(supabase, table));

  const [quotationRows, orderRows, settings, companies, employees, vendors, catalogue] =
    await Promise.all([
      quotations ? inRange(DOCUMENTS.quotations) : [],
      purchaseOrders ? inRange(DOCUMENTS.purchaseOrders) : [],
      everything("system_settings"),
      everything("companies"),
      everything("employees"),
      everything("pocompany"),
      everything("items"),
    ]);
  const [quotationItems, orderItems] = await Promise.all([
    fetchItems(supabase, "quotation_items", "quotation_id", quotationRows),
    fetchItems(supabase, "purchase_order_items", "po_id", orderRows),
  ]);

  return {
    quotations: quotationRows,
    quotation_items: quotationItems,
    purchase_orders: orderRows,
    purchase_order_items: orderItems,
    system_settings: settings,
    companies,
    employees,
    pocompany: vendors,
    items: catalogue,
  };
}

export function groupBy(rows, column) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row[column])) groups.set(row[column], []);
    groups.get(row[column]).push(row);
  }
  return groups;
}

// Gives every document its own safe file name, without the extension.
export function nameFiles(rows, getName) {
  const used = new Set();
  return new Map(
    rows.map((row) => {
      const base = String(getName(row) || "no-number").replace(/[^\w.-]+/g, "_");
      let name = base;
      for (let n = 2; used.has(name.toLowerCase()); n += 1) name = `${base}_${n}`;
      used.add(name.toLowerCase());
      return [row.id, name];
    }),
  );
}

function csvCell(value) {
  let text = String(value ?? "");
  // Stops Excel from running text such as "=1+1" as a formula.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

// columns: [heading, (row) => value]
export function toCsv(rows, columns) {
  const lines = [
    columns.map(([heading]) => csvCell(heading)),
    ...rows.map((row) => columns.map(([, getValue]) => csvCell(getValue(row)))),
  ];
  // The leading mark makes Excel read the file as UTF-8.
  return `\ufeff${lines.map((line) => line.join(",")).join("\r\n")}\r\n`;
}

export function buildCsvFiles(data, { quotationNames, orderNames }) {
  const companies = new Map(data.companies.map((c) => [c.id, c.company_name]));
  const people = new Map(data.employees.map((e) => [e.user_id, e.full_name]));
  const quotations = new Map(data.quotations.map((q) => [q.id, q]));
  const orders = new Map(data.purchase_orders.map((o) => [o.id, o]));

  return {
    "quotations.csv": toCsv(data.quotations, [
      ["Quotation No", (q) => q.quotation_number],
      ["Revision", (q) => q.revision_no || 0],
      ["Latest version", (q) => (q.is_latest ? "Yes" : "No")],
      ["Date", (q) => q.quotation_date],
      ["Customer", (q) => companies.get(q.company_id)],
      ["Attn", (q) => q.attn_person_name],
      ["Created by", (q) => people.get(q.created_by) || "Admin"],
      ["Status", (q) => q.status || "DRAFT"],
      ["Subtotal", (q) => q.subtotal],
      ["CGST", (q) => q.cgst_amount],
      ["SGST", (q) => q.sgst_amount],
      ["IGST", (q) => q.igst_amount],
      ["Total", (q) => q.total_amount],
      ["File", (q) => quotationNames.get(q.id)],
    ]),
    "quotation-items.csv": toCsv(data.quotation_items, [
      ["Quotation No", (i) => quotations.get(i.quotation_id)?.quotation_number],
      ["Revision", (i) => quotations.get(i.quotation_id)?.revision_no || 0],
      ["Code", (i) => i.item_code],
      ["Description", (i) => i.description],
      ["Rate", (i) => i.rate],
      ["Quantity", (i) => i.quantity],
      ["Discount %", (i) => i.discount],
      ["Amount", (i) => i.amount],
    ]),
    "purchase-orders.csv": toCsv(data.purchase_orders, [
      ["PO No", (o) => o.po_number],
      ["Date", (o) => o.po_date],
      ["Vendor", (o) => o.vendor_name],
      ["Contact", (o) => o.contact_person],
      ["Total quantity", (o) => o.total_quantity],
      ["Total", (o) => o.total_amount],
      ["File", (o) => orderNames.get(o.id)],
    ]),
    "purchase-order-items.csv": toCsv(data.purchase_order_items, [
      ["PO No", (i) => orders.get(i.po_id)?.po_number],
      ["Drg No", (i) => i.drg_no],
      ["Description", (i) => i.description],
      ["Quotation ref", (i) => i.quotation_ref],
      ["Quantity", (i) => i.quantity],
      ["Price", (i) => i.price],
      ["Discount %", (i) => i.discount_percent],
      ["Total", (i) => i.total_price],
      ["Customer", (i) => i.customer_ref],
      ["Delivery", (i) => i.delivery_date],
    ]),
  };
}
