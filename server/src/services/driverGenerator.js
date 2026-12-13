import fs from "fs";
import path from "path";
import { length, lineString, along } from "@turf/turf";

const ROAD_FILE = path.resolve("server/src/data/hyderabad_roads.geojson");
const OUTPUT_FILE = path.resolve("server/src/data/drivers.csv");

const TOTAL_DRIVERS = 10000;

// How likely each road type is to receive simulated drivers.
const ROAD_WEIGHTS = {
  residential: 5,
  living_street: 4,
  tertiary: 3,
  unclassified: 2,
  secondary: 2,
  primary: 1,
  trunk: 0.5,
  motorway: 0.1,
};

function loadRoadSegments() {
  const roadData = JSON.parse(
    fs.readFileSync(ROAD_FILE, "utf8")
  );

  const segments = [];

  for (const feature of roadData.features) {
    const roadType = feature.properties?.highway;
    const weight = ROAD_WEIGHTS[roadType];

    if (!weight) continue;

    const coordinates = feature.geometry.coordinates;

    for (let i = 0; i < coordinates.length - 1; i++) {
      const segment = lineString([
        coordinates[i],
        coordinates[i + 1],
      ]);

      const segmentLength = length(segment, {
        units: "kilometers",
      });

      if (segmentLength <= 0) continue;

      segments.push({
        segment,
        weightedLength: segmentLength * weight,
      });
    }
  }

  return segments;
}

function buildWeightedSampler(segments) {
  const cumulativeWeights = [];
  let totalWeight = 0;

  for (const item of segments) {
    totalWeight += item.weightedLength;
    cumulativeWeights.push(totalWeight);
  }

  return function selectRandomSegment() {
    const randomValue = Math.random() * totalWeight;

    let low = 0;
    let high = cumulativeWeights.length - 1;

    while (low < high) {
      const mid = Math.floor((low + high) / 2);

      if (randomValue <= cumulativeWeights[mid]) {
        high = mid;
      } else {
        low = mid + 1;
      }
    }

    return segments[low].segment;
  };
}

function generatePointOnRoad(segment) {
  const segmentLength = length(segment, {
    units: "kilometers",
  });

  const randomDistance = Math.random() * segmentLength;

  return along(segment, randomDistance, {
    units: "kilometers",
  });
}

function generateDrivers(selectRandomSegment) {
  const drivers = [];

  for (let i = 0; i < TOTAL_DRIVERS; i++) {
    const segment = selectRandomSegment();
    const sampledPoint = generatePointOnRoad(segment);

    const [longitude, latitude] =
      sampledPoint.geometry.coordinates;

    drivers.push({
      driver_id: `driver_${i + 1}`,
      latitude,
      longitude,
    });
  }

  return drivers;
}

function saveDriversToCSV(drivers) {
  const header = "driver_id,latitude,longitude";

  const rows = drivers.map((driver) =>
    [
      driver.driver_id,
      driver.latitude.toFixed(6),
      driver.longitude.toFixed(6),
    ].join(",")
  );

  const csvContent = [header, ...rows].join("\n");

  fs.writeFileSync(OUTPUT_FILE, csvContent, "utf8");

  console.log(`Successfully saved ${drivers.length} drivers.`);
  console.log(`Output: ${OUTPUT_FILE}`);
}

function generateDriverDataset() {
  console.log("Loading Hyderabad road network...");

  const segments = loadRoadSegments();

  if (segments.length === 0) {
    throw new Error("No valid road segments found.");
  }

  console.log(`Loaded ${segments.length} road segments.`);

  const selectRandomSegment = buildWeightedSampler(segments);

  const drivers = generateDrivers(selectRandomSegment);

  saveDriversToCSV(drivers);
}

generateDriverDataset();