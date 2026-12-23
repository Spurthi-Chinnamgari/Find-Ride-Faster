import { useCallback, useEffect, useState } from "react";
import { fetchDriversData } from "./config/api";

function useDrivers() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await fetchDriversData();

      // The API returns { totalDrivers, drivers }.
      setDrivers(data?.drivers || []);
    } catch (err) {
      console.error("Driver API error:", err);
      setError(err.message || "Could not load driver data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const data = await fetchDriversData();
        if (active) {
          setDrivers(data?.drivers || []);
          setError(null);
        }
      } catch (err) {
        console.error("Driver API error:", err);
        if (active) {
          setError(err.message || "Could not load driver data.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  return { drivers, loading, error, reload };
}

export default useDrivers;
