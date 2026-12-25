import assert from "node:assert/strict";
import test from "node:test";
import { getNextPONumber, getNextQuotationNumber } from "./quotationUtils.js";

const DECEMBER = new Date(2026, 11, 25);

function createSupabase(column, numbers, error = null) {
  return {
    from: () => {
      let pattern;
      const query = {
        select: () => query,
        order: () => query,
        like: (_column, value) => {
          pattern = new RegExp(`^${value.replaceAll("_", ".")}$`);
          return query;
        },
        limit: async () => ({
          error,
          data: error
            ? null
            : numbers
                .filter((number) => pattern.test(number))
                .sort()
                .reverse()
                .map((number) => ({ [column]: number })),
        }),
      };
      return query;
    },
  };
}

test("quotation numbers continue past 999", async () => {
  const next = (...numbers) =>
    getNextQuotationNumber(
      createSupabase("quotation_number", numbers.map((n) => `PP-QTN-2627-${n}`)),
      DECEMBER,
    );
  assert.equal(await next(), "PP-QTN-2627-001");
  assert.equal(await next("008", "450"), "PP-QTN-2627-451");
  assert.equal(await next("998", "999"), "PP-QTN-2627-1000");
  assert.equal(await next("999", "1000", "1009"), "PP-QTN-2627-1010");
  assert.equal(await next("007", "ABC"), "PP-QTN-2627-008");
});

test("numbering restarts each April", async () => {
  const supabase = createSupabase("po_number", ["PO-2627-040"]);
  assert.equal(await getNextPONumber(supabase, new Date(2027, 2, 31)), "PO-2627-041");
  assert.equal(await getNextPONumber(supabase, new Date(2027, 3, 1)), "PO-2728-001");
});

test("a failed lookup is reported instead of guessing 001", async () => {
  const supabase = createSupabase("quotation_number", [], new Error("offline"));
  await assert.rejects(getNextQuotationNumber(supabase, DECEMBER), /offline/);
});
