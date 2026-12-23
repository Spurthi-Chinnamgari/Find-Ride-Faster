import { API_BASE_URL } from "../config/api";

function Footer({ onNavigate }) {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <strong>FindRideFaster</strong>
          <span>H3 hexagonal spatial indexing vs brute-force search · Hyderabad</span>
        </div>

        <div className="footer-links">
          <button type="button" onClick={() => onNavigate("dashboard")}>
            Dashboard
          </button>
          <button type="button" onClick={() => onNavigate("performance")}>
            Performance
          </button>
          <button type="button" onClick={() => onNavigate("how-it-works")}>
            How It Works
          </button>
        </div>

        <div className="footer-meta">
          <span className="endpoint-chip" title={`Configured API URL: ${API_BASE_URL}`}>
            {API_BASE_URL.replace(/^https?:\/\//, "")}
          </span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
