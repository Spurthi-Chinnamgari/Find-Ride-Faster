
import fs from "fs";
import path from "path";
import csv from "csv-parser";

const csvPath = path.resolve("server/src/data/drivers.csv");

export function loadDrivers() {
  return new Promise((resolve, reject) => {
    const drivers = [];

    fs.createReadStream(csvPath)
      .pipe(csv())
      .on("data", (row) => {
        drivers.push({
          driver_id: row.driver_id,
          latitude: Number(row.latitude),
          longitude: Number(row.longitude),
        });
      })
      .on("end", () => resolve(drivers))
      .on("error", reject);
  });
}
