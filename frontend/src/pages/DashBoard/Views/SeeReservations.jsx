import { useEffect, useState } from "react";
import DatePicker from "../Components/DatePicker";
import FieldSelector from "../Components/FieldSelector";
import useFieldAndDateManager from "../hooks/useFieldAndDateManager";
import { seeReservations } from "../../../services/api";
import ReservationCard from "../Components/ReservationCard";
import ErrorMessage from "../../../components/ErrorMessage";
import styles from "./styles/SeeReservations.module.css";

const SeeReservations = () => {
  const [slots, setSlots] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");

  const {
    selectedDate,
    setSelectedDate,
    fields,
    fieldId,
    setFieldId,
    loadError,
  } = useFieldAndDateManager();

  useEffect(() => {
    if (fieldId === "" || selectedDate === "") {
      return;
    }

    const fetchContact = async () => {
      setErrorMessage("");
      try {
        const response = await seeReservations({
          fieldId,
          date: selectedDate,
        });

        const data = await response.json();
        setSlots(data);
      } catch (error) {
        setSlots([]); // don't leave another day's reservations on screen
        setErrorMessage(error.message);
      }
    };

    fetchContact();
  }, [selectedDate, fieldId]);

  const error = errorMessage || loadError;

  const hasReservations = (list) => {
    const thereAreReservations = list.some((object) => object.isbooked);
    return thereAreReservations;
  };

  const renderReservations = (slots) => {
    return slots.map(
      (slot) =>
        slot.isbooked && (
          <ReservationCard key={slot.slot_id} reservationDetails={slot} />
        ),
    );
  };

  return (
    <div className={styles.container}>
      <div className={styles.controls}>
        <DatePicker selectedDate={selectedDate} onChange={setSelectedDate} />
        <FieldSelector fields={fields} value={fieldId} onChange={setFieldId} />
      </div>
      <ErrorMessage message={error} />
      <div className={styles.reservationsContainer}>
        {hasReservations(slots) && renderReservations(slots)}
        {!hasReservations(slots) && !error && "No reservations"}
      </div>
    </div>
  );
};

export default SeeReservations;
