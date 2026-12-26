import { useState } from "react";
import {
  axisTicks,
  formatRupees,
  formatRupeesShort,
} from "../../lib/dashboardStats";
import styles from "./Dashboard.module.css";

const VIEWS = {
  value: {
    button: "Value",
    short: formatRupeesShort,
    ticks: (max) => axisTicks(max),
  },
  count: {
    button: "Number",
    short: String,
    // Quotations are whole, so small counts must not get ticks like 0.5.
    ticks: (max) => axisTicks(Math.max(max, 4)),
  },
};

export default function MonthlyChart({ months }) {
  const [view, setView] = useState("value");
  const [asTable, setAsTable] = useState(false);
  const [active, setActive] = useState(null);

  const { short, ticks: getTicks } = VIEWS[view];
  const highest = Math.max(...months.map((month) => month[view]));
  const ticks = getTicks(highest);
  const top = ticks[ticks.length - 1];
  const last = months.length - 1;
  const highestIndex = months.findIndex((month) => month[view] === highest);

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2>Quotations by month</h2>
          <p>
            {view === "value" ? "Total value quoted" : "Number of quotations"},{" "}
            {months[0].longLabel} to {months[last].longLabel}
          </p>
        </div>
        <div className={styles.controls}>
          <div className={styles.toggle}>
            {Object.entries(VIEWS).map(([key, { button }]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => setView(key)}
              >
                {button}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={styles.textButton}
            aria-pressed={asTable}
            onClick={() => setAsTable(!asTable)}
          >
            {asTable ? "Show chart" : "Show table"}
          </button>
        </div>
      </div>

      {asTable ? (
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Month</th>
                <th className={styles.number}>Quotations</th>
                <th className={styles.number}>Value</th>
              </tr>
            </thead>
            <tbody>
              {months.map((month) => (
                <tr key={month.key}>
                  <td>{month.longLabel}</td>
                  <td className={styles.number}>{month.count}</td>
                  <td className={styles.number}>{formatRupees(month.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.chart}>
          <div className={styles.gridlines} aria-hidden="true">
            {ticks.map((tick) => (
              <div key={tick} style={{ bottom: `${(tick / top) * 100}%` }}>
                <span>{short(tick)}</span>
              </div>
            ))}
          </div>
          <div className={styles.columns}>
            {months.map((month, index) => {
              const height = (month[view] / top) * 100;
              const labelled =
                month[view] > 0 && (index === highestIndex || index === last);
              return (
                <div
                  key={month.key}
                  className={styles.column}
                  role="img"
                  tabIndex={0}
                  aria-label={`${month.longLabel}: ${formatRupees(month.value)}, ${month.count} quotations`}
                  onPointerEnter={() => setActive(index)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                >
                  <div
                    className={`${styles.bar} ${height > 65 ? styles.tall : ""}`}
                    style={{ height: `${height}%` }}
                  >
                    {labelled && active !== index && (
                      <span className={styles.barLabel}>
                        {short(month[view])}
                      </span>
                    )}
                    {active === index && (
                      <div
                        className={`${styles.tooltip} ${
                          index < 2
                            ? styles.tooltipLeft
                            : index > last - 2
                              ? styles.tooltipRight
                              : ""
                        }`}
                      >
                        <strong>{formatRupees(month.value)}</strong>
                        <span>
                          {month.count} quotation{month.count === 1 ? "" : "s"}
                        </span>
                        <span>
                          {month.longLabel}
                          {index === last && " so far"}
                        </span>
                      </div>
                    )}
                  </div>
                  <span className={styles.monthLabel}>{month.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
