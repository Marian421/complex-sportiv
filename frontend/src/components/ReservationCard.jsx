import { formatDate, formatPeriod } from "../services/fieldTime";
import isUpcomingReservation from "../services/isUpcomingReservation";
import { REFUND_LABELS, STATUS_LABELS } from "../services/reservationStatus";
import HoldCountdown from "./HoldCountdown";
import styles from "./styles/ReservationCard.module.css";

const ReservationCard = ({
  reservation,
  disabled,
  checkingPayment,
  onPay,
  onCancel,
  onExpire,
}) => {
  const { timezone, status } = reservation;
  const createdDate = formatDate(reservation.created_at, timezone);
  const reservationDate = formatDate(reservation.starts_at, timezone);
  const isHeld = status === "held";
  const refund =
    ["cancelled", "expired"].includes(status) &&
    REFUND_LABELS[reservation.payment_status];
  const showCancelButton =
    isHeld ||
    (status === "confirmed" && isUpcomingReservation(reservation.starts_at));

  return (
    <div className={styles.container}>
      <div className={styles.details}>
        Status: <span>{STATUS_LABELS[status]}</span>
      </div>
      {refund && (
        <div className={styles.details}>
          Payment: <span>{refund}</span>
        </div>
      )}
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
      {isHeld && (
        <div className={styles.details}>
          Held for you:{" "}
          <HoldCountdown
            expiresAt={reservation.hold_expires_at}
            onExpire={onExpire}
          />
        </div>
      )}
      <div className={styles.buttons}>
        {isHeld && (
          <button onClick={onPay} disabled={disabled || checkingPayment}>
            Pay now
          </button>
        )}
        {showCancelButton && (
          <button
            className={styles.delete}
            onClick={onCancel}
            disabled={disabled}
          >
            Cancel reservation
          </button>
        )}
      </div>
    </div>
  );
};

export default ReservationCard;
