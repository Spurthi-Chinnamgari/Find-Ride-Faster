
import {
  cellToLatLng,
  cellToBoundary,
} from "h3-js";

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

export function buildSpatialIndex(drivers) {
  const spatialIndex = new Map();

  for (const driver of drivers) {
    const cell = driver.h3Index;

    if (!spatialIndex.has(cell)) {
      spatialIndex.set(cell, []);
    }

    spatialIndex.get(cell).push(driver);
  }

  return spatialIndex;
}

export function buildCellMetadata(spatialIndex) {
  const cellMetadata = new Map();

  for (const cell of spatialIndex.keys()) {
    const [centerLat, centerLng] = cellToLatLng(cell);
    const boundary = cellToBoundary(cell);

    let cellRadiusKm = 0;

    for (const [vertexLat, vertexLng] of boundary) {
      const distance = haversineDistance(
        centerLat,
        centerLng,
        vertexLat,
        vertexLng
      );

      cellRadiusKm = Math.max(cellRadiusKm, distance);
    }

    cellMetadata.set(cell, {
      centerLat,
      centerLng,
      cellRadiusKm,
    });
  }

  return cellMetadata;
}
