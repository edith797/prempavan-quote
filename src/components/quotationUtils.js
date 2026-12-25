// src/components/quotationUtils.js

// Makes the item rows stored for one parent record match `rows`.
export async function saveItemRows(
  supabase,
  { table, parentColumn, parentId, rows, label },
) {
  const { data: existingItems, error: existingItemsError } = await supabase
    .from(table)
    .select("id")
    .eq(parentColumn, parentId);
  if (existingItemsError) throw existingItemsError;

  const existingIds = new Set((existingItems || []).map((item) => item.id));
  const rowsToUpdate = [];
  const rowsToInsert = [];
  rows.forEach(({ id, ...values }) => {
    const row = { ...values, [parentColumn]: parentId };
    // An id from another parent (e.g. the quotation being revised) must not be
    // reused, or the upsert would move that parent's row to this one.
    if (existingIds.has(id)) rowsToUpdate.push({ id, ...row });
    else rowsToInsert.push(row);
  });

  // Written separately: in a mixed batch, Supabase sends a null id for rows
  // without one instead of letting the database generate it.
  if (rowsToUpdate.length > 0) {
    const { data, error } = await supabase
      .from(table)
      .upsert(rowsToUpdate, { onConflict: "id" })
      .select("id");
    if (error) throw error;
    if (data?.length !== rowsToUpdate.length) {
      throw new Error(`Not all ${label} items were saved.`);
    }
  }

  if (rowsToInsert.length > 0) {
    const { data, error } = await supabase
      .from(table)
      .insert(rowsToInsert)
      .select("id");
    if (error) throw error;
    if (data?.length !== rowsToInsert.length) {
      throw new Error(`Not all ${label} items were saved.`);
    }
  }

  const retainedIds = new Set(rowsToUpdate.map((row) => row.id));
  const removedIds = [...existingIds].filter((id) => !retainedIds.has(id));
  if (removedIds.length > 0) {
    const { data, error } = await supabase
      .from(table)
      .delete()
      .eq(parentColumn, parentId)
      .in("id", removedIds)
      .select("id");
    if (error) throw error;
    if (data?.length !== removedIds.length) {
      throw new Error(`Not all removed ${label} items could be deleted.`);
    }
  }
}

export async function saveQuotationItems(supabase, quotationId, items) {
  const rows = items
    .filter(
      (item) =>
        typeof item.description === "string" && item.description.trim() !== "",
    )
    .map((item) => ({
      id: item.id,
      item_code: item.item_code || null,
      description: item.description,
      quantity: item.quantity,
      rate: item.rate,
      discount: item.discount,
      amount: item.amount,
    }));

  await saveItemRows(supabase, {
    table: "quotation_items",
    parentColumn: "quotation_id",
    parentId: quotationId,
    rows,
    label: "quotation",
  });
}

export async function getNextQuotationNumber(supabase) {
  const today = new Date();
  const month = today.getMonth(); // 0 = Jan, 3 = Apr, etc.
  const year = today.getFullYear();

  // 1. Calculate Indian Financial Year (April 1st to March 31st)
  let startYear, endYear;
  if (month >= 3) {
    startYear = year;
    endYear = year + 1;
  } else {
    startYear = year - 1;
    endYear = year;
  }

  // Format to "2526" (for 2025-2026)
  const fyString = `${String(startYear).slice(-2)}${String(endYear).slice(-2)}`;

  // The dynamic prefix: e.g., "PP-QTN-2526-"
  const prefix = `PP-QTN-${fyString}-`;

  try {
    // ✅ THE MAGIC FIX: Order by the quotation_number itself, NOT the date!
    // This guarantees we always find the mathematically highest number (008),
    // even if 007 was saved later in the day.
    const { data, error } = await supabase
      .from("quotations")
      .select("quotation_number")
      .ilike("quotation_number", `${prefix}%`)
      .order("quotation_number", { ascending: false }) // <--- FIXED HERE
      .limit(1);

    // If no quotes exist for THIS year, start fresh at 001
    if (error || !data || data.length === 0 || !data[0].quotation_number) {
      console.log(`No quotes found for FY ${fyString}. Starting at 001.`);
      return `${prefix}001`;
    }

    const lastNumberStr = data[0].quotation_number;
    console.log("Found mathematically highest number:", lastNumberStr);

    // Extract the sequence number and increment it
    // Example: "PP-QTN-2526-008" -> splits into ["PP", "QTN", "2526", "008"]
    const parts = lastNumberStr.split("-");
    const currentNumStr = parts[parts.length - 1];

    const nextNum = parseInt(currentNumStr, 10) + 1;

    // Format back to 3 digits (e.g., 9 -> "009")
    return `${prefix}${String(nextNum).padStart(3, "0")}`;
  } catch (err) {
    console.error("Error generating number:", err);
    // Safety fallback ensures it never crashes the app
    return `${prefix}001`;
  }
}

// Add this to the BOTTOM of src/components/quotationUtils.js

export async function getNextPONumber(supabase) {
  const today = new Date();
  const month = today.getMonth(); 
  const year = today.getFullYear();

  let startYear, endYear;
  if (month >= 3) {
    startYear = year;
    endYear = year + 1;
  } else {
    startYear = year - 1;
    endYear = year;
  }

  const fyString = `${String(startYear).slice(-2)}${String(endYear).slice(-2)}`;
  const prefix = `PO-${fyString}-`;

  try {
    const { data, error } = await supabase
      .from("purchase_orders")
      .select("po_number")
      .ilike("po_number", `${prefix}%`)
      .order("po_number", { ascending: false })
      .limit(1);

    if (error || !data || data.length === 0 || !data[0].po_number) {
      return `${prefix}001`;
    }

    const parts = data[0].po_number.split("-");
    const currentNumStr = parts[parts.length - 1]; 
    const nextNum = parseInt(currentNumStr, 10) + 1;
    
    return `${prefix}${String(nextNum).padStart(3, "0")}`;
  } catch (err) {
    console.error("Error generating PO number:", err);
    return `${prefix}001`;
  }
}