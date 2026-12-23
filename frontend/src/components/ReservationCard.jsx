import { formatDate, formatPeriod } from "../services/fieldTime";
import isUpcomingReservation from "../services/isUpcomingReservation";
import styles from "./styles/ReservationCard.module.css";

const ReservationCard = ({ reservation, onCancel }) => {
  const { timezone } = reservation;
  const createdDate = formatDate(reservation.created_at, timezone);
  const reservationDate = formatDate(reservation.starts_at, timezone);
  const showCancelButton = isUpcomingReservation(reservation.starts_at);

  return (
    <div className={styles.container}>
      <div className={styles.details}>
        Field Reserved: <span>{reservation.field_name}</span>
      </div>
      <div className={styles.details}>
        Date: <span>{reservationDate}</span>
      </div>
      <div className={styles.details}>
        Time interval: <span>{formatPeriod(reservation, timezone)}</span>
      </div>
      <div className={styles.details}>
        Total price: <span>{reservation.price} lei</span>
      </div>
      <div className={styles.details}>
        Reservation made on: <span>{createdDate}</span>
      </div>
      {showCancelButton && (
        <div>
          <button className={styles.delete} onClick={onCancel}>
            Cancel reservation
          </button>
        </div>
      )}
    </div>
  );
};

export default ReservationCard;
