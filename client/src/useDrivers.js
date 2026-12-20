
import { useEffect, useState } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

function useDrivers() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchDrivers() {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(
          `${API_BASE_URL}/api/drivers`
        );

        if (!response.ok) {
          throw new Error(
            `Failed to load drivers: HTTP ${response.status}`
          );
        }

        const data = await response.json();

        // Your API returns { totalDrivers, drivers }.
        setDrivers(data.drivers || []);

      } catch (err) {
        console.error("Driver API error:", err);
        setError(err.message || "Could not load driver data.");
      } finally {
        setLoading(false);
      }
    }

    fetchDrivers();
  }, []);

  return { drivers, loading, error };
}

export default useDrivers;
