import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { countDocuments, fetchBackupData } from "../../lib/backupData";
import { createBackup } from "../../lib/createBackup";
import styles from "./BackupDownload.module.css";

const SECONDS_PER_PDF = 1;

// Local date as YYYY-MM-DD. toISOString() would give yesterday before 5:30 am.
function toInputDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function getPresets() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const range = (from, to) => ({ from: toInputDate(from), to: toInputDate(to) });
  return {
    Today: range(now, now),
    "This month": range(new Date(year, month, 1), new Date(year, month + 1, 0)),
    "Last month": range(new Date(year, month - 1, 1), new Date(year, month, 0)),
    "This financial year": range(
      new Date(month >= 3 ? year : year - 1, 3, 1),
      new Date(month >= 3 ? year + 1 : year, 2, 31),
    ),
    "All records": { from: "2000-01-01", to: "2099-12-31" },
  };
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function BackupDownload() {
  const [dates, setDates] = useState(() => getPresets()["This month"]);
  const [quotations, setQuotations] = useState(true);
  const [purchaseOrders, setPurchaseOrders] = useState(true);
  const [includePdfs, setIncludePdfs] = useState(true);
  const [counts, setCounts] = useState(null);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const cancelled = useRef(false);

  const { from, to } = dates;
  const datesValid = Boolean(from && to && from <= to);
  const running = progress !== null;

  useEffect(() => {
    if (!datesValid) return undefined;
    let active = true;
    Promise.all([
      countDocuments(supabase, "quotations", { from, to }),
      countDocuments(supabase, "purchaseOrders", { from, to }),
    ])
      .then(([q, po]) => active && setCounts({ from, to, quotations: q, purchaseOrders: po }))
      .catch((error) => {
        console.error("Could not count the records:", error);
        if (active) setResult({ isError: true, text: `Could not count the records: ${error.message}` });
      });
    return () => {
      active = false;
    };
  }, [from, to, datesValid]);

  // Leaving this page stops the download.
  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  useEffect(() => {
    if (!running) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  // Counts for previously chosen dates are ignored.
  const current = datesValid && counts?.from === from && counts?.to === to ? counts : null;
  const total = current
    ? (quotations ? current.quotations : 0) + (purchaseOrders ? current.purchaseOrders : 0)
    : 0;

  const changeDates = (next) => {
    setDates(next);
    setResult(null);
  };

  async function handleDownload() {
    cancelled.current = false;
    setResult(null);
    setProgress({ done: 0, total: 0 });
    try {
      const data = await fetchBackupData(supabase, { from, to, quotations, purchaseOrders });
      const backup = await createBackup(data, {
        includePdfs,
        label: `${from} to ${to}`,
        onProgress: setProgress,
        isCancelled: () => cancelled.current,
      });
      if (!backup) {
        setResult({ text: "Download cancelled. Nothing was saved." });
        return;
      }
      saveFile(backup.blob, `PremPavan-backup_${from}_to_${to}.zip`);
      const saved = `${plural(data.quotations.length, "quotation")} and ${plural(data.purchase_orders.length, "purchase order")}`;
      setResult(
        backup.problems.length > 0
          ? {
              isError: true,
              text: `The backup of ${saved} was saved, but ${plural(backup.problems.length, "PDF")} could not be created. Their details are in the Excel lists, and README.txt names them.`,
            }
          : { text: `Backup ready: ${saved}. Check your Downloads folder.` },
      );
    } catch (error) {
      console.error("Backup failed:", error);
      setResult({
        isError: true,
        text: `The backup could not be created, and nothing was saved. ${error?.message || error}`,
      });
    } finally {
      setProgress(null);
    }
  }

  const minutes = Math.ceil((total * SECONDS_PER_PDF) / 60);

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Backup Download</h1>
      <p className={styles.subtitle}>
        Save quotations and purchase orders to this computer as one ZIP file.
      </p>

      <div className={styles.card}>
        <fieldset className={styles.group} disabled={running}>
          <legend>Document date</legend>
          <div className={styles.row}>
            <label className={styles.field}>
              From
              <input
                type="date"
                value={from}
                onChange={(e) => changeDates({ from: e.target.value, to })}
              />
            </label>
            <label className={styles.field}>
              To
              <input
                type="date"
                value={to}
                onChange={(e) => changeDates({ from, to: e.target.value })}
              />
            </label>
          </div>
          <div className={`${styles.row} ${styles.presets}`}>
            {Object.entries(getPresets()).map(([name, range]) => (
              <button
                key={name}
                type="button"
                className={styles.secondary}
                onClick={() => changeDates(range)}
              >
                {name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.group} disabled={running}>
          <legend>Include</legend>
          <div className={styles.row}>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={quotations}
                onChange={(e) => setQuotations(e.target.checked)}
              />
              Quotations
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={purchaseOrders}
                onChange={(e) => setPurchaseOrders(e.target.checked)}
              />
              Purchase orders
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={includePdfs}
                onChange={(e) => setIncludePdfs(e.target.checked)}
              />
              PDF of each document
            </label>
          </div>
        </fieldset>

        {running ? (
          <div role="status">
            <progress
              className={styles.progress}
              value={progress.total ? progress.done : undefined}
              max={progress.total || undefined}
            />
            <p className={styles.summary}>
              {progress.total
                ? `Creating PDFs: ${progress.done} of ${progress.total}. `
                : "Reading records... "}
              Keep this tab open and in front until it finishes.
            </p>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => {
                cancelled.current = true;
              }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <>
            <p className={styles.summary}>
              {!datesValid
                ? "Choose a From date that is on or before the To date."
                : current
                  ? `Found ${plural(current.quotations, "quotation")} (including revisions) and ${plural(current.purchaseOrders, "purchase order")}.${
                      includePdfs && minutes > 1 ? ` This may take about ${minutes} minutes.` : ""
                    }`
                  : "Counting records..."}
            </p>
            <button
              type="button"
              className={styles.primary}
              disabled={total === 0}
              onClick={handleDownload}
            >
              <Download size={16} style={{ verticalAlign: "-3px", marginRight: 8 }} />
              Download backup
            </button>
          </>
        )}

        {result && (
          <p
            role={result.isError ? "alert" : "status"}
            className={`${styles.message} ${result.isError ? styles.error : ""}`}
          >
            {result.text}
          </p>
        )}
      </div>
    </div>
  );
}
