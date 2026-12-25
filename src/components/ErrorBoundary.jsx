import { Component } from "react";

// Without this, an error while drawing any page blanks the whole app.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Page crashed:", error, info.componentStack);
  }

  componentDidUpdate(previous) {
    // Moving to another page clears the error.
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        style={{
          margin: "48px auto",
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
        <strong>This page ran into a problem</strong>
        <p style={{ margin: "8px 0 16px" }}>
          Reload the page to try again. If it keeps happening, report this
          message: {this.state.error?.message || "Unknown error"}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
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
          Reload
        </button>
      </div>
    );
  }
}
