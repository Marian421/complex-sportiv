import { formatPeriod } from "../services/fieldTime";
import styles from "./styles/TimeSlotCard.module.css";

const TimeSlotCard = ({ slot, timezone, onBook }) => {
  return (
    <div className={styles.timeSlotCard}>
      <h2>{formatPeriod(slot, timezone)}</h2>
      <button onClick={() => onBook(slot)} disabled={!slot.available}>
        {slot.available ? "Book" : "Unavailable"}
      </button>
    </div>
  );
};

export default TimeSlotCard;
