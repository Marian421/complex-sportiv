import dayjs from "dayjs";
import { MAX_DAYS_AHEAD } from "../../../services/bookingRules";

const DatePicker = ({ selectedDate, today, onChange }) => (
  <input
    type="date"
    name="date"
    aria-label="Date"
    value={selectedDate}
    min={today}
    max={today && dayjs(today).add(MAX_DAYS_AHEAD, "day").format("YYYY-MM-DD")}
    onChange={(e) => onChange(e.target.value)}
  />
);

export default DatePicker;
