import assert from "node:assert/strict";
import test from "node:test";
import {
  axisTicks,
  buildDashboard,
  formatAmount,
  formatRupees,
  formatRupeesShort,
} from "./dashboardStats.js";

const today = new Date(2026, 11, 26);
const quote = (quotation_date, total_amount, extra = {}) => ({
  quotation_date,
  total_amount,
  is_latest: true,
  companies: { company_name: "Acme" },
  employees: { full_name: "Asha" },
  ...extra,
});

test("dashboard groups quotations by month, customer and signatory", () => {
  const data = buildDashboard(
    [
      quote("2026-04-30", "100.5"),
      quote("2026-12-01", 200),
      quote("2026-12-31", 50, { companies: null, employees: null }),
      quote("2026-12-05", 999, { is_latest: false }), // replaced by a revision
      quote("2025-12-31", 999), // more than 12 months ago
      quote("2027-01-01", 999), // future date
    ],
    today,
  );

  assert.equal(data.months[0].key, "2026-04");
  assert.equal(data.months.length, 9);
  assert.deepEqual(
    [data.thisMonth.longLabel, data.thisMonth.value, data.thisMonth.count],
    ["Dec 2026", 250, 2],
  );
  assert.deepEqual(
    data.customers.map((c) => [c.name, c.value, c.count]),
    [
      ["Acme", 300.5, 2],
      ["Unknown Company", 50, 1],
    ],
  );
  assert.deepEqual(
    data.signatories.map((p) => p.name),
    ["Asha", "Not set"],
  );
});

test("dashboard with no quotations still has months to draw", () => {
  const data = buildDashboard([], today);
  assert.equal(data.months.length, 6);
  assert.equal(data.thisMonth.count, 0);
  assert.deepEqual(data.customers, []);
});

test("months cross the new year correctly", () => {
  const data = buildDashboard(
    [quote("2026-12-15", 10), quote("2027-01-02", 20)],
    new Date(2027, 0, 31),
  );
  assert.deepEqual(
    data.months.slice(-2).map((m) => [m.longLabel, m.value]),
    [
      ["Dec 2026", 10],
      ["Jan 2027", 20],
    ],
  );
});

test("amounts are shown in the Indian format", () => {
  assert.equal(formatRupees(7476243.469), "₹74,76,243");
  assert.equal(formatAmount("131107.204"), "₹1,31,107.20");
  assert.equal(formatAmount(null), "₹0.00");
  assert.equal(formatRupeesShort(999), "₹999");
  assert.equal(formatRupeesShort(52085.2), "₹52.1K");
  assert.equal(formatRupeesShort(99999), "₹1L");
  assert.equal(formatRupeesShort(7476243), "₹74.8L");
  assert.equal(formatRupeesShort(9999999), "₹1Cr");
  assert.equal(formatRupeesShort(42300563), "₹4.23Cr");
});

test("axis uses round values that reach the highest bar", () => {
  assert.deepEqual(axisTicks(7476243), [0, 2e6, 4e6, 6e6, 8e6]);
  assert.deepEqual(axisTicks(70), [0, 20, 40, 60, 80]);
  assert.deepEqual(axisTicks(0), [0, 1]);
});
