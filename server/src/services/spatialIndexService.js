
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
