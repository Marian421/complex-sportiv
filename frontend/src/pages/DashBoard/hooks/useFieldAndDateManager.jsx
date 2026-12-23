import { useState, useEffect, useCallback } from "react";
import { fetchFields, timeSlots } from "../../../services/api";
import dayjs from "dayjs";

const useFieldAndDateManager = () => {
  const [fieldId, setFieldId] = useState("");
  const [selectedDate, setSelectedDate] = useState(
    dayjs().format("YYYY-MM-DD"),
  );
  const [selectedSlot, setSelectedSlot] = useState("");
  const [slots, setSlots] = useState([]);
  const [fields, setFields] = useState([]);
  const [loadError, setLoadError] = useState("");

  const loadFields = useCallback(async () => {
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

  const fetchTimeSlots = useCallback(async () => {
    if (!fieldId || !selectedDate) return;

    setLoadError("");
    try {
      const response = await timeSlots(fieldId, selectedDate);
      const data = await response.json();
      setSlots(data);
      const availableSlot = data.find((slot) => !slot.isbooked);
      setSelectedSlot(availableSlot?.slot_id || "");
    } catch (error) {
      setLoadError(error.message);
    }
  }, [fieldId, selectedDate]);

  useEffect(() => {
    fetchTimeSlots();
  }, [fetchTimeSlots]);

  return {
    fieldId,
    setFieldId,
    selectedDate,
    setSelectedDate,
    selectedSlot,
    setSelectedSlot,
    fields,
    slots,
    fetchTimeSlots,
    loadFields,
    loadError,
  };
};

export default useFieldAndDateManager;
