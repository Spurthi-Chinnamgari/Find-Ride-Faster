
import { performance } from "node:perf_hooks";

import {
  latLngToCell,
  gridDisk,
} from "h3-js";

const EARTH_RADIUS_KM = 6371;
const MAX_RADIUS_KM = 25;

function haversineDistance(lat1, lon1, lat2, lon2) {
  const toRadians = (degrees) => degrees * Math.PI / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
    Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );

  return EARTH_RADIUS_KM * c;
}


export function h3Search(
  spatialIndex,
  cellMetadata,
  pickup,
  k,
  maxRadiusKm = MAX_RADIUS_KM
) {
  const startTime = performance.now();

  // Identify the H3 cell containing the pickup location.
  const originCell = latLngToCell(
    pickup.latitude,
    pickup.longitude,
    8
  );

  const visitedCells = new Set();
  const candidates = [];

  let ringsExamined = 0;
  let occupiedCellsExamined = 0;
  let distanceCalculations = 0;

  // Calculate a lower bound for every occupied cell
// using metadata prepared when the server started.
const cellBounds = new Map();

for (const [cell, metadata] of cellMetadata) {
  const centerDistance = haversineDistance(
    pickup.latitude,
    pickup.longitude,
    metadata.centerLat,
    metadata.centerLng
  );

  const lowerBound = Math.max(
    0,
    centerDistance - metadata.cellRadiusKm - 0.001
  );

  cellBounds.set(cell, lowerBound);
}

  // Expand outward: ring 0, ring 1, ring 2, ...
  for (let ring = 0; ; ring++) {
    ringsExamined++;

    // gridDisk returns the origin cell and all cells
    // within the requested ring distance.
    const diskCells = gridDisk(originCell, ring);

    // Only process cells that have not been visited before.
    for (const cell of diskCells) {
      if (visitedCells.has(cell)) {
        continue;
      }

      visitedCells.add(cell);

      // Empty H3 cells have no drivers in our index.
      const driversInCell = spatialIndex.get(cell);

      if (!driversInCell) {
        continue;
      }

      occupiedCellsExamined++;

      // Calculate exact distances for drivers in this cell.
      for (const driver of driversInCell) {
        distanceCalculations++;

        const distanceKm = haversineDistance(
          pickup.latitude,
          pickup.longitude,
          driver.latitude,
          driver.longitude
        );

        if (distanceKm <= maxRadiusKm) {
          candidates.push({
            ...driver,
            distanceKm,
          });
        }
      }
    }

    // Keep only the nearest K candidates.
    candidates.sort(
      (a, b) => a.distanceKm - b.distanceKm
    );

    if (candidates.length > k) {
      candidates.length = k;
    }

    // Find the smallest possible distance to any
    // driver in an unvisited occupied cell.
    let nearestUnvisitedLowerBound = Infinity;

    for (const [cell, lowerBound] of cellBounds) {
      if (visitedCells.has(cell)) {
        continue;
      }

      nearestUnvisitedLowerBound = Math.min(
        nearestUnvisitedLowerBound,
        lowerBound
      );
    }

    const kthDistance =
      candidates.length === k
        ? candidates[k - 1].distanceKm
        : Infinity;

    // Stop if no unvisited cell can contain a driver
    // within the maximum search radius.
    const noUnvisitedCellWithinRadius =
      nearestUnvisitedLowerBound > maxRadiusKm;

    // Stop if we have K results and every unvisited
    // cell is guaranteed to be farther than the Kth driver.
    const kthResultIsGuaranteed =
      candidates.length === k &&
      nearestUnvisitedLowerBound > kthDistance;

    if (
      noUnvisitedCellWithinRadius ||
      kthResultIsGuaranteed
    ) {
      break;
    }

    // If every occupied cell has been visited, stop.
    if (visitedCells.size >= cellBounds.size &&
        [...cellBounds.keys()].every((cell) =>
          visitedCells.has(cell)
        )) {
      break;
    }
  }

  const endTime = performance.now();

  return {
    results: candidates,

    metrics: {
      executionTimeMs: Number(
        (endTime - startTime).toFixed(4)
      ),
      totalOccupiedCells: spatialIndex.size,
      ringsExamined,
      occupiedCellsExamined,
      candidatesExamined: distanceCalculations,
      distanceCalculations,
      resultsFound: candidates.length,
    },
  };
}
