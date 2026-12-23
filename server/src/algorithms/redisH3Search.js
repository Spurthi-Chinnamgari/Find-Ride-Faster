
import { performance } from "node:perf_hooks";
import {
    cellToLatLng,
    cellToBoundary,
} from "h3-js";

import { getRedisClient } from "../services/redisClient.js";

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

    return EARTH_RADIUS_KM * 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );
}

function getCellLowerBound(cell, pickup) {
    const [centerLat, centerLng] = h3ToGeo(cell);
    const boundary = cellToBoundary(cell);

    const centerDistance = haversineDistance(
        pickup.latitude,
        pickup.longitude,
        centerLat,
        centerLng
    );

    const cellRadiusKm = Math.max(
        ...boundary.map(([lat, lng]) =>
            haversineDistance(centerLat, centerLng, lat, lng)
        )
    );

    return Math.max(0, centerDistance - cellRadiusKm - 0.001);
}

export async function redisH3Search(
    pickup,
    k,
    maxRadiusKm = 25
) {
    const startTime = performance.now();
    const redis = getRedisClient();

    const occupiedCells = await redis.sMembers("h3:8:cells");

    const orderedCells = occupiedCells
        .map((cell) => ({
            cell,
            lowerBound: getCellLowerBound(cell, pickup),
        }))
        .sort((a, b) => a.lowerBound - b.lowerBound);

    const results = [];

    let cellsExamined = 0;
    let driversExamined = 0;
    let distanceCalculations = 0;

    for (const { cell, lowerBound } of orderedCells) {
        // No remaining cell can contain a driver inside the search radius.
        if (lowerBound > maxRadiusKm) break;

        // We already have K results, and remaining cells cannot beat them.
        if (
            results.length === k &&
            lowerBound > results[k - 1].distanceKm
        ) {
            break;
        }

        cellsExamined++;

        const driverIds = await redis.sMembers(`h3:8:${cell}`);
        if (driverIds.length === 0) continue;

        const transaction = redis.multi();

        for (const driverId of driverIds) {
            transaction.hGetAll(`driver:${driverId}:location`);
        }

        const driverRecords = await transaction.exec();

        for (const driver of driverRecords) {
            if (!driver || driver.availability !== "AVAILABLE") continue;

            const latitude = Number(driver.latitude);
            const longitude = Number(driver.longitude);

            if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
                continue;
            }

            driversExamined++;
            distanceCalculations++;

            const distanceKm = haversineDistance(
                pickup.latitude,
                pickup.longitude,
                latitude,
                longitude
            );

            if (distanceKm <= maxRadiusKm) {
                results.push({
                    driver_id: driver.driver_id,
                    latitude,
                    longitude,
                    distanceKm,
                });
            }
        }

        results.sort((a, b) => a.distanceKm - b.distanceKm);

        if (results.length > k) {
            results.length = k;
        }
    }

    const endTime = performance.now();

    return {
        results,
        metrics: {
            executionTimeMs: Number((endTime - startTime).toFixed(4)),
            totalOccupiedCells: occupiedCells.length,
            cellsExamined,
            driversExamined,
            distanceCalculations,
            resultsFound: results.length,
        },
    };
}
