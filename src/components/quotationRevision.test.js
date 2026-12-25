import assert from "node:assert/strict";
import test from "node:test";
import { saveQuotationRevision } from "./quotationUtils.js";

// In-memory stand-in for Supabase whose writes can be made to fail.
// `applied` means the write reached the database but its reply was lost.
function createSupabase({ failWrite = 0, applied = false } = {}) {
  const tables = {
    quotations: [
      { id: 1, quotation_number: "Q-1", revision_no: 0, created_by: "ann", is_latest: true },
    ],
    quotation_items: [{ id: 11, quotation_id: 1, description: "Bolt" }],
  };
  let writes = 0;

  function from(table) {
    const filters = [];
    let run = () => tables[table].filter((row) => filters.every((f) => f(row)));
    let isWrite = false;
    let single = false;
    const write = (action) => {
      isWrite = true;
      const matching = run;
      run = () => action(matching());
      return query;
    };
    const query = {
      select: () => query,
      single: () => ((single = true), query),
      eq: (column, value) => (filters.push((row) => row[column] === value), query),
      insert: (rows) =>
        write(() =>
          rows.map((row) => {
            const id = Math.max(0, ...tables[table].map((r) => r.id)) + 1;
            tables[table].push({ ...row, id });
            return { id };
          }),
        ),
      update: (values) => write((rows) => rows.map((row) => Object.assign(row, values))),
      delete: () =>
        write((rows) => {
          tables[table] = tables[table].filter((row) => !rows.includes(row));
          return rows;
        }),
      then: (resolve, reject) =>
        Promise.resolve()
          .then(() => {
            const fails = isWrite && ++writes === failWrite;
            const rows = fails && !applied ? [] : run().map((row) => ({ ...row }));
            if (fails) return { data: null, error: new Error("write failed") };
            return { data: single ? rows[0] : rows, error: null };
          })
          .then(resolve, reject),
    };
    return query;
  }
  return { client: { from }, tables };
}

const revise = (client) =>
  saveQuotationRevision(client, {
    originalId: 1,
    quotationNumber: "Q-1",
    quoteData: { total_amount: 50 },
    items: [{ id: 11, description: "Bolt" }, { description: "Nut" }],
  });

test("a revision becomes the latest version and the original keeps its items", async () => {
  const { client, tables } = createSupabase();

  assert.equal(await revise(client), 2);
  assert.deepEqual(
    tables.quotations.map((q) => [q.id, q.revision_no, q.is_latest, q.created_by]),
    [
      [1, 0, false, "ann"],
      [2, 1, true, "ann"],
    ],
  );
  assert.deepEqual(
    tables.quotation_items.map((i) => [i.quotation_id, i.description]),
    [
      [1, "Bolt"],
      [2, "Bolt"],
      [2, "Nut"],
    ],
  );
});

// Writes: 1 new quotation, 2 its items, 3 original to history, 4 revision to latest.
for (const applied of [false, true]) {
  for (const failWrite of applied ? [2, 3, 4] : [1, 2, 3, 4]) {
    test(`failure at write ${failWrite} (${applied ? "reply lost" : "not saved"}) leaves only the original`, async () => {
      const { client, tables } = createSupabase({ failWrite, applied });
      const before = structuredClone(tables);

      await assert.rejects(revise(client), /write failed/);
      assert.deepEqual(tables, before);
    });
  }
}

test("a quotation that is already history cannot be revised again", async () => {
  const { client, tables } = createSupabase();
  tables.quotations[0].is_latest = false;

  await assert.rejects(revise(client), /already been revised/);
  assert.equal(tables.quotations.length, 1);
});
