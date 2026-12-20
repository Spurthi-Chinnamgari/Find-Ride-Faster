
import { useEffect, useMemo, useState } from "react";
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import useDrivers from "./useDrivers";

// Keep the map correctly sized when its container changes.

// Explicit pickup marker icon for production builds.
const blueMarkerIcon = new L.Icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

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

// Capture the pickup location selected by the user.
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

// Automatically fit the map around the pickup and search results.
function FitSearchBounds({ pickup, results }) {
  const map = useMap();

  useEffect(() => {
    if (!pickup || results.length === 0) return;

    const points = [
      [pickup.latitude, pickup.longitude],
      ...results.map((driver) => [
        driver.latitude,
        driver.longitude,
      ]),
    ];

    const bounds = L.latLngBounds(points);

    map.fitBounds(bounds, {
      padding: [65, 65],
      maxZoom: 15,
      animate: true,
      duration: 0.8,
    });
  }, [map, pickup, results]);

  return null;
}

// Create a numbered car icon.
function createDriverIcon(rank, selected = false) {
  return L.divIcon({
    className: "driver-car-icon",
    html: `
      <div class="car-marker ${selected ? "selected" : ""}">
        <span class="car-rank">${rank}</span>
        <span class="car-emoji">🚗</span>
      </div>
    `,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
  });
}

// Fly to the selected driver.
function DriverFocus({ driver }) {
  const map = useMap();

  useEffect(() => {
    if (!driver) return;

    map.flyTo(
      [driver.latitude, driver.longitude],
      Math.max(map.getZoom(), 17),
      { duration: 0.8 }
    );
  }, [driver, map]);

  return null;
}

// Format execution time.
function formatTime(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "—";
  }

  return `${Number(value).toFixed(4)} ms`;
}

// Format numbers for the comparison table.
function formatNumber(value) {
  return value == null
    ? "—"
    : Number(value).toLocaleString();
}

