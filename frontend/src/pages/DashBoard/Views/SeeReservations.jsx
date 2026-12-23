import { useEffect, useState } from "react";
import DatePicker from "../Components/DatePicker";
import FieldSelector from "../Components/FieldSelector";
import useFieldAndDateManager from "../hooks/useFieldAndDateManager";
import { seeReservations } from "../../../services/api";
import ReservationCard from "../Components/ReservationCard";
import ErrorMessage from "../../../components/ErrorMessage";
import styles from "./styles/SeeReservations.module.css";

const SeeReservations = () => {
  const [reservations, setReservations] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");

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

  useEffect(() => {
    if (!fieldId || !selectedDate) return;

    let outdated = false; // set when another day or field is chosen meanwhile

    const fetchReservations = async () => {
      setErrorMessage("");
      setReservations([]);
      try {
        const response = await seeReservations({ fieldId, date: selectedDate });
        const data = await response.json();
        if (!outdated) setReservations(data);
      } catch (error) {
        if (!outdated) setErrorMessage(error.message);
      }
    };

    fetchReservations();

    return () => {
      outdated = true;
    };
  }, [selectedDate, fieldId]);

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
