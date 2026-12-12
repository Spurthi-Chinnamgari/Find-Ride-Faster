
import test from "node:test";
import assert from "node:assert/strict";

import { loadDrivers } from "../src/services/driverService.js";
import { addH3Indexes } from "../src/services/h3Service.js";

import {
  buildSpatialIndex,
  buildCellMetadata,
} from "../src/services/spatialIndexService.js";

import { bruteForceSearch } from "../src/algorithms/bruteForce.js";
import { h3Search } from "../src/algorithms/h3Search.js";

// Repeatable pseudo-random number generator
function createSeededRandom(seed) {
  let state = seed;

  return function () {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// Generate pickup locations within the driver dataset's bounding box
function generateRandomPickups(drivers, count, seed = 12345) {
  const random = createSeededRandom(seed);

  const latitudes = drivers.map((driver) => driver.latitude);
  const longitudes = drivers.map((driver) => driver.longitude);

  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);

  return Array.from({ length: count }, () => ({
    latitude: minLat + random() * (maxLat - minLat),
    longitude: minLng + random() * (maxLng - minLng),
  }));
}

// Compare H3 results against Brute Force
function compareSearchResults(
  indexedDrivers,
  spatialIndex,
  cellMetadata,
  pickup,
  k
) {
  const bruteResult = bruteForceSearch(
    indexedDrivers,
    pickup,
    k,
    25
  );

  const h3Result = h3Search(
    spatialIndex,
    cellMetadata,
    pickup,
    k,
    25
  );

  assert.equal(
    h3Result.results.length,
    bruteResult.results.length,
    `Result count mismatch at ${JSON.stringify(pickup)}, K=${k}`
  );

  for (let i = 0; i < bruteResult.results.length; i++) {
    assert.equal(
      h3Result.results[i].driver_id,
      bruteResult.results[i].driver_id,
      `Driver mismatch at ${JSON.stringify(pickup)}, K=${k}, position=${i}`
    );

    assert.ok(
      Math.abs(
        h3Result.results[i].distanceKm -
        bruteResult.results[i].distanceKm
      ) < 1e-9,
      `Distance mismatch at ${JSON.stringify(pickup)}, K=${k}, position=${i}`
    );
  }
}

// Shared setup for each test
async function setupSearchData() {
  const rawDrivers = await loadDrivers();
  const indexedDrivers = addH3Indexes(rawDrivers, 8);

  const spatialIndex = buildSpatialIndex(indexedDrivers);
  const cellMetadata = buildCellMetadata(spatialIndex);

  return {
    indexedDrivers,
    spatialIndex,
    cellMetadata,
  };
}

// Test 1: predefined pickup locations
test("H3 search should match Brute Force across multiple pickup locations", async () => {
  const {
    indexedDrivers,
    spatialIndex,
    cellMetadata,
  } = await setupSearchData();

  const pickupLocations = [
    { latitude: 17.42361, longitude: 78.45751 },
    { latitude: 17.45, longitude: 78.38 },
    { latitude: 17.5, longitude: 78.5 },
    { latitude: 17.8, longitude: 78.8 },
    { latitude: 17.35, longitude: 78.45 },
    { latitude: 17.55, longitude: 78.55 },
    { latitude: 17.6, longitude: 78.3 },
    { latitude: 17.4, longitude: 78.6 },
  ];

  const kValues = [1, 8, 20, 50];

  let totalComparisons = 0;

  for (const pickup of pickupLocations) {
    for (const k of kValues) {
      compareSearchResults(
        indexedDrivers,
        spatialIndex,
        cellMetadata,
        pickup,
        k
      );

      totalComparisons++;
    }
  }

  assert.equal(totalComparisons, 32);

  console.log(
    `Successfully compared ${totalComparisons} predefined H3 searches against Brute Force.`
  );
});

// Test 2: 100 repeatable random pickup locations
test("H3 search should match Brute Force across 100 random pickup locations", async () => {
  const {
    indexedDrivers,
    spatialIndex,
    cellMetadata,
  } = await setupSearchData();

  const pickupLocations = generateRandomPickups(
    indexedDrivers,
    100,
    12345
  );

  const kValues = [1, 8, 20, 50];

  let totalComparisons = 0;

  for (const pickup of pickupLocations) {
    for (const k of kValues) {
      compareSearchResults(
        indexedDrivers,
        spatialIndex,
        cellMetadata,
        pickup,
        k
      );

      totalComparisons++;
    }
  }

  assert.equal(totalComparisons, 400);

  console.log(
    `Successfully compared ${totalComparisons} randomized H3 searches against Brute Force.`
  );
});
