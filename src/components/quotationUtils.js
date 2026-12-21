// src/components/quotationUtils.js

export async function saveQuotationItems(supabase, quotationId, items) {
  const { data: existingItems, error: existingItemsError } = await supabase
    .from("quotation_items")
    .select("id")
    .eq("quotation_id", quotationId);
  if (existingItemsError) throw existingItemsError;

  const itemRows = items
    .filter(
      (item) =>
        typeof item.description === "string" && item.description.trim() !== "",
    )
    .map((item) => ({
      ...(item.id !== undefined ? { id: item.id } : {}),
      quotation_id: quotationId,
      item_code: item.item_code || null,
      description: item.description,
      quantity: item.quantity,
      rate: item.rate,
      discount: item.discount,
      amount: item.amount,
    }));

  if (itemRows.length > 0) {
    const { data: savedItems, error } = await supabase
      .from("quotation_items")
      .upsert(itemRows, { onConflict: "id" })
      .select("id");
    if (error) throw error;
    if (savedItems?.length !== itemRows.length) {
      throw new Error("Not all quotation items were saved.");
    }
  }

  const retainedIds = new Set(
    itemRows.filter((item) => item.id !== undefined).map((item) => item.id),
  );
  const removedIds = (existingItems || [])
    .map((item) => item.id)
    .filter((itemId) => !retainedIds.has(itemId));

  if (removedIds.length > 0) {
    const { data: deletedItems, error } = await supabase
      .from("quotation_items")
      .delete()
      .eq("quotation_id", quotationId)
      .in("id", removedIds)
      .select("id");
    if (error) throw error;
    if (deletedItems?.length !== removedIds.length) {
      throw new Error("Not all removed quotation items could be deleted.");
    }
  }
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