import assert from "node:assert/strict";
import test from "node:test";
import { saveQuotationItems } from "./quotationUtils.js";

class Query {
  constructor(rows, table, upsertError) {
    this.rows = rows;
    this.table = table;
    this.upsertError = upsertError;
    this.filters = [];
    this.operation = "select";
  }

  select() {
    return this;
  }

  eq(column, value) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  in(column, values) {
    this.filters.push((row) => values.includes(row[column]));
    return this;
  }

  upsert(rows) {
    this.operation = "upsert";
    this.values = rows;
    return this;
  }

  delete() {
    this.operation = "delete";
    return this;
  }

  then(resolve, reject) {
    return Promise.resolve().then(() => {
      if (this.operation === "select") {
        return {
          data: this.rows.filter((row) => this.matches(row)).map(({ id }) => ({ id })),
          error: null,
        };
      }

      if (this.operation === "upsert") {
        if (this.upsertError) {
          return { data: null, error: this.upsertError };
        }
        this.values.forEach((value) => {
          const existing = value.id === undefined
            ? undefined
            : this.rows.find((row) => row.id === value.id);
          if (existing) Object.assign(existing, value);
          else this.rows.push({ ...value, id: this.rows.length + 1 });
        });
        return { data: this.values.map(({ id }) => ({ id })), error: null };
      }

      const deleted = this.rows.filter((row) => this.matches(row));
      this.table.rows = this.rows.filter((row) => !this.matches(row));
      return { data: deleted.map(({ id }) => ({ id })), error: null };
    }).then(resolve, reject);
  }

  matches(row) {
    return this.filters.every((filter) => filter(row));
  }
}

function createSupabase(rows, upsertError = null) {
  const table = { rows };
  return {
    table,
    client: {
      from: () => new Query(table.rows, table, upsertError),
    },
  };
}

test("editing quotation items updates kept rows and removes only deleted rows", async () => {
  const { client, table } = createSupabase([
    { id: 1, quotation_id: "quote-1", description: "Old text" },
    { id: 2, quotation_id: "quote-1", description: "Remove me" },
    { id: 3, quotation_id: "quote-2", description: "Other quotation" },
  ]);

  await saveQuotationItems(client, "quote-1", [
    { id: 1, description: "Updated text" },
    { description: "New item" },
  ]);

  assert.deepEqual(
    table.rows.map(({ quotation_id, description }) => [quotation_id, description]),
    [
      ["quote-1", "Updated text"],
      ["quote-2", "Other quotation"],
      ["quote-1", "New item"],
    ],
  );
});

test("failed item upsert leaves previously saved quotation items intact", async () => {
  const originalRows = [
    { id: 1, quotation_id: "quote-1", description: "Keep me" },
    { id: 2, quotation_id: "quote-1", description: "Also keep me" },
  ];
  const { client, table } = createSupabase(
    originalRows.map((row) => ({ ...row })),
    new Error("Write denied"),
  );

  await assert.rejects(
    saveQuotationItems(client, "quote-1", [
      { id: 1, description: "Changed" },
    ]),
    /Write denied/,
  );
  assert.deepEqual(table.rows, originalRows);
});

test("quotation saving skips items without a non-empty string description", async () => {
  const { client, table } = createSupabase([]);

  await saveQuotationItems(client, "quote-1", [
    { description: null },
    { description: "   " },
    { description: "Valid item", quantity: 1, rate: 10, amount: 10 },
  ]);

  assert.equal(table.rows.length, 1);
  assert.equal(table.rows[0].description, "Valid item");
});
