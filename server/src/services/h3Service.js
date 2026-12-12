
import { latLngToCell } from "h3-js";

export function addH3Indexes(drivers, resolution = 8) {
  return drivers.map((driver) => ({
    ...driver,
    h3Index: latLngToCell(
      driver.latitude,
      driver.longitude,
      resolution
    ),
  }));
}
