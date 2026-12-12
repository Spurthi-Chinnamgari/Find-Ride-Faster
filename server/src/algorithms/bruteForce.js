
import { performance } from "node:perf_hooks";

const EARTH_RADIUS_KM = 6371;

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

export function bruteForceSearch(
  drivers,
  pickup,
  k,
  maxRadiusKm = 25
) {
  const startTime = performance.now();

  let distanceCalculations = 0;

  const results = drivers
    .map((driver) => {
      distanceCalculations++;

      const distanceKm = haversineDistance(
        pickup.latitude,
        pickup.longitude,
        driver.latitude,
        driver.longitude
      );

      return {
        ...driver,
        distanceKm,
      };
    })
    .filter((driver) => driver.distanceKm <= maxRadiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, k);

  const endTime = performance.now();

  return {
    results,

    metrics: {
      executionTimeMs: Number(
        (endTime - startTime).toFixed(4)
      ),
      candidatesExamined: drivers.length,
      distanceCalculations,
      resultsFound: results.length,
    },
  };
}
