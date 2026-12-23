import { useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  Circle,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import MapLibreBaseLayer from "./components/MapLibreBaseLayer";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Crosshair,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import {
  HYDERABAD_CENTER,
  HYDERABAD_PRESETS,
  fetchBenchmarkComparison,
  fetchH3Search,
  formatNumber,
  formatTimeMs,
} from "./config/api";


const MAP_STYLES = {
  light: {
    label: "Clean",
    styleUrl: "https://tiles.openfreemap.org/styles/positron",
  },
  street: {
    label: "Street",
    styleUrl: "https://tiles.openfreemap.org/styles/bright",
  },
  dark: {
    label: "Dark",
    styleUrl: "https://tiles.openfreemap.org/styles/dark",
  },
};


const pickupPinIcon = L.divIcon({
  className: "pickup-pin-icon",
  html: `
    <div class="pickup-pin">
      <span class="pickup-pin-pulse"></span>
      <span class="pickup-pin-core"></span>
    </div>
  `,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -14],
});

function createDriverIcon(rank, selected = false) {
  return L.divIcon({
    className: "driver-pin-icon",
    html: `
      <div class="driver-pin ${selected ? "selected" : ""}">
        <span class="driver-pin-rank">${rank}</span>
        <svg viewBox="0 0 24 24" width="${selected ? 21 : 18}" height="${selected ? 21 : 18}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M5 17h14v-5l-2-5H7l-2 5v5Z"/>
          <path d="M5 12h14"/>
          <circle cx="7.5" cy="17.5" r="1.5"/>
          <circle cx="16.5" cy="17.5" r="1.5"/>
        </svg>
      </div>
    `,
    iconSize: selected ? [46, 46] : [38, 38],
    iconAnchor: selected ? [23, 23] : [19, 19],
    popupAnchor: [0, selected ? -22 : -18],
  });
}

function MapResizer() {
  const map = useMap();

  useEffect(() => {
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });

    resizeObserver.observe(map.getContainer());
    map.invalidateSize();

    return () => resizeObserver.disconnect();
  }, [map]);

  return null;
}

function PickupSelector({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng,
      });
    },
  });

  return null;
}

function FitSearchBounds({ pickup, results }) {
  const map = useMap();

  useEffect(() => {
    if (!pickup || results.length === 0) return;

    const points = [
      [pickup.latitude, pickup.longitude],
      ...results.map((driver) => [driver.latitude, driver.longitude]),
    ];

    const bounds = L.latLngBounds(points);

    map.fitBounds(bounds, {
      padding: [60, 60],
      maxZoom: 15,
      animate: true,
      duration: 0.75,
    });
  }, [map, pickup, results]);

  return null;
}

function CenterOnPickup({ pickup, trigger }) {
  const map = useMap();

  useEffect(() => {
    if (!pickup || !trigger) return;
    map.flyTo([pickup.latitude, pickup.longitude], Math.max(map.getZoom(), 13), {
      duration: 0.65,
    });
  }, [map, pickup, trigger]);

  return null;
}

// Smoothly zooms towards the selected driver while keeping the pickup connection visible.
function DriverFocus({ focusTarget, pickup }) {
  const map = useMap();

  useEffect(() => {
    if (!focusTarget?.driver) return;
    const { driver } = focusTarget;

    if (pickup) {
      const bounds = L.latLngBounds([
        [pickup.latitude, pickup.longitude],
        [driver.latitude, driver.longitude],
      ]);

      map.flyToBounds(bounds, {
        padding: [85, 85],
        maxZoom: 16,
        duration: 0.85,
      });
    } else {
      map.flyTo([driver.latitude, driver.longitude], Math.max(map.getZoom(), 16), {
        duration: 0.85,
      });
    }
  }, [focusTarget, pickup, map]);

  return null;
}

function MiniTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{label}</div>
      {payload.map((entry) => (
        <div className="chart-tooltip-row" key={entry.name}>
          <span>
            <span className="tooltip-dot" style={{ background: entry.color || entry.payload?.color }} />
            {entry.name}
          </span>
          <strong>
            {unit === "ms"
              ? `${Number(entry.value).toFixed(4)} ms`
              : Number(entry.value).toLocaleString()}
          </strong>
        </div>
      ))}
    </div>
  );
}

