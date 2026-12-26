import { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import {
  Plus,
  Search,
  Loader2,
  Building2,
  Calendar, // ✅ Added Calendar Icon for FY Filter
} from "lucide-react";
import { formatAmount } from "../../lib/dashboardStats";
import styles from "./AllQuotations.module.css";

// ✅ Helper to calculate Financial Year from a Date string
const getFinancialYear = (dateString) => {
  if (!dateString) return "Unknown";
  const date = new Date(dateString);
  const month = date.getMonth(); // 0 = Jan, 3 = Apr
  const year = date.getFullYear();

  if (month >= 3) {
    return `${year}-${year + 1}`; // April to December
  } else {
    return `${year - 1}-${year}`; // January to March
  }
};

export default function PurchaseOrderList() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCompany, setSelectedCompany] = useState("");

  // ✅ Added State for Financial Year Filter
  const [selectedFY, setSelectedFY] = useState("");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { data, error } = await supabase
        .from("purchase_orders")
        .select("*")
        .order("po_date", { ascending: false });
      if (error) throw error;
      setOrders(data || []);
    } catch (error) {
      console.error("Error loading purchase orders:", error);
      setOrders([]);
      setLoadError(
        error?.message ||
          "An unexpected error occurred while loading purchase orders.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const uniqueCompanies = [
    ...new Set(
      orders.map((o) => o.vendor_name || o.company_name).filter(Boolean),
    ),
  ].sort();

  // ✅ Extract unique Financial Years for the dropdown
  const uniqueFYs = useMemo(() => {
    // We use po_date to calculate the FY
    const fys = orders.map((o) => getFinancialYear(o.po_date)).filter(Boolean);
    return [...new Set(fys)].sort((a, b) => b.localeCompare(a)); // Descending order
  }, [orders]);

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      (o.vendor_name &&
        o.vendor_name.toLowerCase().includes(search.toLowerCase())) ||
      (o.company_name &&
        o.company_name.toLowerCase().includes(search.toLowerCase())) ||
      (o.po_number && o.po_number.toLowerCase().includes(search.toLowerCase()));

    const matchesCompany =
      !selectedCompany ||
      o.vendor_name === selectedCompany ||
      o.company_name === selectedCompany;

    // ✅ Check FY match
    const oFY = getFinancialYear(o.po_date);
    const matchesFY = selectedFY ? oFY === selectedFY : true;

    return matchesSearch && matchesCompany && matchesFY;
  });

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Purchase Orders</h1>
          <p className={styles.subtitle}>Manage procurement and suppliers</p>
        </div>

        <button
          onClick={() => navigate("/admin/purchase-order/create")}
          className={styles.createButton}
        >
          <Plus size={16} style={{ marginRight: "6px" }} /> Create New PO
        </button>
      </div>

      <div className={styles.actionsBar}>
        <div className={styles.searchWrapper}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search by vendor or PO number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
          />
        </div>

        {/* ✅ Financial Year Dropdown */}
        <div className={styles.filterWrapper}>
          <Calendar size={15} className={styles.filterIcon} />
          <select
            value={selectedFY}
            onChange={(e) => setSelectedFY(e.target.value)}
            className={styles.filterSelect}
            style={{ appearance: "none", cursor: "pointer" }}
          >
            <option value="">All FY</option>
            {uniqueFYs.map((fy) => (
              <option key={fy} value={fy}>
                FY {fy}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filterWrapper}>
          <Building2 size={15} className={styles.filterIcon} />
          <select
            value={selectedCompany}
            onChange={(e) => setSelectedCompany(e.target.value)}
            className={styles.filterSelect}
            style={{ appearance: "none", cursor: "pointer" }}
          >
            <option value="">All Companies</option>
            {uniqueCompanies.map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.tableContainer}>
        <table className={styles.table} style={{ minWidth: "680px" }}>
          <thead>
            <tr>
              <th className={styles.th}>PO Number</th>
              <th className={styles.th}>Date</th>
              <th className={styles.th}>Vendor</th>
              <th className={`${styles.th} ${styles.number}`}>Amount</th>
              <th className={`${styles.th} ${styles.center}`}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className={`${styles.td} ${styles.message}`}>
                  <Loader2
                    size={16}
                    style={{ marginRight: "8px", verticalAlign: "middle" }}
                    className="animate-spin"
                  />
                  Loading...
                </td>
              </tr>
            ) : loadError ? (
              <tr>
                <td
                  colSpan="5"
                  role="alert"
                  className={`${styles.td} ${styles.message}`}
                  style={{ color: "var(--danger)" }}
                >
                  <div style={{ marginBottom: "12px" }}>
                    Could not load purchase orders: {loadError}
                  </div>
                  <button
                    type="button"
                    onClick={fetchOrders}
                    className={styles.viewBtn}
                  >
                    Retry
                  </button>
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan="5" className={`${styles.td} ${styles.message}`}>
                  {orders.length === 0
                    ? "No purchase orders are visible. If you expect existing records, verify the Supabase project and purchase_orders read policy for your account."
                    : "No purchase orders match the selected filters."}
                </td>
              </tr>
            ) : (
              filteredOrders.map((po) => (
                <tr
                  key={po.id}
                  className={`${styles.tr} ${styles.plainRow}`}
                >
                  <td className={`${styles.td} ${styles.strong}`}>
                    {po.po_number}
                  </td>
                  <td className={styles.td}>
                    {new Date(po.po_date).toLocaleDateString("en-IN")}
                  </td>
                  <td className={styles.td}>
                    {po.vendor_name || po.company_name}
                  </td>
                  <td
                    className={`${styles.td} ${styles.number} ${styles.strong}`}
                  >
                    {formatAmount(po.total_amount)}
                  </td>
                  <td className={`${styles.td} ${styles.center}`}>
                    <button
                      className={styles.viewBtn}
                      onClick={() => navigate(`/admin/purchase-order/${po.id}`)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
