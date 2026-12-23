import { formatPeriod } from "../../../services/fieldTime";
import { STATUS_LABELS } from "../../../services/reservationStatus";
import styles from "./styles/ReservationCard.module.css";

const ReservationCard = ({ reservation, timezone }) => {
  const isGuest = reservation.guest_name;

  return (
    <div className={styles.userCard}>
      <h2 className={styles.time}>{formatPeriod(reservation, timezone)}</h2>
      {isGuest ? (
        <>
          <p>
            Name: <span>{reservation.guest_name} (guest)</span>
          </p>
          <p>
            Phone number: <span>{reservation.guest_phone}</span>
          </p>
        </>
      ) : (
        <>
          <p>
            Name: <span>{reservation.user_name} (user)</span>
          </p>
          <p>
            E-mail: <span>{reservation.user_email}</span>
          </p>
        </>
      )}
      <p>
        Status: <span>{STATUS_LABELS[reservation.status]}</span>
      </p>
      <p>
        Price: <span>{reservation.price} lei</span>
      </p>
    </div>
  );
};

export default ReservationCard;
