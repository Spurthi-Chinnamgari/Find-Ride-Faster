import { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Compass,
  Hexagon,
  MapPin,
  Radar,
  Ruler,
} from "lucide-react";

const WORKFLOW_STEPS = [
  {
    id: 1,
    step: "STEP 01",
    title: "Pickup Location Selection",
    shortDesc: "User picks coordinates on the Hyderabad map and sets K.",
    icon: MapPin,
    detail:
      "The user clicks anywhere on the interactive Hyderabad map (or picks a landmark preset like Banjara Hills or Hitech City) and chooses K between 1 and 100. The frontend validates latitude, longitude, and K before sending a request to GET /api/search/h3.",
    code: `// Request sent from Dashboard
GET /api/search/h3
  ?lat=17.4156
  &lng=78.4347
  &k=10`,
  },
  {
    id: 2,
    step: "STEP 02",
    title: "H3 Cell Indexing",
    shortDesc: "Coordinates map to a Resolution 8 hexagonal cell ID.",
    icon: Hexagon,
    detail:
      "At server startup, every simulated driver in Hyderabad is indexed into an in-memory Map keyed by its Uber H3 Resolution 8 cell ID. Each occupied cell also caches its center coordinate and bounding radius (cellRadiusKm) for fast pruning. When a pickup arrives, latLngToCell locates its origin hexagon in O(1) time.",
    code: `// Map pickup point to H3 origin cell
const originCell = latLngToCell(
  pickup.latitude,
  pickup.longitude,
  8 // Resolution 8
);`,
  },
  {
    id: 3,
    step: "STEP 03",
    title: "Neighbouring Cell Search",
    shortDesc: "Expand outward ring-by-ring using gridDisk.",
    icon: Radar,
    detail:
      "Starting from ring 0 (origin cell), the algorithm expands outward using gridDisk(originCell, ring). Already-visited cells and empty cells are skipped immediately. Only occupied cells containing drivers are examined.",
    code: `for (let ring = 0; ; ring++) {
  const diskCells = gridDisk(originCell, ring);
  for (const cell of diskCells) {
    if (visited.has(cell)) continue;
    const driversInCell = spatialIndex.get(cell);
    if (!driversInCell) continue;
    // Evaluate drivers inside this cell
  }
}`,
  },
  {
    id: 4,
    step: "STEP 04",
    title: "Exact Haversine Distance",
    shortDesc: "Compute great-circle distance in km on Earth's sphere.",
    icon: Ruler,
    detail:
      "For each driver inside an examined occupied cell, exact spherical distance is computed using the Haversine formula (Earth radius = 6,371 km). Any driver beyond the 25 km max search radius is filtered out. Cell lower-bound pruning guarantees no closer driver can hide in an unvisited cell.",
    code: `const dLat = toRad(lat2 - lat1);
const dLon = toRad(lon2 - lon1);
const a = Math.sin(dLat / 2) ** 2 +
  Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
  Math.sin(dLon / 2) ** 2;
const km = 6371 * 2 * Math.atan2(
  Math.sqrt(a), Math.sqrt(1 - a)
);`,
  },
  {
    id: 5,
    step: "STEP 05",
    title: "Return Nearest K Drivers",
    shortDesc: "Sort candidates and halt once optimality is guaranteed.",
    icon: CheckCircle2,
    detail:
      "After each ring, candidates are sorted by distance and trimmed to K. The search stops as soon as K drivers are found and every unvisited occupied cell's lower-bound distance exceeds the Kth driver's distance—producing 100% identical results to Brute Force while doing far fewer calculations.",
    code: `const kthDistance = candidates[k - 1].distanceKm;
const guaranteed =
  candidates.length === k &&
  nearestUnvisitedLowerBound > kthDistance;

if (noUnvisitedWithinRadius || guaranteed) {
  break;
}`,
  },
];

// Generate hexagonal grid coordinates for interactive SVG ring diagram
function buildHexGrid(radius = 22) {
  const hexes = [];
  const sqrt3 = Math.sqrt(3);

  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const s = -q - r;
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      if (ring > 2) continue;

      const cx = 170 + radius * sqrt3 * (q + r / 2);
      const cy = 145 + radius * 1.5 * r;

      const points = Array.from({ length: 6 }, (_, i) => {
        const angle = (Math.PI / 180) * (60 * i - 30);
        return `${(cx + radius * 0.92 * Math.cos(angle)).toFixed(1)},${(
          cy +
          radius * 0.92 * Math.sin(angle)
        ).toFixed(1)}`;
      }).join(" ");

      hexes.push({ id: `${q},${r}`, cx, cy, ring, points });
    }
  }

  return hexes;
}

const HEX_GRID = buildHexGrid(24);

