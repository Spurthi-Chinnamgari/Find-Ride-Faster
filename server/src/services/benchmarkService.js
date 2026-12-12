
import { bruteForceSearch } from "../algorithms/bruteForce.js";

export function benchmarkBruteForce(
  drivers,
  pickup,
  k,
  trials = 10
) {
  const executionTimes = [];
  let lastResult;

  // Warm-up run (not included in measurements)
  bruteForceSearch(drivers, pickup, k, 25);

  for (let i = 0; i < trials; i++) {
    lastResult = bruteForceSearch(drivers, pickup, k, 25);
    executionTimes.push(lastResult.metrics.executionTimeMs);
  }

  const sortedTimes = [...executionTimes].sort((a, b) => a - b);

  const average =
    executionTimes.reduce((sum, time) => sum + time, 0) / trials;

  const middle = Math.floor(trials / 2);

  const median =
    trials % 2 === 0
      ? (sortedTimes[middle - 1] + sortedTimes[middle]) / 2
      : sortedTimes[middle];

  return {
    algorithm: "Brute Force",
    trials,
    averageExecutionTimeMs: Number(average.toFixed(4)),
    medianExecutionTimeMs: Number(median.toFixed(4)),
    candidatesExamined: drivers.length,
    distanceCalculations: drivers.length,
    resultsFound: lastResult.results.length,
    results: lastResult.results,
    individualTimesMs: executionTimes,
  };
}
