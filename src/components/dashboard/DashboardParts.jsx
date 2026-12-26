import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import Curves from "../Curves";
import styles from "./Dashboard.module.css";

export function DashboardHero({ title, children }) {
  return (
    <header className={styles.hero}>
      <Curves className={styles.heroCurves} />
      <div className={styles.heroTop}>
        <div>
          <h1>{title}</h1>
          <p>
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <div className={styles.heroActions}>{children}</div>
      </div>
    </header>
  );
}

export function HeroAction({ to, secondary, children }) {
  return (
    <Link
      to={to}
      className={`${styles.heroAction} ${secondary ? styles.heroSecondary : ""}`}
    >
      <Plus size={18} /> {children}
    </Link>
  );
}

// Grey outline of the page, shown until the figures arrive.
export function DashboardLoading() {
  return (
    <div className={styles.page} role="status">
      <span className={styles.srOnly}>Loading dashboard...</span>
      <div className={`${styles.hero} ${styles.heroLoading}`} />
      <div className={styles.stats}>
        {[1, 2, 3, 4].map((card) => (
          <div key={card} className={`${styles.stat} ${styles.placeholder}`} />
        ))}
      </div>
      <div className={styles.columnsWide}>
        <div className={`${styles.panel} ${styles.placeholder}`} />
        <div className={`${styles.panel} ${styles.placeholder}`} />
      </div>
    </div>
  );
}

export function StatCard({ label, value, note, icon, tone }) {
  return (
    <div className={styles.stat}>
      <div className={`${styles.statIcon} ${styles[tone]}`}>{icon}</div>
      <div>
        <span className={styles.statLabel}>{label}</span>
        <strong className={styles.statValue}>{value}</strong>
        <span className={styles.statNote}>{note}</span>
      </div>
    </div>
  );
}

const STATUSES = ["APPROVED", "DRAFT", "REJECTED"];

export function StatusBadge({ status }) {
  const name = STATUSES.includes(status) ? status : "DRAFT";
  return (
    <span className={`${styles.badge} ${styles[name]}`}>
      {status || "DRAFT"}
    </span>
  );
}
