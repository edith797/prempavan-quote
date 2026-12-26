const MONTHS_SHOWN = 12;
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const monthKey = (year, month) => `${year}-${String(month + 1).padStart(2, "0")}`;

// Full amount with paise, for the lists.
export function formatAmount(amount) {
  return `₹${(Number(amount) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatRupees(amount) {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

// Short Indian form for tight spaces: ₹52.1K, ₹12.4L, ₹3.68Cr.
export function formatRupeesShort(amount) {
  const short = (value, unit) =>
    `₹${Number(value.toFixed(value < 10 ? 2 : 1))}${unit}`;
  if (amount >= 9_999_500) return short(amount / 1e7, "Cr");
  if (amount >= 99_950) return short(amount / 1e5, "L");
  if (amount >= 1000) return short(amount / 1000, "K");
  return `₹${Math.round(amount)}`;
}

// Round axis values from 0 up to at least `max`.
export function axisTicks(max) {
  if (!(max > 0)) return [0, 1];
  const rough = max / 4;
  const base = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find((n) => n * base >= rough) * base;
  return Array.from(
    { length: Math.ceil(max / step) + 1 },
    (_, index) => index * step,
  );
}

function rank(quotes, getName) {
  const totals = new Map();
  for (const quote of quotes) {
    const name = getName(quote);
    const total = totals.get(name) || { name, value: 0, count: 0 };
    total.value += Number(quote.total_amount) || 0;
    total.count += 1;
    totals.set(name, total);
  }
  return [...totals.values()].sort((a, b) => b.value - a.value);
}

// Figures for the dashboard charts. Quotations replaced by a revision are left
// out, so the same enquiry is not counted twice.
export function buildDashboard(quotes, today = new Date()) {
  const months = Array.from({ length: MONTHS_SHOWN }, (_, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth() - (MONTHS_SHOWN - 1) + index,
      1,
    );
    const name = MONTH_NAMES[date.getMonth()];
    return {
      key: monthKey(date.getFullYear(), date.getMonth()),
      label: name,
      longLabel: `${name} ${date.getFullYear()}`,
      value: 0,
      count: 0,
    };
  });
  const byKey = new Map(months.map((month) => [month.key, month]));

  const recent = quotes.filter((quote) => {
    const month = byKey.get(
      String(quote.quotation_date || quote.created_at || "").slice(0, 7),
    );
    if (!month || quote.is_latest === false) return false;
    month.value += Number(quote.total_amount) || 0;
    month.count += 1;
    return true;
  });

  // Skip the empty months from before the first quotation.
  const first = months.findIndex((month) => month.count > 0);
  const start = first < 0 ? MONTHS_SHOWN - 6 : Math.min(first, MONTHS_SHOWN - 6);

  return {
    months: months.slice(start),
    thisMonth: months[MONTHS_SHOWN - 1],
    customers: rank(
      recent,
      (quote) => quote.companies?.company_name || "Unknown Company",
    ),
    signatories: rank(
      recent,
      (quote) => quote.employees?.full_name || "Not set",
    ),
  };
}
