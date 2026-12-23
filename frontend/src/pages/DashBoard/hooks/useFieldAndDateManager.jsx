import { useState, useEffect, useCallback } from "react";
import { fetchFields } from "../../../services/api";
import { todayAtField } from "../../../services/fieldTime";

const useFieldAndDateManager = () => {
  const [fieldId, setFieldId] = useState("");
  const [chosenDate, setSelectedDate] = useState(null);
  const [fields, setFields] = useState([]);
  const [loadError, setLoadError] = useState("");

  const field = fields.find((item) => String(item.id) === String(fieldId));
  // until a date is picked, it's today where the field is
  const today = field ? todayAtField(field.timezone) : "";
  const selectedDate = chosenDate ?? today;

  const loadFields = useCallback(async () => {
    setLoadError("");
    try {
      const response = await fetchFields();
      const data = await response.json();
      setFields(data);
      setFieldId(data[0]?.id || "");
    } catch (error) {
      setLoadError(error.message);
    }
  }, []);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  return {
    fieldId,
    setFieldId,
    field,
    fields,
    today,
    selectedDate,
    setSelectedDate,
    loadFields,
    loadError,
  };
};

export default useFieldAndDateManager;
