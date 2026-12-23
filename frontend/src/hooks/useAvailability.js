import { useCallback, useEffect, useRef, useState } from "react";
import { getAvailability } from "../services/api";
import useFieldEvents from "./useFieldEvents";

// The possible start times on one day, kept up to date while the page is open.
// slots is null while loading, [] when closed.
const useAvailability = (fieldId, date, minutes) => {
  const [slots, setSlots] = useState(null);
  const [error, setError] = useState("");
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    if (!fieldId || !date) return;

    // Answers can arrive in a different order than the questions: after a quick change
    // of day, only the last question's answer may reach the screen.
    const isLatest = () => request === latestRequest.current;

    try {
      const response = await getAvailability(fieldId, date, minutes);
      const data = await response.json();
      if (isLatest()) {
        setSlots(data);
        setError("");
      }
    } catch (error) {
      if (isLatest()) {
        setSlots((current) => current ?? []); // a failed refresh keeps the old times
        setError(error.message);
      }
    }
  }, [fieldId, date, minutes]);

  useEffect(() => {
    setSlots(null);
    setError("");
    reload();
  }, [reload]);

  useFieldEvents(fieldId, reload);

  return { slots, error, reload };
};

export default useAvailability;