const TECH_STACK = [
  {
    category: "Frontend",
    name: "React 19 + Vite",
    desc: "Fast component-driven SPA with responsive SaaS architecture and hash routing.",
  },
  {
    category: "Mapping",
    name: "Leaflet + React Leaflet",
    desc: "Interactive Hyderabad map with custom vector markers, tile switching, and route bounds.",
  },
  {
    category: "Analytics",
    name: "Recharts",
    desc: "Interactive responsive charts visualizing live backend benchmark & resolution metrics.",
  },
  {
    category: "Icons & Design",
    name: "Lucide React + CSS Tokens",
    desc: "Accessible iconography, clean blue SaaS design system, and subtle animations.",
  },
  {
    category: "Backend API",
    name: "Node.js + Express 5",
    desc: "RESTful API serving spatial searches, driver datasets, and 10-trial benchmarks.",
  },
  {
    category: "Spatial Index",
    name: "Uber H3 (h3-js)",
    desc: "Hierarchical hexagonal global grid indexing drivers at Resolution 8 with gridDisk search.",
  },
  {
    category: "Geometry",
    name: "Haversine Formula",
    desc: "Exact spherical distance calculation and per-cell lower-bound pruning guarantees.",
  },
  {
    category: "Data & Testing",
    name: "CSV + Node Test Runner",
    desc: "Simulated Hyderabad driver dataset verified with 432 automated H3 vs Brute Force tests.",
  },
];

