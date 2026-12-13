import {
  buildSpatialIndex,
  buildCellMetadata,
} from "./services/spatialIndexService.js";
import { compareResolutions } from "./services/resolutionExperiment.js";
import { bruteForceSearch } from "./algorithms/bruteForce.js";
import { benchmarkComparison } from "./services/benchmarkService.js";
import { h3Search } from "./algorithms/h3Search.js";
import express from "express";
import cors from "cors";

import { loadDrivers } from "./services/driverService.js";
import { addH3Indexes } from "./services/h3Service.js";

let cellMetadata = new Map();
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
let spatialIndex = new Map();
let drivers = [];

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "FindRideFaster backend is running",
  });
});

app.get("/api/drivers", (req, res) => {
  const publicDrivers = drivers.map(
    ({ driver_id, latitude, longitude }) => ({
      driver_id,
      latitude,
      longitude,
    })
  );

  res.json({
    totalDrivers: publicDrivers.length,
    drivers: publicDrivers,
  });
});

app.get("/api/index-stats", (req, res) => {
  res.json({
    totalDrivers: drivers.length,
    totalH3Cells: spatialIndex.size,
    resolution: 8,
  });
});

app.get("/api/resolution-experiment", (req, res) => {
  res.json(compareResolutions(
    drivers.map(({ driver_id, latitude, longitude }) => ({
      driver_id,
      latitude,
      longitude,
    }))
  ));
});



app.get("/api/search/brute-force", (req, res) => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lng);
  const k = Number(req.query.k);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180 ||
    !Number.isInteger(k) ||
    k < 1 ||
    k > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide valid lat, lng and k parameters.",
    });
  }

  const searchResult = bruteForceSearch(
    drivers,
    { latitude, longitude },
    k,
    25
  );

  res.json({
    algorithm: "Brute Force",
    pickup: { latitude, longitude },
    requestedK: k,
    maxRadiusKm: 25,
    resultsFound: searchResult.results.length,
    metrics: searchResult.metrics,
    results: searchResult.results,
  });
});


app.get("/api/search/h3", (req, res) => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lng);
  const k = Number(req.query.k);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180 ||
    !Number.isInteger(k) ||
    k < 1 ||
    k > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide valid lat, lng and k parameters.",
    });
  }

  const searchResult = h3Search(
  spatialIndex,
  cellMetadata,
  { latitude, longitude },
  k,
  25
);

  res.json({
    algorithm: "H3",
    pickup: { latitude, longitude },
    requestedK: k,
    maxRadiusKm: 25,
    resultsFound: searchResult.results.length,
    metrics: searchResult.metrics,
    results: searchResult.results,
  });
});


app.get("/api/benchmark/brute-force", (req, res) => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lng);
  const k = Number(req.query.k);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180 ||
    !Number.isInteger(k) ||
    k < 1 ||
    k > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide valid lat, lng and k parameters.",
    });
  }

  const result = benchmarkBruteForce(
    drivers,
    { latitude, longitude },
    k,
    10
  );

  res.json(result);
});


app.get("/api/benchmark/compare", (req, res) => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lng);
  const k = Number(req.query.k);

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180 ||
    !Number.isInteger(k) ||
    k < 1 ||
    k > 100
  ) {
    return res.status(400).json({
      error: "Invalid latitude, longitude, or K value.",
    });
  }

  const pickup = {
    latitude,
    longitude,
  };

  const benchmarkResults = benchmarkComparison(
  drivers,
  spatialIndex,
  cellMetadata,
  pickup,
  k,
  10
);

const bruteResult = benchmarkResults.bruteForce;
const h3Result = benchmarkResults.h3;

  const speedup =
    h3Result.medianExecutionTimeMs > 0
      ? bruteResult.medianExecutionTimeMs /
        h3Result.medianExecutionTimeMs
      : null;

  const calculationReduction =
    bruteResult.distanceCalculations > 0
      ? (
          (1 -
            h3Result.distanceCalculations /
              bruteResult.distanceCalculations) *
          100
        )
      : 0;

  res.json({
    pickup,
    requestedK: k,
    maxRadiusKm: 25,

    comparison: {
      bruteForce: bruteResult,
      h3: h3Result,
    },

    performance: {
      speedup: speedup === null ? null : Number(speedup.toFixed(2)),
      distanceCalculationReductionPercent:
        Number(calculationReduction.toFixed(2)),
    },
  });
});


async function startServer() {
  try {
    const rawDrivers = await loadDrivers();

    drivers = addH3Indexes(rawDrivers);
    spatialIndex = buildSpatialIndex(drivers);
    cellMetadata = buildCellMetadata(spatialIndex);

    console.log("Total H3 cells:", spatialIndex.size);
    console.log(`Loaded ${drivers.length} drivers`);
    console.log("Sample indexed driver:", drivers[0]);

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
  }
}

startServer();
