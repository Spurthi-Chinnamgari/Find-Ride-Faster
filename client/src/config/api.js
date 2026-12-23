export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

export const HYDERABAD_CENTER = [17.385, 78.4867];

export const HYDERABAD_PRESETS = [
  { name: "Banjara Hills", latitude: 17.4156, longitude: 78.4347 },
  { name: "Hitech City", latitude: 17.4435, longitude: 78.3772 },
  { name: "Gachibowli", latitude: 17.4401, longitude: 78.3489 },
  { name: "Charminar", latitude: 17.3616, longitude: 78.4747 },
  { name: "Secunderabad", latitude: 17.4399, longitude: 78.4983 },
  { name: "Jubilee Hills", latitude: 17.4319, longitude: 78.4073 },
];

async function requestJson(path, fallbackMessage) {
  const response = await fetch(`${API_BASE_URL}${path}`);
  let data;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || `${fallbackMessage} (HTTP ${response.status})`
    );
  }

  return data;
}

export function fetchHealth() {
  return requestJson("/api/health", "Backend health check failed");
}

export function fetchDriversData() {
  return requestJson("/api/drivers", "Failed to load drivers");
}

export function fetchIndexStats() {
  return requestJson("/api/index-stats", "Failed to load index stats");
}

export function fetchResolutionExperiment() {
  return requestJson(
    "/api/resolution-experiment",
    "Failed to load resolution experiment"
  );
}

export function fetchH3Search(latitude, longitude, k) {
  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
    k: String(k),
  });

  return requestJson(
    `/api/search/h3?${params.toString()}`,
    "H3 search failed"
  );
}

export function fetchBenchmarkComparison(latitude, longitude, k, trials = 10) {
  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
    k: String(k),
    trials: String(trials),
  });

  return requestJson(
    `/api/benchmark/compare?${params.toString()}`,
    "Performance comparison failed"
  );
}

export function formatTimeMs(value, decimals = 4) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "—";
  }

  return `${Number(value).toFixed(decimals)} ms`;
}

export function formatNumber(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "—";
  }

  return Number(value).toLocaleString();
}