function HowItWorks({ onNavigate }) {
  const [activeStepId, setActiveStepId] = useState(1);
  const [activeRing, setActiveRing] = useState(1);

  const activeStep =
    WORKFLOW_STEPS.find((step) => step.id === activeStepId) || WORKFLOW_STEPS[0];

  return (
    <div className="page-enter">
      <div className="page-header">
        <div className="page-header-copy">
          <div className="eyebrow-badge">
            <Hexagon size={13} aria-hidden="true" />
            <span>Architecture & Algorithm Guide</span>
          </div>
          <h1>
            How <span className="text-accent">FindRideFaster</span> Works
          </h1>
          <p>
            A step-by-step look at how Uber H3 hexagonal spatial indexing and lower-bound cell pruning locate the exact nearest K drivers around any Hyderabad pickup point.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate("performance")}
          >
            <BarChart3 size={15} aria-hidden="true" />
            <span>See Live Benchmarks</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate("dashboard")}
          >
            <Compass size={15} aria-hidden="true" />
            <span>Try the Map</span>
          </button>
        </div>
      </div>

      {/* ALGORITHM WORKFLOW DIAGRAM */}
      <section className="card" aria-label="Algorithm workflow diagram">
        <div className="card-header">
          <div>
            <div className="card-title">Algorithm Workflow Diagram</div>
            <p className="card-subtitle">Click any stage below to inspect the implementation details</p>
          </div>
        </div>

        <div className="card-body">
          <div className="workflow-diagram" role="tablist" aria-label="H3 search steps">
            {WORKFLOW_STEPS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = item.id === activeStepId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`workflow-node ${isActive ? "active" : ""}`}
                  onClick={() => setActiveStepId(item.id)}
                >
                  <div className="workflow-node-top">
                    <span className="workflow-step-num">{item.step}</span>
                    <span className="workflow-node-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.shortDesc}</p>
                  {idx < WORKFLOW_STEPS.length - 1 && (
                    <ChevronRight className="workflow-arrow" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="step-detail-card" role="tabpanel">
            <div>
              <span className="badge badge-blue" style={{ marginBottom: 10 }}>
                {activeStep.step}
              </span>
              <h3>{activeStep.title}</h3>
              <p>{activeStep.detail}</p>
              {activeStepId < WORKFLOW_STEPS.length && (
                <button
                  type="button"
                  className="btn btn-soft"
                  style={{ marginTop: 14 }}
                  onClick={() => setActiveStepId(activeStepId + 1)}
                >
                  <span>Next Step</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <pre className="code-snippet">
              <code>{activeStep.code}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* VISUAL HEX RING EXPANSION + HAVERSINE */}
      <div className="hiw-two-col">
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Interactive H3 Ring Expansion</div>
              <p className="card-subtitle">How <code>gridDisk(originCell, ring)</code> scans neighbouring cells</p>
            </div>
          </div>
          <div className="card-body hex-demo">
            <svg
              viewBox="0 0 340 290"
              className="hex-svg"
              role="img"
              aria-label={`H3 hexagon ring expansion diagram showing up to ring ${activeRing}`}
            >
              {HEX_GRID.map((hex) => {
                let fill = "#f1f5f9";
                let stroke = "#cbd5e1";
                let textFill = "#64748b";

                if (hex.ring === 0) {
                  fill = "#2563eb";
                  stroke = "#1d4ed8";
                  textFill = "#ffffff";
                } else if (hex.ring <= activeRing) {
                  if (hex.ring === 1) {
                    fill = "#93c5fd";
                    stroke = "#3b82f6";
                    textFill = "#1e3a8a";
                  } else {
                    fill = "#dbeafe";
                    stroke = "#60a5fa";
                    textFill = "#1d4ed8";
                  }
                }

                return (
                  <g key={hex.id}>
                    <polygon
                      points={hex.points}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="1.5"
                      style={{ transition: "fill 0.25s ease, stroke 0.25s ease" }}
                    />
                    <text
                      x={hex.cx}
                      y={hex.cy + 4}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill={textFill}
                      fontFamily="Inter, sans-serif"
                    >
                      {hex.ring === 0 ? "R0" : `R${hex.ring}`}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="hex-ring-controls" role="group" aria-label="Select H3 ring radius">
              {[0, 1, 2].map((ring) => (
                <button
                  key={ring}
                  type="button"
                  className={`preset-chip ${activeRing === ring ? "active" : ""}`}
                  onClick={() => setActiveRing(ring)}
                >
                  Ring {ring} ({1 + 3 * ring * (ring + 1)} cells)
                </button>
              ))}
            </div>

            <p style={{ fontSize: 12.5, color: "var(--text-muted)", textAlign: "center", maxWidth: 320 }}>
              Ring 0 checks the pickup cell alone. Ring 1 expands to 7 cells, Ring 2 expands to 19 cells, skipping empty cells instantaneously via the Hash Map index.
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Haversine Great-Circle Distance</div>
              <p className="card-subtitle">Exact spherical distance calculation between pickup & driver</p>
            </div>
          </div>
          <div className="card-body">
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.65 }}>
              Because latitude and longitude sit on a curved sphere, straight-line Euclidean math introduces error. FindRideFaster computes exact surface distance using the Haversine formula:
            </p>

            <div className="formula-box">
              a = sin²(Δφ / 2) + cos(φ₁) · cos(φ₂) · sin²(Δλ / 2)
              <br />
              c = 2 · atan2(√a, √(1 − a))
              <br />
              d = R · c &nbsp;&nbsp;(where R = 6,371 km)
            </div>

            <ul style={{ margin: "12px 0 0", paddingLeft: 18, color: "var(--text-secondary)", fontSize: 13.5, lineHeight: 1.75 }}>
              <li>
                <strong>Exactness guarantee:</strong> Each occupied H3 cell stores its maximum center-to-vertex distance (<code>cellRadiusKm</code>).
              </li>
              <li>
                <strong>Lower bound:</strong> <code>max(0, centerDistance - cellRadiusKm - 0.001)</code> ensures we never prune a cell that could beat our current Kth driver.
              </li>
              <li>
                <strong>Result verification:</strong> Automated backend tests verify identical ordering and distances (&lt; 1e−9 km tolerance) against Brute Force.
              </li>
            </ul>
          </div>
        </section>
      </div>

      {/* BRUTE FORCE VS H3 COMPARISON */}
      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Brute Force vs H3 Spatial Indexing</div>
            <p className="card-subtitle">Why hexagonal indexing dramatically reduces wasted work</p>
          </div>
        </div>
        <div className="card-body">
          <div className="compare-cards">
            <div className="compare-card">
              <h3>
                <span>Brute Force Search</span>
                <span className="badge badge-amber">O(N) Full Scan</span>
              </h3>
              <ul>
                <li>Loops through every single driver in the city dataset.</li>
                <li>Runs Haversine trigonometry on drivers tens of kilometers away.</li>
                <li>Sorts all drivers inside the 25 km radius before slicing top K.</li>
                <li>Simple baseline for accuracy checks, expensive as fleet grows.</li>
              </ul>
            </div>

            <div className="compare-card highlight">
              <h3>
                <span>H3 Spatial Index Search</span>
                <span className="badge badge-blue">Pruned Ring Scan</span>
              </h3>
              <ul>
                <li>Groups drivers into Resolution 8 hexagonal buckets at startup.</li>
                <li>Checks pickup cell and expands outward ring-by-ring with <code>gridDisk</code>.</li>
                <li>Skips empty cells instantly and avoids far-away driver evaluations.</li>
                <li>Guarantees 100% identical nearest K drivers using lower-bound stopping.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* TECHNOLOGY STACK */}
      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Technology Stack</div>
            <p className="card-subtitle">Modern full-stack tooling powering FindRideFaster</p>
          </div>
        </div>
        <div className="card-body">
          <div className="tech-grid">
            {TECH_STACK.map((tech) => (
              <article className="tech-card" key={tech.name}>
                <div className="tech-category">{tech.category}</div>
                <h4>{tech.name}</h4>
                <p>{tech.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default HowItWorks;