function MapView() {
  const [pickup, setPickup] = useState(null);
  const [k, setK] = useState(10);

  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [searchMetrics, setSearchMetrics] = useState(null);

  const [focusedDriver, setFocusedDriver] = useState(null);

  // Benchmark state.
  const [comparison, setComparison] = useState(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState(null);
  const [showComparison, setShowComparison] = useState(false);

  const hyderabad = [17.385, 78.4867];

  const { drivers, loading, error } = useDrivers();

  // Clear old search and comparison data.
  function clearSearch() {
    setResults([]);
    setSearchMetrics(null);
    setSearchError(null);
    setFocusedDriver(null);

    setComparison(null);
    setComparisonError(null);
    setComparisonLoading(false);
    setShowComparison(false);
  }

  function handlePickupSelect(newPickup) {
    setPickup(newPickup);
    clearSearch();
  }

  function handleKChange(value) {
    setK(value);
    clearSearch();
  }

  // Run Brute Force and H3 benchmark in the background.
  async function runComparison(selectedPickup, requestedK) {
    setComparisonLoading(true);
    setComparisonError(null);
    setComparison(null);

    const params = new URLSearchParams({
      lat: String(selectedPickup.latitude),
      lng: String(selectedPickup.longitude),
      k: String(requestedK),
      trials: "10",
    });

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/benchmark/compare?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Performance comparison failed."
        );
      }

      // IMPORTANT:
      // The API nests algorithm results inside data.comparison.
      setComparison(data);
    } catch (err) {
      setComparisonError(
        err.message || "Could not complete the performance comparison."
      );
    } finally {
      setComparisonLoading(false);
    }
  }

  // H3 is the main search.
  // Benchmark comparison runs separately in the background.
  async function handleSearch() {
    if (!pickup) {
      setSearchError("Please select a pickup location on the map.");
      return;
    }

    const requestedK = Number(k);

    if (
      !Number.isInteger(requestedK) ||
      requestedK < 1 ||
      requestedK > 100
    ) {
      setSearchError("Please enter a whole number between 1 and 100.");
      return;
    }

    const selectedPickup = { ...pickup };

    try {
      setSearching(true);
      setSearchError(null);
      setResults([]);
      setSearchMetrics(null);
      setFocusedDriver(null);

      setComparison(null);
      setComparisonError(null);
      setComparisonLoading(false);
      setShowComparison(false);

      const params = new URLSearchParams({
        lat: String(selectedPickup.latitude),
        lng: String(selectedPickup.longitude),
        k: String(requestedK),
      });

      const response = await fetch(
        `${API_BASE_URL}/api/search/h3?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "H3 search failed.");
      }

      // Display H3 results immediately.
      setResults(data.results || []);
      setSearchMetrics(data.metrics || null);

      // Start benchmark without blocking H3 results.
      runComparison(selectedPickup, requestedK);
    } catch (err) {
      setSearchError(
        err.message || "Something went wrong during the search."
      );
    } finally {
      setSearching(false);
    }
  }

  // Sort H3 results from nearest to farthest.
  const sortedResults = useMemo(
    () =>
      [...results].sort(
        (a, b) => a.distanceKm - b.distanceKm
      ),
    [results]
  );

  function focusDriver(driver) {
    setFocusedDriver(driver);
  }

  // Read the actual API response structure.
  const bruteForce = comparison?.comparison?.bruteForce;
  const h3 = comparison?.comparison?.h3;
  const performance = comparison?.performance;

  // The API provides these timing fields directly.
  const bruteForceAverage = bruteForce?.averageExecutionTimeMs;
  const h3Average = h3?.averageExecutionTimeMs;

  const bruteForceMedian = bruteForce?.medianExecutionTimeMs;
  const h3Median = h3?.medianExecutionTimeMs;

  // Use the API's reported speedup.
  const speedup = performance?.speedup;

  // Use the API's reported distance calculation reduction.
  const distanceReduction =
    performance?.distanceCalculationReductionPercent;

  // Check whether both algorithms returned identical results.
  const sameResults =
    bruteForce?.results &&
    h3?.results &&
    bruteForce.results.length === h3.results.length &&
    bruteForce.results.every((driver, index) => {
      const other = h3.results[index];

      return (
        driver.driver_id === other.driver_id &&
        Math.abs(
          Number(driver.distanceKm) -
          Number(other.distanceKm)
        ) <= 1e-9
      );
    });

  return (
    <div className="map-section">

      {/* MAP */}
      <div className="map-wrapper">

        {loading && (
          <p className="map-status">Loading driver data...</p>
        )}

        {error && (
          <p className="map-status error">{error}</p>
        )}

        {!loading && !error && (
          <p className="map-status">
            {drivers.length.toLocaleString()} simulated drivers available
          </p>
        )}

        <MapContainer
          center={hyderabad}
          zoom={12}
          scrollWheelZoom={true}
          preferCanvas={true}
          className="map-container"
        >
          <MapResizer />

          <PickupSelector onSelect={handlePickupSelect} />

          <FitSearchBounds
            pickup={pickup}
            results={results}
          />

          <DriverFocus driver={focusedDriver} />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Pickup marker */}
          {pickup && (
            <Marker
              position={[pickup.latitude, pickup.longitude]}
              icon={blueMarkerIcon}
            >
              <Popup>
                <strong>Pickup location</strong>
                <br />
                Latitude: {pickup.latitude.toFixed(6)}
                <br />
                Longitude: {pickup.longitude.toFixed(6)}
              </Popup>
            </Marker>
          )}

          {/* Pickup-to-driver lines */}
          {pickup && sortedResults.map((driver) => (
            <Polyline
              key={`line-${driver.driver_id}`}
              positions={[
                [pickup.latitude, pickup.longitude],
                [driver.latitude, driver.longitude],
              ]}
              pathOptions={{
                color:
                  focusedDriver?.driver_id === driver.driver_id
                    ? "#22c55e"
                    : "#f59e0b",
                weight:
                  focusedDriver?.driver_id === driver.driver_id
                    ? 4
                    : 2.5,
                opacity: 0.8,
                dashArray: "7 7",
              }}
            />
          ))}

          {/* H3 result markers */}
          {sortedResults.map((driver, index) => (
            <Marker
              key={driver.driver_id}
              position={[driver.latitude, driver.longitude]}
              icon={createDriverIcon(
                index + 1,
                focusedDriver?.driver_id === driver.driver_id
              )}
              eventHandlers={{
                click: () => focusDriver(driver),
              }}
            >
              <Popup>
                <strong>Driver #{index + 1}</strong>
                <br />
                Driver ID: {driver.driver_id}
                <br />
                Distance: {Number(driver.distanceKm).toFixed(3)} km
              </Popup>
            </Marker>
          ))}

        </MapContainer>
      </div>

      {/* SEARCH CONTROLS */}
      <div className="search-controls">

        <div className="search-control-text">
          <strong>Find nearby drivers</strong>
          <span>
            Choose how many drivers to find within 25 km.
          </span>
        </div>

        <div className="k-stepper">

          <button
            type="button"
            className="k-button"
            onClick={() =>
              handleKChange(Math.max(1, Number(k) - 1))
            }
            disabled={Number(k) <= 1}
            aria-label="Decrease number of drivers"
          >
            −
          </button>

          <div className="k-value">
            <input
              type="number"
              min="1"
              max="100"
              step="1"
              value={k}
              onChange={(event) => {
                const value = event.target.value;

                if (value === "") {
                  handleKChange("");
                  return;
                }

                const parsedValue = Number(value);

                if (Number.isInteger(parsedValue)) {
                  handleKChange(
                    Math.min(100, Math.max(1, parsedValue))
                  );
                }
              }}
              onBlur={() => {
                if (
                  k === "" ||
                  !Number.isInteger(Number(k))
                ) {
                  handleKChange(10);
                }
              }}
              aria-label="Number of nearby drivers"
            />

            <span>drivers</span>
          </div>

          <button
            type="button"
            className="k-button"
            onClick={() =>
              handleKChange(Math.min(100, Number(k) + 1))
            }
            disabled={Number(k) >= 100}
            aria-label="Increase number of drivers"
          >
            +
          </button>

        </div>

        <button
          type="button"
          className="search-button"
          onClick={handleSearch}
          disabled={
            !pickup ||
            searching ||
            loading ||
            Boolean(error) ||
            k === ""
          }
        >
          {searching ? "Searching..." : "Find Nearby Drivers"}
        </button>

      </div>

      {/* SEARCH ERROR */}
      {searchError && (
        <div className="search-error">
          {searchError}
        </div>
      )}

      {/* PICKUP INFORMATION */}
      {pickup && (
        <div className="pickup-info">
          <strong>Selected pickup location</strong>

          <p>
            Latitude: {pickup.latitude.toFixed(6)}
          </p>

          <p>
            Longitude: {pickup.longitude.toFixed(6)}
          </p>
        </div>
      )}

      {/* H3 METRICS */}
      {searchMetrics && (
        <div className="pickup-info">
          <strong>H3 Search Results</strong>

          <p>Drivers found: {results.length}</p>

          <p>
            Distance calculations: {formatNumber(searchMetrics.distanceCalculations)}
          </p>

          <p>
            Occupied cells examined: {formatNumber(searchMetrics.occupiedCellsExamined)}
          </p>

          <p>
            Rings examined: {formatNumber(searchMetrics.ringsExamined)}
          </p>
        </div>
      )}

      {/* NEARBY DRIVERS */}
      {sortedResults.length > 0 && (
        <div className="drivers-panel">

          <div className="drivers-panel-header">
            <div>
              <strong>Nearby drivers</strong>
              <p>H3 results sorted by distance from your pickup</p>
            </div>

            <span className="drivers-count">
              {sortedResults.length} found
            </span>
          </div>

          <div
            className="drivers-list"
            aria-label="Nearby drivers list"
          >
            {sortedResults.map((driver, index) => (
              <button
                type="button"
                key={driver.driver_id}
                className={`driver-list-item ${focusedDriver?.driver_id === driver.driver_id
                  ? "selected"
                  : ""
                  }`}
                onClick={() => focusDriver(driver)}
              >
                <span className="driver-rank">
                  {index + 1}
                </span>

                <span className="driver-car">🚗</span>

                <span className="driver-details">
                  <strong>{driver.driver_id}</strong>
                  <small>Nearby driver</small>
                </span>

                <span className="driver-distance">
                  {Number(driver.distanceKm).toFixed(2)} km
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* PERFORMANCE COMPARISON BUTTON */}
      {searchMetrics && (
        <div className="comparison-section">

          <button
            type="button"
            className="comparison-button"
            onClick={() => setShowComparison((previous) => !previous)}
            disabled={comparisonLoading || !comparison}
          >
            {comparisonLoading
              ? "Running performance comparison..."
              : showComparison
                ? "Hide Benchmark Results"
                : "Run Algorithm Benchmark"}
          </button>

          {comparisonLoading && (
            <p className="comparison-status">
              Running both algorithms with 10 benchmark trials...
            </p>
          )}

          {comparisonError && (
            <div className="search-error">
              Benchmark comparison failed: {comparisonError}
              <p>
                Your H3 search results are still available.
              </p>
            </div>
          )}

          {/* COMPARISON TABLE */}
          {showComparison && bruteForce && h3 && (
            <div className="comparison-panel">

              <div className="comparison-header">
                <strong>Algorithm Benchmark Results</strong>
                <p>
                  Same pickup location, K value and 25 km search radius.
                </p>
              </div>

              <div className="comparison-table-wrapper">
                <table className="comparison-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>Brute Force</th>
                      <th>H3 Search</th>
                    </tr>
                  </thead>

                  <tbody>
                    <tr>
                      <td>Average execution time</td>
                      <td>{formatTime(bruteForceAverage)}</td>
                      <td>{formatTime(h3Average)}</td>
                    </tr>

                    <tr>
                      <td>Median execution time</td>
                      <td>{formatTime(bruteForceMedian)}</td>
                      <td>{formatTime(h3Median)}</td>
                    </tr>

                    <tr>
                      <td>Distance calculations</td>
                      <td>{formatNumber(bruteForce.distanceCalculations)}</td>
                      <td>{formatNumber(h3.distanceCalculations)}</td>
                    </tr>

                    <tr>
                      <td>Candidates examined</td>
                      <td>{formatNumber(bruteForce.candidatesExamined)}</td>
                      <td>{formatNumber(h3.candidatesExamined)}</td>
                    </tr>

                    <tr>
                      <td>Occupied cells examined</td>
                      <td>Not applicable</td>
                      <td>{formatNumber(h3.occupiedCellsExamined)}</td>
                    </tr>

                    <tr>
                      <td>Rings examined</td>
                      <td>Not applicable</td>
                      <td>{formatNumber(h3.ringsExamined)}</td>
                    </tr>

                    <tr>
                      <td>Results found</td>
                      <td>{formatNumber(bruteForce.resultsFound)}</td>
                      <td>{formatNumber(h3.resultsFound)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="comparison-highlights">

                <div className="comparison-stat">
                  <span>H3 Speedup (Median)</span>
                  <strong>
                    {speedup != null
                      ? `${Number(speedup).toFixed(2)}×`
                      : "—"}
                  </strong>
                </div>

                <div className="comparison-stat">
                  <span>Distance Calculation Reduction</span>
                  <strong>
                    {distanceReduction != null
                      ? `${Number(distanceReduction).toFixed(2)}%`
                      : "—"}
                  </strong>
                </div>

                <div className="comparison-stat">
                  <span>Result Accuracy</span>
                  <strong className={sameResults ? "correct" : "incorrect"}>
                    {sameResults ? "Identical results" : "Results differ"}
                  </strong>
                </div>

              </div>

              <p className="comparison-note">
                Benchmark measurements use 10 trials. Execution times
                can vary between runs depending on system conditions.
              </p>

            </div>
          )}
        </div>
      )}

    </div>
  );
}

export default MapView;
