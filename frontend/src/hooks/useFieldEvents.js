import { useEffect, useRef } from "react";
import { fieldEventsUrl } from "../services/api";
import subscribe from "../services/subscribe";

// Calls onChange when anyone books, cancels or changes something on this field.
const useFieldEvents = (fieldId, onChange) => {
  // kept in a ref, so choosing another day doesn't open a new connection
  const latestOnChange = useRef(onChange);

  useEffect(() => {
    latestOnChange.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!fieldId) return;

    return subscribe(fieldEventsUrl(fieldId), () => latestOnChange.current());
  }, [fieldId]);
};

export default useFieldEvents;
