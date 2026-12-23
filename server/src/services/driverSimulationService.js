
import { updateDriverLocation } from "./redisDriverService.js";

const SIMULATION_SIZE = 10000;
const UPDATE_INTERVAL_MS = 4000;
const BATCH_SIZE = 250;

let simulationRunning = false;
let simulationTimer = null;
let simulationDrivers = [];
let updateInProgress = false;

let lastCycle = {
    updated: 0,
    failed: 0,
    durationMs: 0,
};

export function initializeSimulation(drivers) {
    simulationDrivers = drivers.slice(0, SIMULATION_SIZE).map((driver) => ({
        driverId: String(driver.driver_id),
        latitude: driver.latitude,
        longitude: driver.longitude,
    }));

    console.log(
        `Initialized ${simulationDrivers.length} simulated drivers.`
    );
}

function generateNextLocation(driver) {
    return {
        latitude: driver.latitude + (Math.random() - 0.5) * 0.0004,
        longitude: driver.longitude + (Math.random() - 0.5) * 0.0004,
    };
}

async function updateAllDrivers() {
    if (updateInProgress) return;

    updateInProgress = true;
    const startTime = Date.now();

    let updated = 0;
    let failed = 0;

    try {
        for (let i = 0; i < simulationDrivers.length; i += BATCH_SIZE) {
            const batch = simulationDrivers.slice(i, i + BATCH_SIZE);

            const results = await Promise.allSettled(
                batch.map(async (driver) => {
                    const nextLocation = generateNextLocation(driver);

                    await updateDriverLocation(
                        driver.driverId,
                        nextLocation.latitude,
                        nextLocation.longitude
                    );

                    driver.latitude = nextLocation.latitude;
                    driver.longitude = nextLocation.longitude;
                })
            );

            for (const result of results) {
                if (result.status === "fulfilled") {
                    updated++;
                } else {
                    failed++;
                }
            }
        }

        lastCycle = {
            updated,
            failed,
            durationMs: Date.now() - startTime,
        };

        console.log(
            `GPS cycle complete: ${updated} updated, ${failed} failed, ` +
            `${lastCycle.durationMs} ms`
        );
    } finally {
        updateInProgress = false;
    }
}

export function startSimulation() {
    if (simulationRunning) {
        return {
            running: true,
            message: "Simulation is already running.",
        };
    }

    if (simulationDrivers.length === 0) {
        throw new Error("Simulation has not been initialized.");
    }

    simulationRunning = true;

    // Perform the first GPS update immediately.
    updateAllDrivers().catch(console.error);

    simulationTimer = setInterval(() => {
        updateAllDrivers().catch(console.error);
    }, UPDATE_INTERVAL_MS);

    console.log("10,000-driver GPS simulation started.");

    return {
        running: true,
        totalDrivers: simulationDrivers.length,
        updateIntervalMs: UPDATE_INTERVAL_MS,
        batchSize: BATCH_SIZE,
    };
}

export function stopSimulation() {
    if (simulationTimer) {
        clearInterval(simulationTimer);
        simulationTimer = null;
    }

    simulationRunning = false;

    return {
        running: false,
        message: "Simulation stopped.",
    };
}

export function getSimulationStatus() {
    return {
        running: simulationRunning,
        totalDrivers: simulationDrivers.length,
        updateIntervalMs: UPDATE_INTERVAL_MS,
        batchSize: BATCH_SIZE,
        updateInProgress,
        lastCycle,
    };
}
