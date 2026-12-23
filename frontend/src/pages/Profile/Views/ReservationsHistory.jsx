import { useEffect, useState } from "react";
import { cancelReservation, getReservations } from "../../../services/api";
import ReservationCard from "../../../components/ReservationCard";
import ErrorMessage from "../../../components/ErrorMessage";
import filterDates from "../../../services/filterDates";
import styles from "./styles/ReservationHistory.module.css";

const ReservationsHistory = () => {
  const [reservations, setReservations] = useState([]);
  const [dateFilter, setDateFilter] = useState("all");
  const [errorMessage, setErrorMessage] = useState("");

  const filterdReservations = filterDates(reservations, dateFilter);

  useEffect(() => {
    const handleFetch = async () => {
      try {
        const response = await getReservations();
        const data = await response.json();
        setReservations(data);
      } catch (error) {
        setErrorMessage(error.message);
      }
    };

    handleFetch();
  }, []);

  const handleCancel = async (reservationId) => {
    setErrorMessage("");
    try {
      await cancelReservation(reservationId);
      setReservations((prev) => prev.filter((res) => res.id !== reservationId));
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  return (
    <div className={styles.container}>
      <h2>All of your reservations</h2>

      <select
        value={dateFilter}
        onChange={(e) => setDateFilter(e.target.value)}
      >
        <option value="all">All</option>
        <option value="past">Past</option>
        <option value="upcoming">Upcoming</option>
        <option value="today">Today</option>
      </select>

      <h2>Total: {filterdReservations.length}</h2>

      <ErrorMessage message={errorMessage} />

      <div className={styles.cardsContainer}>
        {filterdReservations.map((reservation) => (
          <ReservationCard
            key={reservation.id}
            reservation={reservation}
            onCancel={() => handleCancel(reservation.id)}
          />
        ))}
      </div>
    </div>
  );
};

export default ReservationsHistory;
