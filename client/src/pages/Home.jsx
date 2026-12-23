import {
  BarChart3,
  BookOpen,
  Car,
  Gauge,
  Hexagon,
  Layers,
} from "lucide-react";
import MetricCard from "../components/MetricCard";
import MapView from "../MapView";
import { formatNumber } from "../config/api";

function Home({
  drivers,
  loading,
  error,
  indexStats,
  statsLoading,
  latestSummary,
  latestComparison,
  onSearchSummary,
  onComparisonReady,
  onNavigate,
}) {
  const nearestDistance = latestSummary?.results?.[0]?.distanceKm;
  const speedup = latestComparison?.performance?.speedup;
  const reduction = latestComparison?.performance?.distanceCalculationReductionPercent;

  return (
    <div className="page-enter">
      <div className="page-header">
        <div className="page-header-copy">
          <div className="eyebrow-badge">
            <Hexagon size={13} aria-hidden="true" />
            <span>Hyderabad · Live Spatial Dispatch</span>
          </div>
          <h1>
            Find your nearest <span className="text-accent">ride, faster.</span>
          </h1>
          <p>
            Interactive dispatch dashboard powered by Uber H3 hexagonal spatial indexing. Pick any location in Hyderabad to locate the nearest drivers and benchmark H3 against brute-force search in real time.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate("how-it-works")}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>How It Works</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate("performance")}
          >
            <BarChart3 size={15} aria-hidden="true" />
            <span>View Analytics</span>
          </button>
        </div>
      </div>

      {/* KPI SUMMARY CARDS */}
      <section className="metrics-grid" aria-label="Dashboard summary metrics">
        <MetricCard
          icon={Car}
          label="Simulated Drivers"
          value={error ? "—" : formatNumber(indexStats?.totalDrivers ?? drivers.length)}
          subtitle={error ? "Backend unavailable" : "Active across Hyderabad"}
          tone="blue"
          loading={loading && statsLoading}
        />

        <MetricCard
          icon={Hexagon}
          label="Indexed H3 Cells"
          value={formatNumber(indexStats?.totalH3Cells)}
          subtitle="Non-empty spatial buckets"
          tone="sky"
          loading={statsLoading}
        />

        <MetricCard
          icon={Layers}
          label="H3 Resolution"
          value={indexStats?.resolution != null ? `Res ${indexStats.resolution}` : "Res 8"}
          subtitle="Max search radius: 25 km"
          tone="purple"
          loading={statsLoading}
        />

        <MetricCard
          icon={Gauge}
          label={speedup != null ? "Latest H3 Speedup" : "Nearest Driver"}
          value={
            speedup != null
              ? `${Number(speedup).toFixed(2)}×`
              : nearestDistance != null
                ? `${Number(nearestDistance).toFixed(2)} km`
                : "Ready"
          }
          subtitle={
            reduction != null
              ? `${Number(reduction).toFixed(1)}% fewer calculations`
              : latestSummary
                ? `${latestSummary.results.length} results found`
                : "Run a search to measure"
          }
          tone="green"
        />
      </section>

      <MapView
        drivers={drivers}
        loading={loading}
        error={error}
        onSearchSummary={onSearchSummary}
        onComparisonReady={onComparisonReady}
        onOpenAnalytics={() => onNavigate("performance")}
      />
    </div>
  );
}

export default Home;
