import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import ErrorBoundary from "../../components/ErrorBoundary";
import Sidebar from "../../components/Sidebar";
import "./AdminLayout.css"; // ✅ Import the CSS file

export default function AdminLayout() {
  const [isOpen, setIsOpen] = useState(true);
  const { pathname } = useLocation();

  return (
    <div className="admin-layout">
      {/* Sidebar Wrapper 
          - Desktop: Takes up 240px or 70px
          - Mobile: Takes up 0px (Handled by CSS)
      */}
      <div className={`sidebar-wrapper ${isOpen ? "open" : "closed"}`}>
        <Sidebar isOpen={isOpen} toggle={() => setIsOpen(!isOpen)} />
      </div>

      {/* Main Content */}
      <main className="main-content">
        <ErrorBoundary resetKey={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}
