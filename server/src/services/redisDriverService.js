
import { getRedisClient } from "./redisClient.js";
import { latLngToCell } from "h3-js";

const DRIVER_SET = "drivers:all";
const CELL_REGISTRY = "h3:8:cells";
const SEED_MARKER = "drivers:csv:seeded:v1";

export async function seedDriversToRedis(drivers) {
    const redis = getRedisClient();

    const alreadySeeded = await redis.get(SEED_MARKER);

    // Even if drivers were seeded earlier, rebuild the cell
    // registry from the CSV so existing Redis data is discoverable.
    if (alreadySeeded === "true") {
        console.log("CSV drivers already seeded. Checking H3 cell registry...");

        const batchSize = 500;

        for (let i = 0; i < drivers.length; i += batchSize) {
            const batch = drivers.slice(i, i + batchSize);
            const transaction = redis.multi();

            for (const driver of batch) {
                transaction.sAdd(
                    CELL_REGISTRY,
                    driver.h3Index
                );
            }

            await transaction.exec();
        }

        return {
            seeded: false,
            registryRebuilt: true,
            count: await redis.sCard(DRIVER_SET),
            occupiedCells: await redis.sCard(CELL_REGISTRY),
        };
    }

    console.log(`Seeding ${drivers.length} drivers into Redis...`);

    const batchSize = 500;

    for (let i = 0; i < drivers.length; i += batchSize) {
        const batch = drivers.slice(i, i + batchSize);
        const transaction = redis.multi();

        for (const driver of batch) {
            const driverId = String(driver.driver_id);
            const locationKey = `driver:${driverId}:location`;
            const cellKey = `h3:8:${driver.h3Index}`;

            transaction.hSet(locationKey, {
                driver_id: driverId,
                latitude: String(driver.latitude),
                longitude: String(driver.longitude),
                h3Cell: driver.h3Index,
                availability: "AVAILABLE",
                updatedAt: new Date().toISOString(),
                locationSource: "CSV_SEED",
            });

            transaction.sAdd(cellKey, driverId);
            transaction.sAdd(DRIVER_SET, driverId);
            transaction.sAdd(CELL_REGISTRY, driver.h3Index);
        }

        await transaction.exec();

        console.log(
            `Seeded ${Math.min(i + batch.length, drivers.length)} / ${drivers.length}`
        );
    }

    await redis.set(SEED_MARKER, "true");

    return {
        seeded: true,
        count: await redis.sCard(DRIVER_SET),
        occupiedCells: await redis.sCard(CELL_REGISTRY),
    };
}

export async function updateDriverLocation(
    driverId,
    latitude,
    longitude
) {
    const redis = getRedisClient();

    const driverKey = `driver:${driverId}:location`;

    const exists = await redis.sIsMember(DRIVER_SET, driverId);

    if (!exists) {
        throw new Error("Driver not found");
    }

    const newCell = latLngToCell(latitude, longitude, 8);
    const updatedAt = new Date().toISOString();

    const script = `
    local oldCell = redis.call("HGET", KEYS[1], "h3Cell")

    if oldCell and oldCell ~= ARGV[3] then
      local oldCellKey = "h3:8:" .. oldCell

      redis.call("SREM", oldCellKey, ARGV[1])

      if redis.call("SCARD", oldCellKey) == 0 then
        redis.call("SREM", KEYS[2], oldCell)
      end
    end

    redis.call("SADD", "h3:8:" .. ARGV[3], ARGV[1])
    redis.call("SADD", KEYS[2], ARGV[3])

    redis.call("HSET", KEYS[1],
      "latitude", ARGV[2],
      "longitude", ARGV[4],
      "h3Cell", ARGV[3],
      "updatedAt", ARGV[5],
      "locationSource", "GPS"
    )

    return 1
  `;

    await redis.eval(script, {
        keys: [driverKey, CELL_REGISTRY],
        arguments: [
            driverId,
            String(latitude),
            newCell,
            String(longitude),
            updatedAt,
        ],
    });

    return {
        driverId,
        latitude,
        longitude,
        h3Cell: newCell,
        updatedAt,
        locationSource: "GPS",
    };
}