function MapView({
  drivers,
  loading,
  error,
  onSearchSummary,
  onComparisonReady,
  onOpenAnalytics,
}) {
  const mapCardRef = useRef(null);
  const markerRefs = useRef(new Map());

  const [tileStyle, setTileStyle] = useState("light");
  const [mapStyleError, setMapStyleError] = useState(null);
  const [pickup, setPickup] = useState(null);
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [k, setK] = useState(10);

  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [searchMetrics, setSearchMetrics] = useState(null);

  // Store { driver, nonce } so clicking the same driver re-scrolls and re-zooms.
  const [focusTarget, setFocusTarget] = useState(null);

  // Benchmark state.
  const [comparison, setComparison] = useState(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState(null);
  const [showComparison, setShowComparison] = useState(false);

  const focusedDriver = focusTarget?.driver || null;

  function clearSearch() {
    setResults([]);
    setSearchMetrics(null);
    setSearchError(null);
    setFocusTarget(null);

    setComparison(null);
    setComparisonError(null);
    setComparisonLoading(false);
    setShowComparison(false);
  }

  function handlePickupSelect(newPickup, isPreset = false) {
    setPickup(newPickup);
    clearSearch();
    if (isPreset) {
      setPresetTrigger((n) => n + 1);
    }
  }

  function handleKChange(value) {
    setK(value);
    clearSearch();
  }

  async function runComparison(selectedPickup, requestedK) {
    setComparisonLoading(true);
    setComparisonError(null);
    setComparison(null);

    try {
      const data = await fetchBenchmarkComparison(
        selectedPickup.latitude,
        selectedPickup.longitude,
        requestedK,
        10
      );

      setComparison(data);
      setShowComparison(true);
      onComparisonReady?.(data, selectedPickup, requestedK);
    } catch (err) {
      setComparisonError(
        err.message || "Could not complete the performance comparison."
      );
    } finally {
      setComparisonLoading(false);
    }
  }

  async function handleSearch() {
    if (!pickup) {
      setSearchError("Please click the Hyderabad map or pick a preset location.");
      return;
    }

    const requestedK = Number(k);

    if (!Number.isInteger(requestedK) || requestedK < 1 || requestedK > 100) {
      setSearchError("Please enter a whole number between 1 and 100.");
      return;
    }

    const selectedPickup = { ...pickup };

    try {
      setSearching(true);
      setSearchError(null);
      setResults([]);
      setSearchMetrics(null);
      setFocusTarget(null);

      setComparison(null);
      setComparisonError(null);
      setComparisonLoading(false);
      setShowComparison(false);

      const data = await fetchH3Search(
        selectedPickup.latitude,
        selectedPickup.longitude,
        requestedK
      );

      const foundResults = data.results || [];
      setResults(foundResults);
      setSearchMetrics(data.metrics || null);

      onSearchSummary?.({
        pickup: selectedPickup,
        k: requestedK,
        results: foundResults,
        metrics: data.metrics || null,
      });

      // Run benchmark comparison in background without blocking search results.
      runComparison(selectedPickup, requestedK);
    } catch (err) {
      setSearchError(err.message || "Something went wrong during the search.");
    } finally {
      setSearching(false);
    }
  }

  const sortedResults = useMemo(
    () => [...results].sort((a, b) => a.distanceKm - b.distanceKm),
    [results]
  );

  // Scroll smoothly to the map, zoom towards driver + pickup connection, and open popup.
  function focusDriver(driver, shouldScroll = true) {
    setFocusTarget((prev) => ({ driver, nonce: (prev?.nonce ?? 0) + 1 }));

    if (shouldScroll && mapCardRef.current) {
      mapCardRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }

    // Open popup after scroll/zoom starts so user sees highlighted driver details.
    window.setTimeout(() => {
      const marker = markerRefs.current.get(driver.driver_id);
      if (marker) {
        marker.openPopup();
      }
    }, shouldScroll ? 450 : 120);
  }

  const bruteForce = comparison?.comparison?.bruteForce;
  const h3 = comparison?.comparison?.h3;
  const performance = comparison?.performance;

  const speedup = performance?.speedup;
  const distanceReduction = performance?.distanceCalculationReductionPercent;

  const sameResults =
    bruteForce?.results &&
    h3?.results &&
    bruteForce.results.length === h3.results.length &&
    bruteForce.results.every((driver, index) => {
      const other = h3.results[index];
      return (
        driver.driver_id === other.driver_id &&
        Math.abs(Number(driver.distanceKm) - Number(other.distanceKm)) <= 1e-9
      );
    });

  const timeChartData =
    bruteForce && h3
      ? [
        {
          name: "Brute Force",
          Median: Number(bruteForce.medianExecutionTimeMs || 0),
          color: "#f59e0b",
        },
        {
          name: "H3 Search",
          Median: Number(h3.medianExecutionTimeMs || 0),
          color: "#2563eb",
        },
      ]
      : [];

  const calcChartData =
    bruteForce && h3
      ? [
        {
          name: "Brute Force",
          Calculations: Number(bruteForce.distanceCalculations || 0),
          color: "#f59e0b",
        },
        {
          name: "H3 Search",
          Calculations: Number(h3.distanceCalculations || 0),
          color: "#2563eb",
        },
      ]
      : [];

  const activePresetName = pickup
    ? HYDERABAD_PRESETS.find(
      (preset) =>
        Math.abs(preset.latitude - pickup.latitude) < 1e-4 &&
        Math.abs(preset.longitude - pickup.longitude) < 1e-4
    )?.name
    : null;

  const currentStyle = MAP_STYLES[tileStyle] || MAP_STYLES.light;

  return (
    <div className="dashboard-workspace">
      {/* MAIN TWO-COLUMN WORKSPACE */}
      <div className="workspace-grid">
        {/* LEFT: HYDERABAD MAP CARD */}
        <section
          className="card map-card"
          ref={mapCardRef}
          id="map-section"
          aria-label="Hyderabad interactive driver map"
        >
          <div className="map-toolbar">
            <div className="map-toolbar-title">
              <span className="card-title-icon" aria-hidden="true">
                <MapPin size={17} />
              </span>
              <div>
                <strong>Hyderabad Dispatch Map</strong>
                <small>Click anywhere on the map to set your pickup point</small>
              </div>
            </div>

            <div className="map-toolbar-controls">
              <div className="segmented-control" role="group" aria-label="Map style">
                {Object.entries(MAP_STYLES).map(([key, style]) => (
                  <button
                    key={key}
                    type="button"
                    className={`segmented-btn ${tileStyle === key ? "active" : ""}`}
                    onClick={() => {
                      setMapStyleError(null);
                      setTileStyle(key);
                    }}
                    aria-pressed={tileStyle === key}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className={`map-wrapper map-style-${tileStyle}`}>
            <div className="map-overlay-top">
              {loading && (
                <div className="map-status-badge">
                  <span className="spinner" aria-hidden="true" />
                  <span>Loading drivers from API...</span>
                </div>
              )}

              {error && (
                <div className="map-status-badge error">
                  <span className="map-status-dot" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {!loading && !error && mapStyleError && (
                <div className="map-status-badge error">
                  <span className="map-status-dot" aria-hidden="true" />
                  <span>{mapStyleError}</span>
                </div>
              )}

              {!loading && !error && !mapStyleError && (
                <div className="map-status-badge ready">
                  <span className="map-status-dot" aria-hidden="true" />
                  <span>
                    {drivers.length.toLocaleString()} simulated drivers active
                  </span>
                </div>
              )}
            </div>

            <div className="map-legend" aria-label="Map legend">
              <span className="legend-item">
                <span className="legend-swatch legend-pickup" />
                Pickup
              </span>
              <span className="legend-item">
                <span className="legend-swatch legend-driver" />
                Nearest Drivers
              </span>
              <span className="legend-item">
                <span className="legend-swatch legend-selected" />
                Selected Route
              </span>
            </div>

            <MapContainer
              center={HYDERABAD_CENTER}
              zoom={12}
              scrollWheelZoom={true}
              preferCanvas={true}
              className="map-container"
            >
              <MapResizer />
              <PickupSelector onSelect={(coords) => handlePickupSelect(coords, false)} />
              <CenterOnPickup pickup={pickup} trigger={presetTrigger} />
              <FitSearchBounds pickup={pickup} results={results} />
              <DriverFocus focusTarget={focusTarget} pickup={pickup} />

              <MapLibreBaseLayer
                styleUrl={currentStyle.styleUrl}
                onStyleLoad={() => setMapStyleError(null)}
                onStyleError={(err) => {
                  console.error("MapLibre style error:", err);
                  setMapStyleError(`Could not load ${currentStyle.label} map style.`);
                }}
              />

              {/* Subtle search context radius ring once searched */}
              {pickup && sortedResults.length > 0 && (
                <Circle
                  center={[pickup.latitude, pickup.longitude]}
                  radius={
                    Math.max(
                      ...sortedResults.map((d) => Number(d.distanceKm) * 1000)
                    ) * 1.08
                  }
                  pathOptions={{
                    color: "#2563eb",
                    weight: 1.5,
                    opacity: 0.45,
                    fillColor: "#2563eb",
                    fillOpacity: 0.05,
                    dashArray: "6 6",
                  }}
                />
              )}

              {/* Pickup marker */}
              {pickup && (
                <Marker
                  position={[pickup.latitude, pickup.longitude]}
                  icon={pickupPinIcon}
                >
                  <Popup>
                    <div className="popup-title">Pickup Location</div>
                    <div className="popup-meta">
                      Lat: {pickup.latitude.toFixed(6)}
                      <br />
                      Lng: {pickup.longitude.toFixed(6)}
                    </div>
                  </Popup>
                </Marker>
              )}

              {/* Non-selected pickup-to-driver lines */}
              {pickup &&
                sortedResults
                  .filter((driver) => focusedDriver?.driver_id !== driver.driver_id)
                  .map((driver) => (
                    <Polyline
                      key={`line-${driver.driver_id}`}
                      positions={[
                        [pickup.latitude, pickup.longitude],
                        [driver.latitude, driver.longitude],
                      ]}
                      pathOptions={{
                        color: "#3b82f6",
                        weight: 2,
                        opacity: 0.42,
                        dashArray: "5 7",
                      }}
                    />
                  ))}

              {/* Selected pickup-to-driver connection line rendered on top */}
              {pickup && focusedDriver && (
                <>
                  <Polyline
                    key={`selected-glow-${focusedDriver.driver_id}`}
                    positions={[
                      [pickup.latitude, pickup.longitude],
                      [focusedDriver.latitude, focusedDriver.longitude],
                    ]}
                    pathOptions={{
                      color: "#10b981",
                      weight: 9,
                      opacity: 0.25,
                      lineCap: "round",
                    }}
                  />
                  <Polyline
                    key={`selected-line-${focusedDriver.driver_id}`}
                    positions={[
                      [pickup.latitude, pickup.longitude],
                      [focusedDriver.latitude, focusedDriver.longitude],
                    ]}
                    pathOptions={{
                      color: "#059669",
                      weight: 4,
                      opacity: 0.95,
                      dashArray: "10 6",
                      lineCap: "round",
                    }}
                  />
                </>
              )}

              {/* H3 result markers */}
              {sortedResults.map((driver, index) => {
                const isSelected = focusedDriver?.driver_id === driver.driver_id;
                return (
                  <Marker
                    key={driver.driver_id}
                    position={[driver.latitude, driver.longitude]}
                    icon={createDriverIcon(index + 1, isSelected)}
                    zIndexOffset={isSelected ? 1000 : 100 - index}
                    ref={(instance) => {
                      if (instance) {
                        markerRefs.current.set(driver.driver_id, instance);
                      } else {
                        markerRefs.current.delete(driver.driver_id);
                      }
                    }}
                    eventHandlers={{
                      click: () => focusDriver(driver, false),
                    }}
                  >
                    <Popup>
                      <div className="popup-title">
                        Driver #{index + 1} · {driver.driver_id}
                      </div>
                      <div className="popup-meta">
                        Distance: {Number(driver.distanceKm).toFixed(3)} km
                        <br />
                        Lat: {Number(driver.latitude).toFixed(5)}
                        <br />
                        Lng: {Number(driver.longitude).toFixed(5)}
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>

          <div className="map-footer-bar">
            <span>
              {pickup ? (
                <>
                  Pickup set{activePresetName ? ` (${activePresetName})` : ""} · Search radius: <strong>25 km</strong>
                </>
              ) : (
                "Tip: Click anywhere in Hyderabad or select a landmark preset on the right."
              )}
            </span>

            {pickup && (
              <span className="coords-readout tabular-nums">
                {pickup.latitude.toFixed(5)}, {pickup.longitude.toFixed(5)}
              </span>
            )}
          </div>
        </section>

        {/* RIGHT: SEARCH CONTROLS & NEARBY DRIVERS */}
        <aside className="side-panel" aria-label="Search controls and nearby drivers">
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">
                  <span className="card-title-icon" aria-hidden="true">
                    <Search size={16} />
                  </span>
                  <span>Driver Search Controls</span>
                </div>
                <p className="card-subtitle">H3 Resolution 8 · Max radius 25 km</p>
              </div>
            </div>

            <div className="card-body">
              <span className="control-section-label">Quick Hyderabad Locations</span>
              <div className="preset-grid" role="group" aria-label="Preset Hyderabad pickup locations">
                {HYDERABAD_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    className={`preset-chip ${activePresetName === preset.name ? "active" : ""}`}
                    onClick={() =>
                      handlePickupSelect(
                        { latitude: preset.latitude, longitude: preset.longitude },
                        true
                      )
                    }
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              {pickup ? (
                <div className="pickup-summary">
                  <LocateFixed size={17} className="pickup-summary-icon" aria-hidden="true" />
                  <div className="pickup-summary-copy">
                    <strong>
                      {activePresetName ? `${activePresetName} Selected` : "Custom Pickup Selected"}
                    </strong>
                    <span className="tabular-nums">
                      {pickup.latitude.toFixed(6)}, {pickup.longitude.toFixed(6)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="alert alert-info" style={{ marginBottom: 14 }}>
                  <Crosshair size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  <span>Select a pickup point on the map or choose a preset above.</span>
                </div>
              )}

              <div className="k-row">
                <div>
                  <span className="control-section-label" style={{ marginBottom: 2 }}>
                    Nearest Drivers (K)
                  </span>
                  <small style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Choose between 1 and 100
                  </small>
                </div>

                <div className="k-stepper">
                  <button
                    type="button"
                    className="k-btn"
                    onClick={() => handleKChange(Math.max(1, Number(k) - 1))}
                    disabled={Number(k) <= 1}
                    aria-label="Decrease number of drivers"
                  >
                    <Minus size={15} />
                  </button>

                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={k}
                    className="k-input"
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value === "") {
                        handleKChange("");
                        return;
                      }
                      const parsedValue = Number(value);
                      if (Number.isInteger(parsedValue)) {
                        handleKChange(Math.min(100, Math.max(1, parsedValue)));
                      }
                    }}
                    onBlur={() => {
                      if (k === "" || !Number.isInteger(Number(k))) {
                        handleKChange(10);
                      }
                    }}
                    aria-label="Number of nearby drivers"
                  />

                  <button
                    type="button"
                    className="k-btn"
                    onClick={() => handleKChange(Math.min(100, Number(k) + 1))}
                    disabled={Number(k) >= 100}
                    aria-label="Increase number of drivers"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={handleSearch}
                disabled={
                  !pickup ||
                  searching ||
                  loading ||
                  Boolean(error) ||
                  k === ""
                }
              >
                {searching ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    <span>Searching with H3...</span>
                  </>
                ) : (
                  <>
                    <Navigation size={16} aria-hidden="true" />
                    <span>Find Nearby Drivers</span>
                  </>
                )}
              </button>

              {searchError && (
                <div className="alert alert-error" style={{ marginTop: 12 }} role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  <span>{searchError}</span>
                </div>
              )}
            </div>
          </div>

          {/* NEARBY DRIVERS LIST */}
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">
                  <span className="card-title-icon" aria-hidden="true">
                    <Users size={16} />
                  </span>
                  <span>Nearby Drivers</span>
                </div>
                <p className="card-subtitle">
                  Click any driver to scroll, zoom & highlight route
                </p>
              </div>
              {sortedResults.length > 0 && (
                <span className="badge badge-blue">{sortedResults.length} found</span>
              )}
            </div>

            <div className="card-body" style={{ paddingTop: 14 }}>
              {sortedResults.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon" aria-hidden="true">
                    <Navigation size={20} />
                  </div>
                  <strong>No search results yet</strong>
                  <p>
                    Pick a location in Hyderabad and click “Find Nearby Drivers” to rank the nearest drivers via H3.
                  </p>
                </div>
              ) : (
                <div className="drivers-list" aria-label="Nearby drivers list">
                  {sortedResults.map((driver, index) => {
                    const isSelected = focusedDriver?.driver_id === driver.driver_id;
                    return (
                      <button
                        type="button"
                        key={driver.driver_id}
                        className={`driver-item ${isSelected ? "selected" : ""}`}
                        onClick={() => focusDriver(driver, true)}
                        aria-pressed={isSelected}
                      >
                        <span className="driver-rank-badge">{index + 1}</span>
                        <span className="driver-item-info">
                          <strong>{driver.driver_id}</strong>
                          <small className="tabular-nums">
                            {Number(driver.latitude).toFixed(4)}, {Number(driver.longitude).toFixed(4)}
                          </small>
                        </span>
                        <span className="driver-item-dist">
                          <strong className="tabular-nums">
                            {Number(driver.distanceKm).toFixed(2)} km
                          </strong>
                          <small>{isSelected ? "Focused" : "Focus →"}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* H3 SEARCH METRICS + BENCHMARK COMPARISON */}
      {searchMetrics && (
        <section className="card" aria-label="H3 search metrics and benchmark comparison">
          <div className="card-header">
            <div>
              <div className="card-title">
                <span className="card-title-icon" aria-hidden="true">
                  <Sparkles size={16} />
                </span>
                <span>Live Search Diagnostics & Algorithm Benchmark</span>
              </div>
              <p className="card-subtitle">
                Exact metrics from <code>/api/search/h3</code> and 10-trial <code>/api/benchmark/compare</code>
              </p>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowComparison((prev) => !prev)}
                disabled={comparisonLoading || !comparison}
              >
                {comparisonLoading ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    <span>Benchmarking...</span>
                  </>
                ) : showComparison ? (
                  "Hide Details"
                ) : (
                  "Show Benchmark"
                )}
              </button>

              {onOpenAnalytics && (
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={onOpenAnalytics}
                >
                  <BarChart3 size={15} aria-hidden="true" />
                  <span>Full Analytics</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="card-body">
            <div className="inline-stats-grid" style={{ marginBottom: 20 }}>
              <div className="inline-stat-box">
                <span>Drivers Returned</span>
                <strong className="tabular-nums">{formatNumber(results.length)}</strong>
              </div>
              <div className="inline-stat-box">
                <span>H3 Distance Calculations</span>
                <strong className="tabular-nums">
                  {formatNumber(searchMetrics.distanceCalculations)}
                </strong>
              </div>
              <div className="inline-stat-box">
                <span>Occupied Cells Examined</span>
                <strong className="tabular-nums">
                  {formatNumber(searchMetrics.occupiedCellsExamined)}
                </strong>
              </div>
              <div className="inline-stat-box">
                <span>Rings Examined</span>
                <strong className="tabular-nums">
                  {formatNumber(searchMetrics.ringsExamined)}
                </strong>
              </div>
            </div>

            {comparisonError && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>
                  Benchmark comparison failed: {comparisonError}. Your H3 search results above remain valid.
                </span>
              </div>
            )}

            {comparisonLoading && (
              <div className="alert alert-info">
                <span className="spinner" aria-hidden="true" />
                <span>Running Brute Force vs H3 across 10 alternating benchmark trials on the backend...</span>
              </div>
            )}

            {showComparison && bruteForce && h3 && (
              <>
                <div className="comparison-mini-charts">
                  <div className="mini-chart-box">
                    <h4>Median Execution Time (ms)</h4>
                    <p>Lower is faster · 10 alternating trials</p>
                    <div className="chart-container-sm">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={timeChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={48} />
                          <Tooltip content={<MiniTooltip unit="ms" />} />
                          <Bar dataKey="Median" radius={[8, 8, 0, 0]} maxBarSize={72}>
                            {timeChartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="mini-chart-box">
                    <h4>Haversine Distance Calculations</h4>
                    <p>Fewer calculations mean better spatial pruning</p>
                    <div className="chart-container-sm">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={calcChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={56} />
                          <Tooltip content={<MiniTooltip unit="count" />} />
                          <Bar dataKey="Calculations" radius={[8, 8, 0, 0]} maxBarSize={72}>
                            {calcChartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th>Brute Force</th>
                        <th>H3 Search</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="metric-name">Average execution time</td>
                        <td className="col-brute tabular-nums">{formatTimeMs(bruteForce.averageExecutionTimeMs)}</td>
                        <td className="col-h3 tabular-nums">{formatTimeMs(h3.averageExecutionTimeMs)}</td>
                      </tr>
                      <tr>
                        <td className="metric-name">Median execution time</td>
                        <td className="col-brute tabular-nums">{formatTimeMs(bruteForce.medianExecutionTimeMs)}</td>
                        <td className="col-h3 tabular-nums">{formatTimeMs(h3.medianExecutionTimeMs)}</td>
                      </tr>
                      <tr>
                        <td className="metric-name">Distance calculations</td>
                        <td className="col-brute tabular-nums">{formatNumber(bruteForce.distanceCalculations)}</td>
                        <td className="col-h3 tabular-nums">{formatNumber(h3.distanceCalculations)}</td>
                      </tr>
                      <tr>
                        <td className="metric-name">Candidates examined</td>
                        <td className="col-brute tabular-nums">{formatNumber(bruteForce.candidatesExamined)}</td>
                        <td className="col-h3 tabular-nums">{formatNumber(h3.candidatesExamined)}</td>
                      </tr>
                      <tr>
                        <td className="metric-name">Occupied cells examined</td>
                        <td>Not applicable</td>
                        <td className="col-h3 tabular-nums">{formatNumber(h3.occupiedCellsExamined)}</td>
                      </tr>
                      <tr>
                        <td className="metric-name">Rings examined</td>
                        <td>Not applicable</td>
                        <td className="col-h3 tabular-nums">{formatNumber(h3.ringsExamined)}</td>
                      </tr>
                      <tr>
                        <td className="metric-name">Results found</td>
                        <td className="tabular-nums">{formatNumber(bruteForce.resultsFound)}</td>
                        <td className="tabular-nums">{formatNumber(h3.resultsFound)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="highlight-stats-row">
                  <div className="highlight-stat">
                    <span>H3 Speedup (Median)</span>
                    <strong className="tabular-nums">
                      {speedup != null ? `${Number(speedup).toFixed(2)}×` : "—"}
                    </strong>
                  </div>

                  <div className="highlight-stat">
                    <span>Distance Calculation Reduction</span>
                    <strong className="tabular-nums">
                      {distanceReduction != null ? `${Number(distanceReduction).toFixed(2)}%` : "—"}
                    </strong>
                  </div>

                  <div className={`highlight-stat ${sameResults ? "good" : "bad"}`}>
                    <span>Result Accuracy Verification</span>
                    <strong style={{ fontSize: 16, display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                      {sameResults ? (
                        <>
                          <CheckCircle2 size={18} aria-hidden="true" />
                          <span>Identical results</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle size={18} aria-hidden="true" />
                          <span>Results differ</span>
                        </>
                      )}
                    </strong>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default MapView;
