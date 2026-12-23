import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { cancelReservation, getReservations } from "../../../services/api";
import ReservationCard from "../../../components/ReservationCard";
import ErrorMessage from "../../../components/ErrorMessage";
import SuccessMessage from "../../../components/SuccessMessage";
import usePaymentCheck from "../../../hooks/usePaymentCheck";
import filterDates from "../../../services/filterDates";
import goToPayment from "../../../services/goToPayment";
import styles from "./styles/ReservationHistory.module.css";

const ReservationsHistory = () => {
  const [searchParams] = useSearchParams();
  const paidId = searchParams.get("reservation"); // set when coming back from paying

  const [reservations, setReservations] = useState([]);
  const [dateFilter, setDateFilter] = useState("all");
  const [loadError, setLoadError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const filterdReservations = filterDates(reservations, dateFilter);

  const loadReservations = useCallback(async () => {
    try {
      const response = await getReservations();
      const data = await response.json();
      setReservations(data);
      setLoadError("");
      return data;
    } catch (error) {
      setLoadError(error.message);
      return [];
    }
  }, []);

  const checkingPayment = usePaymentCheck(paidId, loadReservations);
  const paidStatus = reservations.find(
    (item) => String(item.id) === paidId,
  )?.status;

  useEffect(() => {
    if (!paidId) loadReservations(); // otherwise the payment check loads them
  }, [paidId, loadReservations]);

  const handlePay = async (reservationId) => {
    setErrorMessage("");
    setBusyId(reservationId);
    try {
      await goToPayment(reservationId);
    } catch (error) {
      setErrorMessage(error.message);
    }
    setBusyId(null);
  };

  const handleCancel = async (reservationId) => {
    setErrorMessage("");
    setBusyId(reservationId);
    try {
      await cancelReservation(reservationId);
    } catch (error) {
      setErrorMessage(error.message);
    }
    await loadReservations();
    setBusyId(null);
  };

  return (
    <div className={styles.container}>
      {checkingPayment && <p>Checking your payment...</p>}
      {!checkingPayment && paidStatus === "confirmed" && (
        <SuccessMessage message="Payment received. Your booking is confirmed." />
      )}
      {!checkingPayment && paidStatus === "expired" && (
        <ErrorMessage message="Your payment came after the hold ran out. You get your money back." />
      )}
      {/* no status: the hold ran out before any payment arrived */}
      {paidId &&
        !checkingPayment &&
        !loadError &&
        (paidStatus === "held" || !paidStatus) && (
          <ErrorMessage message="Payment not received yet" />
        )}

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

      <ErrorMessage message={errorMessage || loadError} />

      <div className={styles.cardsContainer}>
        {filterdReservations.map((reservation) => (
          <ReservationCard
            key={reservation.id}
            reservation={reservation}
            disabled={busyId === reservation.id}
            checkingPayment={
              checkingPayment && String(reservation.id) === paidId
            }
            onPay={() => handlePay(reservation.id)}
            onCancel={() => handleCancel(reservation.id)}
            onExpire={loadReservations}
          />
        ))}
      </div>
    </div>
  );
};

export default ReservationsHistory;
