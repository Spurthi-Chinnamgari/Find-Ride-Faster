import { useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  Menu,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: Compass },
  { id: "performance", label: "Performance", icon: BarChart3 },
  { id: "how-it-works", label: "How It Works", icon: BookOpen },
];

function Navbar({ activePage, onNavigate, backendStatus }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleSelect(pageId) {
    onNavigate(pageId);
    setMobileOpen(false);
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button
          type="button"
          className="brand"
          onClick={() => handleSelect("dashboard")}
          aria-label="Go to FindRideFaster dashboard"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
              <path
                d="M12 2.5L20 7.1V16.9L12 21.5L4 16.9V7.1L12 2.5Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M9.5 16L13.5 8L15 11.2H11.2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand-text">
            <strong>FindRideFaster</strong>
            <small>H3 Spatial Dispatch</small>
          </span>
        </button>

        <nav className="nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                type="button"
                className={`nav-link ${isActive ? "active" : ""}`}
                onClick={() => handleSelect(id)}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="navbar-right">
          <div
            className={`status-pill status-${backendStatus}`}
            title={
              backendStatus === "online"
                ? "Connected to FindRideFaster API"
                : backendStatus === "offline"
                  ? "Unable to reach backend API"
                  : "Checking backend status"
            }
          >
            <span className="status-dot" aria-hidden="true" />
            <Activity size={13} aria-hidden="true" />
            <span>
              {backendStatus === "online"
                ? "API Live"
                : backendStatus === "offline"
                  ? "API Offline"
                  : "Connecting"}
            </span>
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                type="button"
                className={`mobile-nav-link ${isActive ? "active" : ""}`}
                onClick={() => handleSelect(id)}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}

export default Navbar;
