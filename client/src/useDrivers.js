
import { useEffect, useState } from "react";

function useDrivers() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchDrivers() {
      try {
        const response = await fetch("http://localhost:5000/api/drivers");

        if (!response.ok) {
          throw new Error("Failed to fetch driver data");
        }

        const data = await response.json();
        setDrivers(data.drivers);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchDrivers();
  }, []);

  return { drivers, loading, error };
}

export default useDrivers;
