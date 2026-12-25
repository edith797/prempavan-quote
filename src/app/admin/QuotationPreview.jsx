import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import { loadPdfTool } from "../../lib/loadPdfTool";
import { quotationPdf } from "../../lib/documentPdf";
import QuotationDocument from "../../components/QuotationDocument";
import "./QuotationPreview.css";

export default function QuotationPreview({
  draftData,
  onConfirmSave,
  onCancelPreview,
  saving = false,
}) {
  const { id } = useParams();
  const navigate = useNavigate();

  const isPreviewMode = Boolean(draftData);

  const [quotation, setQuotation] = useState(null);
  const [items, setItems] = useState([]);
  const [company, setCompany] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [signatory, setSignatory] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        setLoading(true);
        setLoadError("");

        const { data: s, error: settingsError } = await supabase
          .from("system_settings")
          .select("*")
          .maybeSingle();
        if (settingsError) throw settingsError;

        const loadedSettings =
          s || {
            company_name: "PREMPAVAN ENGINEERS INDIA PVT LTD",
            address: "Address",
            phone: "",
            email: "",
          };
        if (isMounted) setSettings(loadedSettings);

        if (isPreviewMode) {
          if (isMounted) {
            setQuotation(draftData.quotation);
            setItems(Array.isArray(draftData.items) ? draftData.items : []);
          }

          const { data: c, error: companyError } = await supabase
            .from("companies")
            .select("*")
            .eq("id", draftData.quotation.company_id)
            .single();
          if (companyError) throw companyError;
          if (isMounted) setCompany(c);

          if (draftData.quotation.authorised_signatory_id) {
            const { data: employee, error: employeeError } = await supabase
              .from("employees")
              .select("full_name")
              .eq("id", draftData.quotation.authorised_signatory_id)
              .maybeSingle();
            if (employeeError) throw employeeError;

            if (isMounted) setSignatory(employee);
          }
        } else if (id) {
          const { data: q, error: qErr } = await supabase
            .from("quotations")
            .select("*")
            .eq("id", id)
            .single();

          if (qErr) throw qErr;
          if (isMounted) setQuotation(q);

          const { data: c, error: companyError } = await supabase
            .from("companies")
            .select("*")
            .eq("id", q.company_id)
            .single();
          if (companyError) throw companyError;
          if (isMounted) setCompany(c);

          if (q.authorised_signatory_id) {
            const { data: employee, error: employeeError } = await supabase
              .from("employees")
              .select("full_name")
              .eq("id", q.authorised_signatory_id)
              .maybeSingle();
            if (employeeError) throw employeeError;

            if (isMounted) setSignatory(employee);
          }

          const { data: qi, error: itemsError } = await supabase
            .from("quotation_items")
            .select("*")
            .eq("quotation_id", id);
          if (itemsError) throw itemsError;

          if (isMounted) setItems(qi || []);
        }
      } catch (err) {
        console.error(err);
        if (isMounted) {
          setLoadError(
            err?.message || "An unexpected error occurred.",
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [id, draftData, isPreviewMode]);

  async function downloadPDF() {
    let html2pdf;
    try {
      html2pdf = await loadPdfTool();
    } catch (error) {
      alert(error.message);
      return;
    }
    const element = document.getElementById("quotation-container-full");
    const pagesList = element.querySelectorAll(".a4-page");

    const fontLink = document.createElement("link");
    fontLink.rel = "stylesheet";
    fontLink.href =
      "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;900&family=DM+Sans:wght@300;400;500;600;700&display=swap";
    element.prepend(fontLink);

    pagesList.forEach((p) => {
      p.style.marginBottom = "0px";
      p.style.boxShadow = "none";
      p.style.border = "none";
    });

    quotationPdf(html2pdf, element, `${quotation?.quotation_number || "Quote"}.pdf`)
      .save()
      .then(() => {
        pagesList.forEach((p) => {
          p.style.marginBottom = "";
          p.style.boxShadow = "";
          p.style.border = "";
        });
        fontLink.remove();
      });
  }

  function handleGoBack() {
    if (window.location.pathname.includes("/user/")) {
      navigate("/user/quotations");
    } else {
      navigate("/admin/quotations");
    }
  }

  function renderMessageState(message, isError = false) {
    return (
      <div className={`quotation-body ${isPreviewMode ? "preview-mode" : ""}`}>
        <div className="action-bar">
          <button
            className="btn btn-back"
            onClick={isPreviewMode ? onCancelPreview : handleGoBack}
          >
            {isPreviewMode ? "✎ Go Back & Edit" : "← Back"}
          </button>
        </div>
        <div
          className={`preview-message${isError ? " preview-message-error" : ""}`}
          role={isError ? "alert" : "status"}
        >
          {message}
        </div>
      </div>
    );
  }

  if (loading) return <div className="loading-screen">Loading...</div>;
  if (loadError) return renderMessageState(`Unable to load quotation: ${loadError}`, true);
  if (!quotation) return renderMessageState("Quotation data was not found.", true);
  if (items.length === 0) {
    return renderMessageState(
      "This quotation has no saved line items. Go back, add at least one item, and save it again.",
    );
  }

  return (
    <div className={`quotation-body ${isPreviewMode ? "preview-mode" : ""}`}>
      <div className="action-bar">
        {isPreviewMode ? (
          <>
            <button
              className="btn btn-back"
              onClick={(e) => {
                e.preventDefault();
                onCancelPreview();
              }}
            >
              ✎ Go Back & Edit
            </button>
            <div style={{ fontWeight: "bold", color: "#B45309" }}>
              👀 PREVIEW MODE
            </div>
            <button
              className="btn"
              onClick={onConfirmSave}
              disabled={saving}
              style={{ backgroundColor: "#10B981" }}
            >
              {saving ? "Saving..." : "✓ Confirm & Save"}
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-back" onClick={handleGoBack}>
              ← Back
            </button>
            <button className="btn" onClick={downloadPDF}>
              Download PDF
            </button>
          </>
        )}
      </div>

      <QuotationDocument
        quotation={quotation}
        items={items}
        company={company}
        settings={settings}
        signatory={signatory}
      />
    </div>
  );
}
