
import { h3Search } from "../algorithms/h3Search.js";
import { bruteForceSearch } from "../algorithms/bruteForce.js";
import { performance } from "node:perf_hooks";

const MAX_RADIUS_KM = 25;

// Measure a complete algorithm execution using full-precision timing.
function measureSearch(searchFunction) {
  const startTime = performance.now();
  const result = searchFunction();
  const elapsedTime = performance.now() - startTime;

  return {
    result,
    elapsedTime,
  };
}

// Calculate average and median before rounding displayed values.
function calculateTimingStats(times) {
  const sortedTimes = [...times].sort((a, b) => a - b);

  const average =
    times.reduce((sum, time) => sum + time, 0) / times.length;

  const middle = Math.floor(sortedTimes.length / 2);

  const median =
    sortedTimes.length % 2 === 0
      ? (sortedTimes[middle - 1] + sortedTimes[middle]) / 2
      : sortedTimes[middle];

  return {
    averageExecutionTimeMs: Number(average.toFixed(4)),
    medianExecutionTimeMs: Number(median.toFixed(4)),
    individualTimesMs: times.map((time) =>
      Number(time.toFixed(4))
    ),
  };
}

// Verify that repeated runs return identical results.
function assertSameResults(
  referenceResults,
  currentResults,
  algorithmName
) {
  if (referenceResults.length !== currentResults.length) {
    throw new Error(
      `${algorithmName} returned inconsistent result counts across trials.`
    );
  }

  for (let i = 0; i < referenceResults.length; i++) {
    const reference = referenceResults[i];
    const current = currentResults[i];

    if (
      reference.driver_id !== current.driver_id ||
      Math.abs(reference.distanceKm - current.distanceKm) > 1e-9
    ) {
      throw new Error(
        `${algorithmName} returned inconsistent results at position ${i}.`
      );
    }
  }
}

// Verify that repeated runs produce consistent metrics.
function assertSameMetrics(
  referenceMetrics,
  currentMetrics,
  metricNames,
  algorithmName
) {
  for (const metricName of metricNames) {
    if (referenceMetrics[metricName] !== currentMetrics[metricName]) {
      throw new Error(
        `${algorithmName} metric "${metricName}" changed between trials.`
      );
    }
  }
}

// Run both algorithms with alternating execution order.
export function benchmarkComparison(
  drivers,
  spatialIndex,
  cellMetadata,
  pickup,
  k,
  trials = 10
) {
  if (!Number.isInteger(trials) || trials < 1) {
    throw new Error("Trials must be a positive integer.");
  }

  const runBruteForce = () =>
    bruteForceSearch(
      drivers,
      pickup,
      k,
      MAX_RADIUS_KM
    );

  const runH3 = () =>
    h3Search(
      spatialIndex,
      cellMetadata,
      pickup,
      k,
      MAX_RADIUS_KM
    );

  // Warm up both algorithms. These runs are not measured.
  runBruteForce();
  runH3();

  const bruteForceTimes = [];
  const h3Times = [];

  let bruteForceLastResult;
  let h3LastResult;

  let bruteForceReferenceMetrics;
  let h3ReferenceMetrics;

  let bruteForceReferenceResults;
  let h3ReferenceResults;

  // Run the requested number of measured trials.
  for (let i = 0; i < trials; i++) {
    if (i % 2 === 0) {
      // Even trials: Brute Force runs first.
      const bruteRun = measureSearch(runBruteForce);

      if (!bruteForceReferenceMetrics) {
        bruteForceReferenceMetrics = bruteRun.result.metrics;
        bruteForceReferenceResults = bruteRun.result.results;
      } else {
        assertSameMetrics(
          bruteForceReferenceMetrics,
          bruteRun.result.metrics,
          ["distanceCalculations", "candidatesExamined"],
          "Brute Force"
        );

        assertSameResults(
          bruteForceReferenceResults,
          bruteRun.result.results,
          "Brute Force"
        );
      }

      bruteForceLastResult = bruteRun.result;
      bruteForceTimes.push(bruteRun.elapsedTime);

      // H3 runs second.
      const h3Run = measureSearch(runH3);

      if (!h3ReferenceMetrics) {
        h3ReferenceMetrics = h3Run.result.metrics;
        h3ReferenceResults = h3Run.result.results;
      } else {
        assertSameMetrics(
          h3ReferenceMetrics,
          h3Run.result.metrics,
          [
            "distanceCalculations",
            "candidatesExamined",
            "occupiedCellsExamined",
            "ringsExamined",
          ],
          "H3"
        );

        assertSameResults(
          h3ReferenceResults,
          h3Run.result.results,
          "H3"
        );
      }

      h3LastResult = h3Run.result;
      h3Times.push(h3Run.elapsedTime);
    } else {
      // Odd trials: H3 runs first.
      const h3Run = measureSearch(runH3);

      if (!h3ReferenceMetrics) {
        h3ReferenceMetrics = h3Run.result.metrics;
        h3ReferenceResults = h3Run.result.results;
      } else {
        assertSameMetrics(
          h3ReferenceMetrics,
          h3Run.result.metrics,
          [
            "distanceCalculations",
            "candidatesExamined",
            "occupiedCellsExamined",
            "ringsExamined",
          ],
          "H3"
        );

        assertSameResults(
          h3ReferenceResults,
          h3Run.result.results,
          "H3"
        );
      }

      h3LastResult = h3Run.result;
      h3Times.push(h3Run.elapsedTime);

      // Brute Force runs second.
      const bruteRun = measureSearch(runBruteForce);

      if (!bruteForceReferenceMetrics) {
        bruteForceReferenceMetrics = bruteRun.result.metrics;
        bruteForceReferenceResults = bruteRun.result.results;
      } else {
        assertSameMetrics(
          bruteForceReferenceMetrics,
          bruteRun.result.metrics,
          ["distanceCalculations", "candidatesExamined"],
          "Brute Force"
        );

        assertSameResults(
          bruteForceReferenceResults,
          bruteRun.result.results,
          "Brute Force"
        );
      }

      bruteForceLastResult = bruteRun.result;
      bruteForceTimes.push(bruteRun.elapsedTime);
    }
  }

  // Return benchmark statistics and the last verified results.
  return {
    bruteForce: {
      ...calculateTimingStats(bruteForceTimes),
      candidatesExamined:
        bruteForceLastResult.metrics.candidatesExamined,
      distanceCalculations:
        bruteForceLastResult.metrics.distanceCalculations,
      resultsFound:
        bruteForceLastResult.metrics.resultsFound,
      results: bruteForceLastResult.results,
    },

    h3: {
      ...calculateTimingStats(h3Times),
      totalOccupiedCells: spatialIndex.size,
      occupiedCellsExamined:
        h3LastResult.metrics.occupiedCellsExamined,
      ringsExamined:
        h3LastResult.metrics.ringsExamined,
      candidatesExamined:
        h3LastResult.metrics.candidatesExamined,
      distanceCalculations:
        h3LastResult.metrics.distanceCalculations,
      resultsFound:
        h3LastResult.metrics.resultsFound,
      results: h3LastResult.results,
    },
  };
}
