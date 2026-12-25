import assert from "node:assert/strict";
import test from "node:test";
import { buildCsvFiles, fetchAllRows, nameFiles, toCsv } from "./backupData.js";

const pagedQuery = (total, available = total) => () => ({
  range: async (from, to) => ({
    data: Array.from({ length: available }, (_, id) => ({ id })).slice(from, to + 1),
    count: total,
    error: null,
  }),
});

test("all rows are read when there are more than one request returns", async () => {
  const rows = await fetchAllRows(pagedQuery(2345));
  assert.equal(new Set(rows.map((row) => row.id)).size, 2345);
  assert.deepEqual(await fetchAllRows(pagedQuery(0)), []);
});

test("missing rows are an error, not a smaller backup", async () => {
  await assert.rejects(fetchAllRows(pagedQuery(2345, 2000)), /could not be read/);
});

test("documents never share a file name", () => {
  const rows = [
    { id: 1, no: "Q/1" },
    { id: 2, no: "Q 1" },
    { id: 3, no: "q_1" },
    { id: 4, no: null },
  ];
  assert.deepEqual([...nameFiles(rows, (row) => row.no).values()], ["Q_1", "Q_1_2", "q_1_3", "no-number"]);
});

test("CSV keeps quotes, line breaks and rupees, and disarms formulas", () => {
  const csv = toCsv(
    [{ text: '5" bolt,\n₹10', formula: "=1+1", amount: -5 }],
    [
      ["Text", (row) => row.text],
      ["Formula", (row) => row.formula],
      ["Amount", (row) => row.amount],
    ],
  );
  assert.equal(csv, '\ufeff"Text","Formula","Amount"\r\n"5"" bolt,\n₹10","\'=1+1","-5"\r\n');
});

test("CSV files name the customer, creator and quotation", () => {
  const files = buildCsvFiles(
    {
      quotations: [{ id: 7, quotation_number: "Q-7", company_id: 1, created_by: "u1" }],
      quotation_items: [{ quotation_id: 7, description: "Bolt" }],
      purchase_orders: [],
      purchase_order_items: [],
      companies: [{ id: 1, company_name: "Acme" }],
      employees: [{ user_id: "u1", full_name: "Asha" }],
    },
    { quotationNames: new Map([[7, "Q-7"]]), orderNames: new Map() },
  );
  assert.match(files["quotations.csv"], /"Q-7","0","No","","Acme","","Asha","DRAFT"/);
  assert.match(files["quotation-items.csv"], /"Q-7","0","","Bolt"/);
});
