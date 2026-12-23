import { useCallback, useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Hexagon,
  Play,
  RefreshCw,
  TrendingDown,
  Zap,
} from "lucide-react";
import MetricCard from "../components/MetricCard";
import {
  HYDERABAD_PRESETS,
  fetchBenchmarkComparison,
  fetchResolutionExperiment,
  formatNumber,
  formatTimeMs,
} from "../config/api";

function ChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{label}</div>
      {payload.map((entry) => (
        <div className="chart-tooltip-row" key={`${entry.dataKey}-${entry.name}`}>
          <span>
            <span
              className="tooltip-dot"
              style={{ background: entry.color || entry.payload?.fill || "#2563eb" }}
            />
            {entry.name}
          </span>
          <strong>{formatter ? formatter(entry.value, entry.name) : entry.value}</strong>
        </div>
      ))}
    </div>
  );
}

function Performance({ latestComparison, latestPickup, latestK, onComparisonReady }) {
  const defaultPreset = HYDERABAD_PRESETS[0];
  const initialLat = latestPickup?.latitude ?? defaultPreset.latitude;
  const initialLng = latestPickup?.longitude ?? defaultPreset.longitude;
  const initialPresetMatch = HYDERABAD_PRESETS.find(
    (p) =>
      Math.abs(p.latitude - initialLat) < 1e-4 &&
      Math.abs(p.longitude - initialLng) < 1e-4
  );

  const [selectedPreset, setSelectedPreset] = useState(
    initialPresetMatch ? initialPresetMatch.name : "Custom"
  );
  const [latInput, setLatInput] = useState(String(Number(initialLat).toFixed(6)));
  const [lngInput, setLngInput] = useState(String(Number(initialLng).toFixed(6)));
  const [kInput, setKInput] = useState(String(latestK ?? 10));

  const [comparison, setComparison] = useState(latestComparison || null);
  const [benchLoading, setBenchLoading] = useState(!latestComparison);
  const [benchError, setBenchError] = useState(null);

  const [resData, setResData] = useState([]);
  const [resLoading, setResLoading] = useState(true);
  const [resError, setResError] = useState(null);

  const runLiveBenchmark = useCallback(
    async (lat, lng, k) => {
      setBenchLoading(true);
      setBenchError(null);

      try {
        const data = await fetchBenchmarkComparison(lat, lng, k, 10);
        setComparison(data);
        onComparisonReady?.(data, { latitude: lat, longitude: lng }, k);
      } catch (err) {
        setBenchError(err.message || "Could not run benchmark on backend.");
      } finally {
        setBenchLoading(false);
      }
    },
    [onComparisonReady]
  );

  const loadResolutionExperiment = useCallback(async () => {
    setResLoading(true);
    setResError(null);

    try {
      const data = await fetchResolutionExperiment();
      setResData(Array.isArray(data) ? data : []);
    } catch (err) {
      setResError(err.message || "Could not load resolution experiment.");
    } finally {
      setResLoading(false);
    }
  }, []);

  // Load real backend data on mount (avoid hardcoded benchmarks).
  useEffect(() => {
    let active = true;

    async function fetchInitialResolution() {
      try {
        const data = await fetchResolutionExperiment();
        if (active) {
          setResData(Array.isArray(data) ? data : []);
          setResError(null);
        }
      } catch (err) {
        if (active) {
          setResError(err.message || "Could not load resolution experiment.");
        }
      } finally {
        if (active) {
          setResLoading(false);
        }
      }
    }

    async function fetchInitialBenchmark() {
      try {
        const data = await fetchBenchmarkComparison(
          initialLat,
          initialLng,
          latestK ?? 10,
          10
        );
        if (active) {
          setComparison(data);
          setBenchError(null);
          onComparisonReady?.(
            data,
            { latitude: initialLat, longitude: initialLng },
            latestK ?? 10
          );
        }
      } catch (err) {
        if (active) {
          setBenchError(err.message || "Could not run benchmark on backend.");
        }
      } finally {
        if (active) {
          setBenchLoading(false);
        }
      }
    }

    fetchInitialResolution();
    if (!latestComparison) {
      fetchInitialBenchmark();
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handlePresetChange(name) {
    setSelectedPreset(name);
    const preset = HYDERABAD_PRESETS.find((p) => p.name === name);
    if (preset) {
      setLatInput(String(preset.latitude));
      setLngInput(String(preset.longitude));
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    const lat = Number(latInput);
    const lng = Number(lngInput);
    const k = Number(kInput);

    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180 ||
      !Number.isInteger(k) ||
      k < 1 ||
      k > 100
    ) {
      setBenchError("Enter valid coordinates (lat -90..90, lng -180..180) and integer K (1..100).");
      return;
    }

    runLiveBenchmark(lat, lng, k);
  }

  const brute = comparison?.comparison?.bruteForce;
  const h3 = comparison?.comparison?.h3;
  const perf = comparison?.performance;

  const speedup = perf?.speedup;
  const reductionPct = perf?.distanceCalculationReductionPercent ?? 0;

  const cellsSkippedPct =
    h3?.totalOccupiedCells > 0
      ? Math.max(
          0,
          (1 - h3.occupiedCellsExamined / h3.totalOccupiedCells) * 100
        )
      : 0;

  const sameResults =
    brute?.results &&
    h3?.results &&
    brute.results.length === h3.results.length &&
    brute.results.every((driver, index) => {
      const other = h3.results[index];
      return (
        driver.driver_id === other.driver_id &&
        Math.abs(Number(driver.distanceKm) - Number(other.distanceKm)) <= 1e-9
      );
    });

  // Chart 1: Execution Time (Average & Median)
  const execTimeChart =
    brute && h3
      ? [
          {
            metric: "Average Time",
            "Brute Force": Number(brute.averageExecutionTimeMs || 0),
            "H3 Search": Number(h3.averageExecutionTimeMs || 0),
          },
          {
            metric: "Median Time",
            "Brute Force": Number(brute.medianExecutionTimeMs || 0),
            "H3 Search": Number(h3.medianExecutionTimeMs || 0),
          },
        ]
      : [];

  // Chart 2: Per-Trial Execution Time Profile
  const trialProfileData =
    brute?.individualTimesMs && h3?.individualTimesMs
      ? brute.individualTimesMs.map((bruteTime, i) => ({
          trial: `Trial ${i + 1}`,
          "Brute Force": Number(bruteTime),
          "H3 Search": Number(h3.individualTimesMs[i] ?? 0),
        }))
      : [];

  // Chart 3: Distance Calculations & Candidates Examined
  const calcComparisonData =
    brute && h3
      ? [
          {
            name: "Brute Force",
            "Distance Calcs": Number(brute.distanceCalculations || 0),
            fill: "#f59e0b",
          },
          {
            name: "H3 Search",
            "Distance Calcs": Number(h3.distanceCalculations || 0),
            fill: "#2563eb",
          },
        ]
      : [];

  // Chart 4: Resolution Experiment (Res 6–10)
  const resolutionChartData = resData.map((row) => ({
    label: `Res ${row.resolution}`,
    resolution: row.resolution,
    totalCells: row.totalCells,
    avgDrivers: row.averageDriversPerCell,
  }));

  const speedupRatioPct =
    brute?.medianExecutionTimeMs > 0 && h3?.medianExecutionTimeMs > 0
      ? Math.min(
          100,
          Math.max(
            4,
            ((brute.medianExecutionTimeMs - h3.medianExecutionTimeMs) /
              brute.medianExecutionTimeMs) *
              100
          )
        )
      : 0;

  return (
    <div className="page-enter">
      <div className="page-header">
        <div className="page-header-copy">
          <div className="eyebrow-badge">
            <BarChart3 size={13} aria-hidden="true" />
            <span>Live Backend Benchmarks</span>
          </div>
          <h1>
            Performance <span className="text-accent">Analytics</span>
          </h1>
          <p>
            Interactive Recharts visualizations powered strictly by live responses from <code>/api/benchmark/compare</code> and <code>/api/resolution-experiment</code>.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              loadResolutionExperiment();
              const lat = Number(latInput);
              const lng = Number(lngInput);
              const k = Number(kInput);
              if (Number.isFinite(lat) && Number.isFinite(lng) && Number.isInteger(k)) {
                runLiveBenchmark(lat, lng, k);
              }
            }}
            disabled={benchLoading || resLoading}
          >
            <RefreshCw size={15} className={benchLoading || resLoading ? "spinner" : ""} aria-hidden="true" />
            <span>Refresh Live Data</span>
          </button>
        </div>
      </div>

      {/* BENCHMARK CONFIGURATION */}
      <section className="card benchmark-controls-card" aria-label="Benchmark parameters">
        <div className="card-header">
          <div>
            <div className="card-title">
              <span className="card-title-icon" aria-hidden="true">
                <Activity size={16} />
              </span>
              <span>Run Live Comparison Benchmark</span>
            </div>
            <p className="card-subtitle">
              10 alternating warmup-adjusted trials comparing Brute Force vs H3 Search (25 km radius)
            </p>
          </div>
          {comparison?.pickup && (
            <span className="badge badge-slate tabular-nums">
              Last run: {Number(comparison.pickup.latitude).toFixed(4)},{" "}
              {Number(comparison.pickup.longitude).toFixed(4)} · K={comparison.requestedK}
            </span>
          )}
        </div>

        <div className="card-body">
          <form className="benchmark-form-grid" onSubmit={handleFormSubmit}>
            <div className="field">
              <label htmlFor="bench-preset">Hyderabad Preset</label>
              <select
                id="bench-preset"
                className="select"
                value={selectedPreset}
                onChange={(e) => handlePresetChange(e.target.value)}
              >
                {HYDERABAD_PRESETS.map((preset) => (
                  <option key={preset.name} value={preset.name}>
                    {preset.name} ({preset.latitude.toFixed(4)}, {preset.longitude.toFixed(4)})
                  </option>
                ))}
                <option value="Custom">Custom coordinates</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="bench-lat">Latitude</label>
              <input
                id="bench-lat"
                type="number"
                step="any"
                className="input tabular-nums"
                value={latInput}
                onChange={(e) => {
                  setLatInput(e.target.value);
                  setSelectedPreset("Custom");
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="bench-lng">Longitude</label>
              <input
                id="bench-lng"
                type="number"
                step="any"
                className="input tabular-nums"
                value={lngInput}
                onChange={(e) => {
                  setLngInput(e.target.value);
                  setSelectedPreset("Custom");
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="bench-k">Drivers (K)</label>
              <input
                id="bench-k"
                type="number"
                min="1"
                max="100"
                step="1"
                className="input tabular-nums"
                value={kInput}
                onChange={(e) => setKInput(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={benchLoading} style={{ height: 40 }}>
              {benchLoading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  <span>Running...</span>
                </>
              ) : (
                <>
                  <Play size={14} aria-hidden="true" />
                  <span>Run Benchmark</span>
                </>
              )}
            </button>
          </form>

          {benchError && (
            <div className="alert alert-error" style={{ marginTop: 14 }} role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <span>{benchError}</span>
            </div>
          )}
        </div>
      </section>

      {/* KPI STRIP */}
      <section className="metrics-grid" aria-label="Benchmark key metrics">
        <MetricCard
          icon={Zap}
          label="Median Speedup"
          value={speedup != null ? `${Number(speedup).toFixed(2)}×` : "—"}
          subtitle="Brute Force ÷ H3 median time"
          tone="blue"
          loading={benchLoading && !comparison}
        />

        <MetricCard
          icon={TrendingDown}
          label="Distance Calc Reduction"
          value={perf?.distanceCalculationReductionPercent != null ? `${Number(reductionPct).toFixed(2)}%` : "—"}
          subtitle={
            brute && h3
              ? `${formatNumber(h3.distanceCalculations)} vs ${formatNumber(brute.distanceCalculations)}`
              : "Awaiting benchmark"
          }
          tone="green"
          loading={benchLoading && !comparison}
        />

        <MetricCard
          icon={Clock}
          label="H3 Median Time"
          value={h3 ? formatTimeMs(h3.medianExecutionTimeMs, 3) : "—"}
          subtitle={brute ? `Brute Force: ${formatTimeMs(brute.medianExecutionTimeMs, 3)}` : "10 trials median"}
          tone="sky"
          loading={benchLoading && !comparison}
        />

        <MetricCard
          icon={Hexagon}
          label="Cells Examined"
          value={h3 ? `${formatNumber(h3.occupiedCellsExamined)} / ${formatNumber(h3.totalOccupiedCells)}` : "—"}
          subtitle={h3 ? `Expanded across ${h3.ringsExamined} rings` : "Resolution 8 spatial index"}
          tone="purple"
          loading={benchLoading && !comparison}
        />
      </section>

      {/* CHARTS GRID */}
      <div className="charts-grid">
        {/* CHART 1: Execution Time */}
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">H3 vs Brute Force Execution Time</div>
              <p className="card-subtitle">Average and median execution latency in milliseconds (lower is better)</p>
            </div>
          </div>
          <div className="card-body">
            {benchLoading && !comparison ? (
              <div className="chart-loading-overlay">
                <span className="spinner" aria-hidden="true" />
                <span>Running live benchmark trials...</span>
              </div>
            ) : execTimeChart.length === 0 ? (
              <div className="chart-loading-overlay">Run a benchmark to visualize execution times.</div>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={execTimeChart} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="metric" tick={{ fontSize: 12.5, fill: "#475569" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11.5, fill: "#64748b" }} axisLine={false} tickLine={false} width={54} unit=" ms" />
                    <Tooltip content={<ChartTooltip formatter={(v) => `${Number(v).toFixed(4)} ms`} />} />
                    <Legend wrapperStyle={{ fontSize: 12.5, paddingTop: 8 }} />
                    <Bar dataKey="Brute Force" fill="#f59e0b" radius={[7, 7, 0, 0]} maxBarSize={58} />
                    <Bar dataKey="H3 Search" fill="#2563eb" radius={[7, 7, 0, 0]} maxBarSize={58} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* CHART 2: Distance Calculation Comparison */}
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Distance Calculation Comparison</div>
              <p className="card-subtitle">Total Haversine evaluations required per search request</p>
            </div>
          </div>
          <div className="card-body">
            {benchLoading && !comparison ? (
              <div className="chart-loading-overlay">
                <span className="spinner" aria-hidden="true" />
                <span>Measuring distance evaluations...</span>
              </div>
            ) : calcComparisonData.length === 0 ? (
              <div className="chart-loading-overlay">Run a benchmark to compare distance calculations.</div>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={calcComparisonData} layout="vertical" margin={{ top: 10, right: 24, left: 10, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11.5, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 13, fill: "#0f172a", fontWeight: 600 }} axisLine={false} tickLine={false} width={96} />
                    <Tooltip content={<ChartTooltip formatter={(v) => `${Number(v).toLocaleString()} calcs`} />} />
                    <Bar dataKey="Distance Calcs" radius={[0, 8, 8, 0]} maxBarSize={48}>
                      {calcComparisonData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* CHART 3: Per-Trial Execution Time Profile */}
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Per-Trial Latency Stability</div>
              <p className="card-subtitle">Actual execution time across each alternating benchmark trial</p>
            </div>
          </div>
          <div className="card-body">
            {trialProfileData.length === 0 ? (
              <div className="chart-loading-overlay">
                {benchLoading ? "Collecting trial timings..." : "No trial data loaded yet."}
              </div>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trialProfileData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="trial" tick={{ fontSize: 11.5, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11.5, fill: "#64748b" }} axisLine={false} tickLine={false} width={54} />
                    <Tooltip content={<ChartTooltip formatter={(v) => `${Number(v).toFixed(4)} ms`} />} />
                    <Legend wrapperStyle={{ fontSize: 12.5, paddingTop: 8 }} />
                    <Line
                      type="monotone"
                      dataKey="Brute Force"
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="H3 Search"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* CHART 4: Speedup & Efficiency Improvements */}
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Speedup & Efficiency Improvements</div>
              <p className="card-subtitle">Live pruning ratios derived from current benchmark results</p>
            </div>
            {comparison && (
              <span className={`badge ${sameResults ? "badge-green" : "badge-danger"}`}>
                {sameResults ? (
                  <>
                    <CheckCircle2 size={13} aria-hidden="true" />
                    Exact Match
                  </>
                ) : (
                  <>
                    <AlertCircle size={13} aria-hidden="true" />
                    Mismatch
                  </>
                )}
              </span>
            )}
          </div>
          <div className="card-body">
            {!comparison ? (
              <div className="chart-loading-overlay">
                {benchLoading ? "Computing efficiency ratios..." : "Run a benchmark to view efficiency metrics."}
              </div>
            ) : (
              <div className="efficiency-bars">
                <div className="eff-bar-item">
                  <div className="eff-bar-top">
                    <span>Distance Calculations Avoided</span>
                    <strong>{Number(reductionPct).toFixed(2)}%</strong>
                  </div>
                  <div className="eff-track">
                    <div
                      className="eff-fill eff-fill-green"
                      style={{ width: `${Math.max(0, Math.min(100, Number(reductionPct)))}%` }}
                    />
                  </div>
                </div>

                <div className="eff-bar-item">
                  <div className="eff-bar-top">
                    <span>Occupied H3 Cells Pruned (Skipped)</span>
                    <strong>{cellsSkippedPct.toFixed(2)}%</strong>
                  </div>
                  <div className="eff-track">
                    <div
                      className="eff-fill eff-fill-blue"
                      style={{ width: `${cellsSkippedPct}%` }}
                    />
                  </div>
                </div>

                <div className="eff-bar-item">
                  <div className="eff-bar-top">
                    <span>Median Execution Time Saved</span>
                    <strong>{speedupRatioPct.toFixed(1)}%</strong>
                  </div>
                  <div className="eff-track">
                    <div
                      className="eff-fill eff-fill-amber"
                      style={{ width: `${speedupRatioPct}%` }}
                    />
                  </div>
                </div>

                <div className="inline-stats-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginTop: 6 }}>
                  <div className="inline-stat-box">
                    <span>Measured Speedup</span>
                    <strong className="tabular-nums" style={{ color: "var(--primary)" }}>
                      {speedup != null ? `${Number(speedup).toFixed(2)}×` : "—"}
                    </strong>
                  </div>
                  <div className="inline-stat-box">
                    <span>Rings Expanded</span>
                    <strong className="tabular-nums">{formatNumber(h3?.ringsExamined)}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* CHART 5: H3 Resolution Experiment (Resolutions 6–10) */}
        <section className="card chart-span-2">
          <div className="card-header">
            <div>
              <div className="card-title">H3 Resolution Experiment (Resolutions 6–10)</div>
              <p className="card-subtitle">
                Live trade-off between total occupied cells and average drivers per cell from <code>/api/resolution-experiment</code>
              </p>
            </div>
            <span className="badge badge-blue">Production uses Resolution 8</span>
          </div>
          <div className="card-body">
            {resError && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>{resError}</span>
              </div>
            )}

            {resLoading ? (
              <div className="chart-loading-overlay">
                <span className="spinner" aria-hidden="true" />
                <span>Indexing drivers across H3 resolutions 6–10 on backend...</span>
              </div>
            ) : (
              !resError && (
                <>
                  <div className="chart-container" style={{ marginBottom: 20 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={resolutionChartData} margin={{ top: 10, right: 20, left: 4, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 12.5, fill: "#475569", fontWeight: 600 }} axisLine={false} tickLine={false} />
                        <YAxis
                          yAxisId="left"
                          tick={{ fontSize: 11.5, fill: "#2563eb" }}
                          axisLine={false}
                          tickLine={false}
                          width={58}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 11.5, fill: "#059669" }}
                          axisLine={false}
                          tickLine={false}
                          width={54}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip
                              formatter={(value, name) =>
                                name.includes("Avg")
                                  ? `${Number(value).toFixed(2)} drivers/cell`
                                  : `${Number(value).toLocaleString()} cells`
                              }
                            />
                          }
                        />
                        <Legend wrapperStyle={{ fontSize: 12.5, paddingTop: 8 }} />
                        <Bar
                          yAxisId="left"
                          dataKey="totalCells"
                          name="Total Occupied Cells"
                          fill="#3b82f6"
                          radius={[7, 7, 0, 0]}
                          maxBarSize={64}
                        >
                          {resolutionChartData.map((entry) => (
                            <Cell
                              key={entry.resolution}
                              fill={entry.resolution === 8 ? "#1d4ed8" : "#93c5fd"}
                            />
                          ))}
                        </Bar>
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="avgDrivers"
                          name="Avg Drivers / Cell"
                          stroke="#059669"
                          strokeWidth={3}
                          dot={{ r: 5, fill: "#059669", stroke: "#ffffff", strokeWidth: 2 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Resolution</th>
                          <th>Total Drivers</th>
                          <th>Total Occupied Cells</th>
                          <th>Avg Drivers / Cell</th>
                          <th>Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resData.map((row) => (
                          <tr key={row.resolution} className={row.resolution === 8 ? "active-row" : ""}>
                            <td className="metric-name">Resolution {row.resolution}</td>
                            <td className="tabular-nums">{formatNumber(row.totalDrivers)}</td>
                            <td className="col-h3 tabular-nums">{formatNumber(row.totalCells)}</td>
                            <td className="tabular-nums">{Number(row.averageDriversPerCell).toFixed(2)}</td>
                            <td>
                              {row.resolution === 8 ? (
                                <span className="badge badge-blue">Selected Default</span>
                              ) : row.resolution < 8 ? (
                                <span className="badge badge-slate">Coarser cells</span>
                              ) : (
                                <span className="badge badge-slate">Finer cells</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            )}
          </div>
        </section>
      </div>

      {/* DETAILED COMPARISON TABLE */}
      {brute && h3 && (
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Full Algorithm Comparison Table</div>
              <p className="card-subtitle">
                Exact side-by-side output from the most recent benchmark run (10 alternating trials)
              </p>
            </div>
          </div>
          <div className="card-body">
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Brute Force</th>
                    <th>H3 Spatial Search</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="metric-name">Average execution time</td>
                    <td className="col-brute tabular-nums">{formatTimeMs(brute.averageExecutionTimeMs)}</td>
                    <td className="col-h3 tabular-nums">{formatTimeMs(h3.averageExecutionTimeMs)}</td>
                  </tr>
                  <tr>
                    <td className="metric-name">Median execution time</td>
                    <td className="col-brute tabular-nums">{formatTimeMs(brute.medianExecutionTimeMs)}</td>
                    <td className="col-h3 tabular-nums">{formatTimeMs(h3.medianExecutionTimeMs)}</td>
                  </tr>
                  <tr>
                    <td className="metric-name">Distance calculations</td>
                    <td className="col-brute tabular-nums">{formatNumber(brute.distanceCalculations)}</td>
                    <td className="col-h3 tabular-nums">{formatNumber(h3.distanceCalculations)}</td>
                  </tr>
                  <tr>
                    <td className="metric-name">Candidates examined</td>
                    <td className="col-brute tabular-nums">{formatNumber(brute.candidatesExamined)}</td>
                    <td className="col-h3 tabular-nums">{formatNumber(h3.candidatesExamined)}</td>
                  </tr>
                  <tr>
                    <td className="metric-name">Occupied cells examined</td>
                    <td>Not applicable</td>
                    <td className="col-h3 tabular-nums">
                      {formatNumber(h3.occupiedCellsExamined)} of {formatNumber(h3.totalOccupiedCells)}
                    </td>
                  </tr>
                  <tr>
                    <td className="metric-name">Rings examined</td>
                    <td>Not applicable</td>
                    <td className="col-h3 tabular-nums">{formatNumber(h3.ringsExamined)}</td>
                  </tr>
                  <tr>
                    <td className="metric-name">Results found</td>
                    <td className="tabular-nums">{formatNumber(brute.resultsFound)}</td>
                    <td className="tabular-nums">{formatNumber(h3.resultsFound)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default Performance;
