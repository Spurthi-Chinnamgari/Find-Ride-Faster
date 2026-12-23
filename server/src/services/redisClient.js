
import { createClient } from "redis";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

const redisClient = createClient({
    url: redisUrl,
});

redisClient.on("error", (error) => {
    console.error("Redis Client Error:", error.message);
});

redisClient.on("connect", () => {
    console.log("Connecting to Redis...");
});

redisClient.on("ready", () => {
    console.log("Redis connection established successfully!");
});

export async function connectRedis() {
    if (!redisClient.isOpen) {
        await redisClient.connect();
    }

    return redisClient;
}

export function getRedisClient() {
    if (!redisClient.isReady) {
        throw new Error("Redis client is not ready");
    }

    return redisClient;
}

export async function closeRedis() {
    if (redisClient.isOpen) {
        await redisClient.close();
        console.log("Redis connection closed.");
    }
}
