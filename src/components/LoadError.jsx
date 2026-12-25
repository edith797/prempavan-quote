export default function LoadError({ what, message, onRetry }) {
  return (
    <div
      role="alert"
      style={{
        margin: "24px auto",
        maxWidth: "560px",
        padding: "24px",
        textAlign: "center",
        background: "#fffef9",
        color: "#0f1a2e",
        border: "1px solid #d4c9b0",
        borderRadius: "6px",
        fontFamily: "'DM Sans', sans-serif",
        fontSize: "14px",
        lineHeight: 1.5,
      }}
    >
      <strong>Could not load {what}</strong>
      <p style={{ margin: "8px 0 16px" }}>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        style={{
          padding: "10px 24px",
          background: "#b49448",
          color: "#fff",
          border: "none",
          borderRadius: "3px",
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        Retry
      </button>
    </div>
  );
}
