import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { Link } from "react-router-dom";
import { CheckCircle, Clock, FileText, IndianRupee } from "lucide-react";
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

export default function UserDashboard() {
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

  // ✅ 1. State for User Name
  const [userName, setUserName] = useState("User");

  useEffect(() => {
    async function loadStats() {
      try {
        // 1. Get Logged In User ID
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) return;

        // ✅ 2. Fetch User's Name from Employees Table
        const { data: employee } = await supabase
          .from("employees")
          .select("full_name")
          .eq("user_id", user.id)
          .single();

        if (employee) {
          setUserName(employee.full_name);
        }

        // 3. Fetch User's Quotations
        const { data, error } = await supabase
          .from("quotations")
          .select(
            "id, total_amount, status, quotation_number, quotation_date, is_latest, companies(company_name), created_at"
          )
          .eq("created_by", user.id) // 🔒 Filter by User
          .order("created_at", { ascending: false });

        if (error) throw error;

        // 4. Calculate Personal Stats
        const totalRevenue = data.reduce(
          (sum, q) =>
            sum + (q.status === "APPROVED" ? Number(q.total_amount) : 0),
          0
        );
        const totalQuotes = data.length;
        const approved = data.filter((q) => q.status === "APPROVED").length;
        const pending = data.filter(
          (q) => q.status === "DRAFT" || !q.status
        ).length;

        setStats({ totalRevenue, totalQuotes, approved, pending });
        setCharts(buildDashboard(data));
        setRecentQuotes(data.slice(0, 5)); // Top 5
      } catch (error) {
        console.error("Error loading user dashboard:", error);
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

  if (loading)
    return <DashboardLoading />;
  if (loadError)
    return (
      <LoadError what="the dashboard" message={loadError} onRetry={retry} />
    );
  if (!charts) return null;

  const period = `${charts.months[0].longLabel} to ${charts.thisMonth.longLabel}`;

  return (
    <div className={styles.page}>
      <DashboardHero title={`Welcome, ${userName}`}>
        <HeroAction to="/user/quotations/new">New quotation</HeroAction>
      </DashboardHero>

      <div className={styles.stats}>
        <StatCard
          label="My Quotations"
          value={stats.totalQuotes.toLocaleString("en-IN")}
          note={`${charts.thisMonth.count} this month`}
          icon={<FileText size={22} />}
          tone="navy"
        />
        <StatCard
          label="Pending / Draft"
          value={stats.pending.toLocaleString("en-IN")}
          note="waiting for approval"
          icon={<Clock size={22} />}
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
          label="My Revenue"
          value={formatRupeesShort(stats.totalRevenue)}
          note="approved quotations"
          icon={<IndianRupee size={22} />}
          tone="green"
        />
      </div>

      <div className={styles.columnsWide}>
        <MonthlyChart months={charts.months} />
        <RankedBars
          title="My top customers"
          note={`Value quoted, ${period}`}
          rows={charts.customers}
          limit={5}
        />
      </div>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <h2>Recent Activity</h2>
          <Link to="/user/quotations" className={styles.link}>
            View all
          </Link>
        </div>
        <div className={styles.tableScroll}>
          <table className={`${styles.table} ${styles.wide}`}>
            <thead>
              <tr>
                <th>Quote No</th>
                <th>Company</th>
                <th className={styles.number}>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentQuotes.map((q) => (
                <tr key={q.id}>
                  <td className={styles.nowrap}>
                    <Link
                      to={`/user/quotations/${q.id}`}
                      className={styles.strong}
                    >
                      {q.quotation_number}
                    </Link>
                  </td>
                  <td>{q.companies?.company_name || "Unknown"}</td>
                  <td
                    className={`${styles.number} ${styles.strong} ${styles.nowrap}`}
                  >
                    {formatRupees(Number(q.total_amount) || 0)}
                  </td>
                  <td>
                    <StatusBadge status={q.status} />
                  </td>
                </tr>
              ))}
              {recentQuotes.length === 0 && (
                <tr>
                  <td colSpan="4" className={styles.tableEmpty}>
                    You haven't created any quotations yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
