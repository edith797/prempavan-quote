import "../app/admin/QuotationPreview.css";

// ✅ Reduced to 9 items to allow room for multiline text
const ITEMS_PER_PAGE = 9;

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "decimal",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

// The printed quotation, used by the preview page and the backup download.
export default function QuotationDocument({
  quotation,
  items,
  company,
  settings,
  signatory,
  itemsPerPage = ITEMS_PER_PAGE,
}) {
  const pages = [];
  for (let i = 0; i < items.length; i += itemsPerPage) {
    pages.push(items.slice(i, i + itemsPerPage));
  }

  return (
    <div id="quotation-container-full">
      {pages.map((pageItems, pageIndex) => {
        const isLastPage = pageIndex === pages.length - 1;
        const isFirstPage = pageIndex === 0;

        return (
          <div className="a4-page" key={pageIndex}>
            <div className="a4-watermark">
              <img src="/company-logo.png" alt="" />
            </div>

            {/* --- HEADER --- */}
            <header className="page-header">
              <h2 className="doc-title">QUOTATION</h2>
              <div className="header-content">
                <div className="logo-box">
                  {settings.company_logo_url ? (
                    <img src={settings.company_logo_url} alt="Logo" />
                  ) : (
                    <span className="no-logo">LOGO</span>
                  )}
                </div>
                <div className="company-info-box">
                  <h1 className="company-title">
                    {settings.company_name ||
                      "PREMPAVAN ENGINEERS INDIA PVT LTD"}
                  </h1>
                  <p className="company-address">
                    {settings.company_address || settings.address}
                  </p>
                  <p className="company-contact">
                    Phone: {settings.phone} | Email: {settings.email}
                  </p>
                </div>
              </div>

              <div className="header-divider"></div>

              {isFirstPage && (
                <div className="meta-grid">
                  <div className="bill-to-col">
                    <strong>BILL TO</strong>
                    <span className="client-name">
                      {company?.company_name}
                    </span>
                    <span className="client-addr">{company?.address}</span>
                    {quotation.attn_person_name && (
                      <div>Attn: {quotation.attn_person_name}</div>
                    )}
                  </div>

                  <div className="quote-data-col">
                    <div className="q-row">
                      <span className="q-lbl">Quotation No:</span>
                      <span
                        className="q-val bold"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          wordBreak: "break-all",
                        }}
                      >
                        {quotation.quotation_number}
                        {quotation.revision_no > 0 && (
                          <span
                            style={{
                              marginLeft: "8px",
                              border: "1px solid #000",
                              padding: "1px 4px",
                              fontSize: "9px",
                              fontWeight: "900",
                              borderRadius: "2px",
                              display: "inline-block",
                              lineHeight: "1",
                              color: "#000",
                            }}
                          >
                            REV
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="q-row">
                      <span className="q-lbl">Date:</span>
                      <span className="q-val">
                        {new Date(
                          quotation.quotation_date,
                        ).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <div className="q-row">
                      <span className="q-lbl">Valid For:</span>
                      <span className="q-val">{quotation.valid_for}</span>
                    </div>
                    <div className="q-row">
                      <span className="q-lbl">Mode of Enquiry:</span>
                      <span className="q-val">
                        {quotation.mode_of_enquiry || "-"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </header>

            {/* --- TABLE --- */}
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: "6%" }}>S.NO</th>
                    <th style={{ width: "12%" }}>CODE</th>
                    <th style={{ width: "38%" }}>DESCRIPTION</th>
                    <th style={{ width: "12%" }}>RATE</th>
                    <th style={{ width: "8%" }}>QTY</th>
                    <th style={{ width: "10%" }}>DISC%</th>
                    <th style={{ width: "14%" }}>AMOUNT</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ textAlign: "center" }}>
                        {pageIndex * itemsPerPage + idx + 1}
                      </td>
                      <td>{item.item_code || "-"}</td>
                      <td className="desc-cell">{item.description}</td>
                      <td className="right">{formatCurrency(item.rate)}</td>
                      <td className="center">{item.quantity}</td>
                      <td className="center">
                        {item.discount > 0 ? item.discount : "-"}
                      </td>
                      <td className="right bold">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* --- FOOTER --- */}
            {isLastPage ? (
              <div className="footer-wrapper">
                <div className="summary-split">
                  <div className="terms-left">
                    <h4>PAYMENT INSTRUCTION</h4>
                    <ul>
                      <li>
                        <strong>DELIVERY:</strong> {quotation.delivery_time}
                      </li>
                      <li>
                        <strong>PAYMENT:</strong> {quotation.payment_terms}
                      </li>
                      <li>
                        <strong>VALIDITY:</strong> {quotation.valid_for}
                      </li>
                    </ul>
                  </div>

                  <div className="totals-right">
                    <div className="t-row">
                      <span>Subtotal:</span>
                      <span>{formatCurrency(quotation.subtotal)}</span>
                    </div>
                    {quotation.igst_amount > 0 ? (
                      <div className="t-row">
                        <span>IGST (18%):</span>
                        <span>{formatCurrency(quotation.igst_amount)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="t-row">
                          <span>CGST (9%):</span>
                          <span>{formatCurrency(quotation.cgst_amount)}</span>
                        </div>
                        <div className="t-row">
                          <span>SGST (9%):</span>
                          <span>{formatCurrency(quotation.sgst_amount)}</span>
                        </div>
                      </>
                    )}
                    <div className="t-row total">
                      <span>Total:</span>
                      <span>{formatCurrency(quotation.total_amount)}</span>
                    </div>
                  </div>
                </div>

                <div className="notes-sig-split">
                  <div className="notes-col">
                    <strong>Notes:</strong>
                    <br />
                    {quotation.notes ||
                      "THANK YOU FOR BEING OUR PRIVILEGED CUSTOMER"}
                  </div>
                  <div className="sig-col">
                    <div className="for-text">
                      For {settings.company_name}
                    </div>
                    <div className="sig-gap"></div>
                    <div className="auth-name">
                      {signatory?.full_name || "Authorised Signatory"}
                    </div>
                  </div>
                </div>

                <div className="dealers-footer">
                  <h4>AUTHORIZED DISTRIBUTORS:</h4>
                  <div className="logos-line">
                    <img
                      src="/logos/brand3.png"
                      alt="Brand1"
                      onError={(e) => (e.target.style.display = "none")}
                    />
                    <img
                      src="/logos/brand2.png"
                      alt="Brand2"
                      onError={(e) => (e.target.style.display = "none")}
                    />
                    <img
                      src="/logos/brand6.png"
                      alt="Brand3"
                      onError={(e) => (e.target.style.display = "none")}
                    />
                    <img
                      src="/logos/brand4.png"
                      alt="Brand4"
                      onError={(e) => (e.target.style.display = "none")}
                    />
                    <img
                      src="/logos/brand5.png"
                      alt="Brand5"
                      onError={(e) => (e.target.style.display = "none")}
                    />
                  
                  </div>
                </div>
              </div>
            ) : (
              <div className="page-spacer">
                <p
                  style={{
                    fontSize: "10px",
                    textAlign: "right",
                    marginTop: "10px",
                    fontStyle: "italic",
                  }}
                >
                  ... Continued on next page
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
