import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle, FileText, IndianRupee } from "lucide-react";
import LoadError from "../../components/LoadError";
import {
  DashboardHero,
  DashboardLoading,
  HeroAction,
  StatCard,
  StatusBadge,
} from "../../components/dashboard/DashboardParts";
import MonthlyChart from "../../components/dashboard/MonthlyChart";
import RankedBars from "../../components/dashboard/RankedBars";
import styles from "../../components/dashboard/Dashboard.module.css";
import {
  buildDashboard,
  formatRupees,
  formatRupeesShort,
} from "../../lib/dashboardStats";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalQuotes: 0,
    approved: 0,
    pending: 0,
  });
  const [charts, setCharts] = useState(null);
  const [recentQuotes, setRecentQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    async function loadStats() {
      try {
        // ✅ FETCH DATA WITH JOINS
        // We fetch quotations and ask Supabase to join 'companies' and 'employees' automatically.
        const { data: quotes, error } = await supabase.from("quotations")
          .select(`
            id, 
            quotation_number,
            quotation_date,
            is_latest,
            total_amount, 
            status, 
            created_at, 
            company_id,
            companies ( company_name ), 
            employees ( full_name )
          `);

        if (error) throw error;

        if (quotes) {
          // 1. Compute Basic Stats
          const totalRevenue = quotes.reduce(
            (sum, q) =>
              sum + (q.status === "APPROVED" ? Number(q.total_amount) : 0),
            0
          );
          const totalQuotes = quotes.length;
          const approved = quotes.filter((q) => q.status === "APPROVED").length;
          const pending = quotes.filter(
            (q) => q.status === "DRAFT" || !q.status
          ).length;

          setStats({ totalRevenue, totalQuotes, approved, pending });
          setCharts(buildDashboard(quotes));

          // 2. Format Recent Quotations (Top 5 Recent)
          const recent = quotes
            .map((q) => ({
              id: q.id,
              number: q.quotation_number,
              // ✅ Access nested data safely (using ?. to prevent crashes)
              companyName: q.companies?.company_name || "Unknown Company",
              signatory: q.employees?.full_name || "Not set",
              amount: Number(q.total_amount) || 0,
              status: q.status || "DRAFT",
              createdAt: q.created_at,
            }))
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) // Sort Newest First
            .slice(0, 5); // Take only top 5

          setRecentQuotes(recent);
        }
      } catch (error) {
        console.error("Dashboard error:", error);
        setLoadError(error.message);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, [reloadKey]);

  const retry = () => {
    setLoading(true);
    setLoadError("");
    setReloadKey((key) => key + 1);
  };

  if (loading) return <DashboardLoading />;
  if (loadError)
    return (
      <LoadError what="the dashboard" message={loadError} onRetry={retry} />
    );
  if (!charts) return null;

  const period = `${charts.months[0].longLabel} to ${charts.thisMonth.longLabel}`;

  return (
    <div className={styles.page}>
      <DashboardHero title="Admin Dashboard">
        <HeroAction to="/admin/purchase-order/create" secondary>
          New purchase order
        </HeroAction>
        <HeroAction to="/admin/quotations/new">New quotation</HeroAction>
      </DashboardHero>

      <div className={styles.stats}>
        <StatCard
          label="Quotations this month"
          value={charts.thisMonth.count.toLocaleString("en-IN")}
          note={`worth ${formatRupeesShort(charts.thisMonth.value)}`}
          icon={<CalendarDays size={22} />}
          tone="navy"
        />
        <StatCard
          label="Total Quotations"
          value={stats.totalQuotes.toLocaleString("en-IN")}
          note={`${stats.pending} in draft`}
          icon={<FileText size={22} />}
          tone="amber"
        />
        <StatCard
          label="Approved"
          value={stats.approved.toLocaleString("en-IN")}
          note={`of ${stats.totalQuotes} quotations`}
          icon={<CheckCircle size={22} />}
          tone="green"
        />
        <StatCard
          label="Total Revenue"
          value={formatRupeesShort(stats.totalRevenue)}
          note="approved quotations"
          icon={<IndianRupee size={22} />}
          tone="green"
        />
      </div>

      <div className={styles.columnsWide}>
        <MonthlyChart months={charts.months} />
        <RankedBars
          title="By signatory"
          note={`Value quoted, ${period}`}
          rows={charts.signatories}
          withInitial
        />
      </div>

      <div className={styles.columnsWide}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2>Recent Quotations</h2>
            <Link to="/admin/quotations" className={styles.link}>
              View all
            </Link>
          </div>
          <div className={styles.tableScroll}>
            <table className={`${styles.table} ${styles.wide}`}>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Signatory</th>
                  <th className={styles.number}>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentQuotes.length > 0 ? (
                  recentQuotes.map((q) => (
                    <tr key={q.id}>
                      <td>
                        <Link
                          to={`/admin/quotations/${q.id}`}
                          className={styles.strong}
                        >
                          {q.companyName}
                        </Link>
                        <br />
                        <span className={styles.rankedNote}>{q.number}</span>
                      </td>
                      <td className={styles.nowrap}>{q.signatory}</td>
                      <td
                        className={`${styles.number} ${styles.strong} ${styles.nowrap}`}
                      >
                        {formatRupees(q.amount)}
                      </td>
                      <td>
                        <StatusBadge status={q.status} />
                      </td>
                      <td className={`${styles.muted} ${styles.nowrap}`}>
                        {/* Formats date as DD/MM/YYYY */}
                        {new Date(q.createdAt).toLocaleDateString("en-IN")}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className={styles.tableEmpty}>
                      No quotations found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <RankedBars
          title="Top customers"
          note={`Value quoted, ${period}`}
          rows={charts.customers}
          limit={5}
        />
      </div>
    </div>
  );
}
