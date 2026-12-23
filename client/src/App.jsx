import { useCallback, useEffect, useState } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Performance from "./pages/Performance";
import HowItWorks from "./pages/HowItWorks";
import useDrivers from "./useDrivers";
import { fetchHealth, fetchIndexStats } from "./config/api";
import "./App.css";

function getPageFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, "").toLowerCase();
  if (hash === "performance") return "performance";
  if (hash === "how-it-works" || hash === "howitworks") return "how-it-works";
  return "dashboard";
}

function App() {
  const [activePage, setActivePage] = useState(getPageFromHash);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [indexStats, setIndexStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Shared state across Dashboard and Performance pages.
  const [latestSummary, setLatestSummary] = useState(null);
  const [latestComparison, setLatestComparison] = useState(null);
  const [latestPickup, setLatestPickup] = useState(null);
  const [latestK, setLatestK] = useState(10);

  const { drivers, loading: driversLoading, error: driversError } = useDrivers();

  const navigate = useCallback((pageId) => {
    setActivePage(pageId);
    const targetHash = pageId === "dashboard" ? "#/" : `#/${pageId}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, "", targetHash);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    function handleHashChange() {
      setActivePage(getPageFromHash());
    }

    window.addEventListener("hashchange", handleHashChange);
    window.addEventListener("popstate", handleHashChange);
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
      window.removeEventListener("popstate", handleHashChange);
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadMeta() {
      try {
        await fetchHealth();
        if (active) setBackendStatus("online");
      } catch {
        if (active) setBackendStatus("offline");
      }

      try {
        const stats = await fetchIndexStats();
        if (active) setIndexStats(stats);
      } catch {
        // Keep null if unavailable; dashboard falls back gracefully.
      } finally {
        if (active) setStatsLoading(false);
      }
    }

    loadMeta();
    return () => {
      active = false;
    };
  }, []);

  const handleSearchSummary = useCallback((summary) => {
    setLatestSummary(summary);
    if (summary?.pickup) setLatestPickup(summary.pickup);
    if (summary?.k != null) setLatestK(summary.k);
  }, []);

  const handleComparisonReady = useCallback((data, pickup, k) => {
    setLatestComparison(data);
    if (pickup) setLatestPickup(pickup);
    if (k != null) setLatestK(k);
  }, []);

  return (
    <div className="app-shell">
      <Navbar
        activePage={activePage}
        onNavigate={navigate}
        backendStatus={backendStatus}
      />

      <main className="main-content">
        {activePage === "dashboard" && (
          <Home
            drivers={drivers}
            loading={driversLoading}
            error={driversError}
            indexStats={indexStats}
            statsLoading={statsLoading}
            latestSummary={latestSummary}
            latestComparison={latestComparison}
            onSearchSummary={handleSearchSummary}
            onComparisonReady={handleComparisonReady}
            onNavigate={navigate}
          />
        )}

        {activePage === "performance" && (
          <Performance
            latestComparison={latestComparison}
            latestPickup={latestPickup}
            latestK={latestK}
            onComparisonReady={handleComparisonReady}
          />
        )}

        {activePage === "how-it-works" && (
          <HowItWorks onNavigate={navigate} />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}

export default App;
