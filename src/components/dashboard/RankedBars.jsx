import { formatRupees, formatRupeesShort } from "../../lib/dashboardStats";
import styles from "./Dashboard.module.css";

export default function RankedBars({
  title,
  note,
  rows,
  limit = 6,
  withInitial = false,
}) {
  const shown = rows.slice(0, limit);
  const rest = rows.slice(limit);
  const highest = shown[0]?.value || 1;
  const total = rows.reduce((sum, row) => sum + row.value, 0) || 1;

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2>{title}</h2>
          <p>{note}</p>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className={styles.empty}>No quotations in this period.</p>
      ) : (
        <ol
          className={`${styles.ranked} ${withInitial ? styles.withInitial : ""}`}
        >
          {shown.map((row) => (
            <li key={row.name}>
              {withInitial && (
                <span className={styles.initial} aria-hidden="true">
                  {row.name.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <div className={styles.rankedText}>
                  <span className={styles.rankedName} title={row.name}>
                    {row.name}
                  </span>
                  <span
                    className={styles.rankedValue}
                    title={formatRupees(row.value)}
                  >
                    {formatRupeesShort(row.value)}
                  </span>
                </div>
                <div className={styles.track}>
                  <div style={{ width: `${(row.value / highest) * 100}%` }} />
                </div>
                <span className={styles.rankedNote}>
                  {row.count} quotation{row.count === 1 ? "" : "s"},{" "}
                  {Math.round((row.value / total) * 100)}% of value
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
      {rest.length > 0 && (
        <p className={styles.rest}>
          {rest.length} more, together{" "}
          {formatRupeesShort(rest.reduce((sum, row) => sum + row.value, 0))}
        </p>
      )}
    </section>
  );
}
