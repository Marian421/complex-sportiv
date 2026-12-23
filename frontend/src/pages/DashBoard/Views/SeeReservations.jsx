import { useCallback, useEffect, useRef, useState } from "react";
import DatePicker from "../Components/DatePicker";
import FieldSelector from "../Components/FieldSelector";
import useFieldAndDateManager from "../hooks/useFieldAndDateManager";
import { seeReservations } from "../../../services/api";
import ReservationCard from "../Components/ReservationCard";
import ErrorMessage from "../../../components/ErrorMessage";
import useFieldEvents from "../../../hooks/useFieldEvents";
import styles from "./styles/SeeReservations.module.css";

const SeeReservations = () => {
  const [reservations, setReservations] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const latestRequest = useRef(0);

  const {
    fieldId,
    setFieldId,
    field,
    fields,
    today,
    selectedDate,
    setSelectedDate,
    loadError,
  } = useFieldAndDateManager();

  const loadReservations = useCallback(async () => {
    const request = ++latestRequest.current;
    if (!fieldId || !selectedDate) return;

    // false when another day or field was chosen meanwhile
    const isLatest = () => request === latestRequest.current;

    try {
      const response = await seeReservations({ fieldId, date: selectedDate });
      const data = await response.json();
      if (isLatest()) {
        setReservations(data);
        setErrorMessage("");
      }
    } catch (error) {
      if (isLatest()) setErrorMessage(error.message);
    }
  }, [selectedDate, fieldId]);

  useEffect(() => {
    setReservations([]);
    setErrorMessage("");
    loadReservations();
  }, [loadReservations]);

  useFieldEvents(fieldId, loadReservations);

  const error = errorMessage || loadError;

  return (
    <div className={styles.container}>
      <div className={styles.controls}>
        <DatePicker
          selectedDate={selectedDate}
          today={today}
          onChange={setSelectedDate}
        />
        <FieldSelector fields={fields} value={fieldId} onChange={setFieldId} />
      </div>
      <ErrorMessage message={error} />
      <div className={styles.reservationsContainer}>
        {reservations.map((reservation) => (
          <ReservationCard
            key={reservation.id}
            reservation={reservation}
            timezone={field?.timezone}
          />
        ))}
        {reservations.length === 0 && !error && "No reservations"}
      </div>
    </div>
  );
};

export default SeeReservations;
