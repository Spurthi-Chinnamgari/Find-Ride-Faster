
import { addH3Indexes } from "./h3Service.js";
import { buildSpatialIndex } from "./spatialIndexService.js";

export function compareResolutions(drivers) {
  const resolutions = [6, 7, 8, 9, 10];

  return resolutions.map((resolution) => {
    const indexedDrivers = addH3Indexes(drivers, resolution);
    const index = buildSpatialIndex(indexedDrivers);

    return {
      resolution,
      totalDrivers: drivers.length,
      totalCells: index.size,
      averageDriversPerCell:
        Number((drivers.length / index.size).toFixed(2)),
    };
  });
}
