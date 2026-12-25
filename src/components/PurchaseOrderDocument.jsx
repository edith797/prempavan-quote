import "../app/admin/PurchaseOrder.css";

const COLUMNS = [
  ["#", "3%", "center"],
  ["DRG. NO", "9%"],
  ["DESCRIPTION", "26%"],
  ["DELIVERY", "10%"],
  ["QUOTE", "7%", "center"],
  ["QTY", "4%", "center"],
  ["PRICE", "8%", "right"],
  ["DIS%", "5%", "center"],
  ["NET", "9%", "right"],
  ["CUSTOMER", "9%"],
  ["TOTAL", "10%", "right"],
];

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);

const formatDate = (date) => (date ? date.split("-").reverse().join("-") : "");

function Cell({ className = "", children }) {
  return (
    <td>
      <div className="cell-wrap">
        <div className={`print-val ${className}`}>{children}</div>
      </div>
    </td>
  );
}

// Read-only copy of the purchase order form's layout, for the backup download.
export default function PurchaseOrderDocument({ order, items, settings }) {
  const rows = items.map((item) => {
    const price = Number(item.price) || 0;
    const net = price - price * ((Number(item.discount_percent) || 0) / 100);
    return { ...item, net, total: net * (Number(item.quantity) || 0) };
  });
  const totalQuantity = rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
  const totalAmount = rows.reduce((sum, row) => sum + row.total, 0);
  const noBorder = { padding: 0, border: "none" };

  return (
    <div id="po-content" className="po-paper">
      <table
        className="master-print-table"
        style={{ width: "100%", borderCollapse: "collapse", border: "none" }}
      >
        <thead>
          <tr>
            <td style={noBorder}>
              <div className="po-header">
                <div className="po-logo-section">
                  <div className="po-logo-box">
                    {settings.company_logo_url && (
                      <img src={settings.company_logo_url} alt="Logo" />
                    )}
                  </div>
                  <div className="po-company-info">
                    <h1>{settings.company_name}</h1>
                    <p style={{ whiteSpace: "pre-wrap" }}>{settings.address}</p>
                    <p>
                      <strong>PH:</strong> {settings.phone} |{" "}
                      <strong>EMAIL:</strong> {settings.email}
                    </p>
                    <p>
                      <strong>GSTIN:</strong> {settings.gstin}
                    </p>
                  </div>
                </div>
                <div className="po-title-section">
                  <h2>
                    PURCHASE
                    <br />
                    ORDER
                  </h2>
                </div>
              </div>

              <div className="po-info-grid">
                <div>
                  <div className="po-section-title">VENDOR DETAILS</div>
                  <div className="po-vendor-name">{order.vendor_name}</div>
                  <div className="po-vendor-addr">{order.vendor_address}</div>
                </div>
                <div>
                  <div className="po-section-title">ORDER DETAILS</div>
                  <div className="po-detail-row">
                    <span className="po-label">PO NUMBER</span>
                    <span className="po-input bold mono">{order.po_number}</span>
                  </div>
                  <div className="po-detail-row">
                    <span className="po-label">DATE</span>
                    <span className="po-input">{formatDate(order.po_date)}</span>
                  </div>
                  <div className="po-detail-row">
                    <span className="po-label">CONTACT</span>
                    <span className="po-input">{order.contact_person}</span>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={noBorder}>
              <div className="po-table-container">
                <table className="po-table">
                  <thead>
                    <tr>
                      {COLUMNS.map(([label, width, textAlign]) => (
                        <th key={label} style={{ width, textAlign }}>
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={row.id} className="po-item-row">
                        <td style={{ textAlign: "center" }}>{index + 1}</td>
                        <Cell className="break-text">{row.drg_no}</Cell>
                        <Cell className="desc">{row.description}</Cell>
                        <Cell className="italic nowrap">{row.delivery_date}</Cell>
                        <Cell className="center break-text">{row.quotation_ref}</Cell>
                        <Cell className="center nowrap">{row.quantity}</Cell>
                        <Cell className="right nowrap">{row.price || ""}</Cell>
                        <Cell className="center nowrap">{row.discount_percent || ""}</Cell>
                        <td className="right">{row.net ? formatCurrency(row.net) : ""}</td>
                        <Cell className="nowrap">{row.customer_ref}</Cell>
                        <td className="right bold">
                          {row.total ? formatCurrency(row.total) : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <div className="po-footer">
        <div className="po-sign-section">
          <div className="po-sign-box">
            <p>Authorized Signatory</p>
            <div className="po-sign-name">R NITHYA</div>
          </div>
        </div>
        <div className="po-totals-box">
          <div>
            <div className="po-total-row">
              <span className="po-total-label">Total Qty</span>
              <span className="po-total-value">{totalQuantity.toFixed(2)}</span>
            </div>
            <div className="po-total-row po-grand-total">
              <span className="po-total-label">Total Amount</span>
              <span className="po-total-value">{formatCurrency(totalAmount)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
