import { DURATIONS } from "../services/bookingRules";

const DurationPicker = ({ minutes, onChange }) => (
  <select
    name="minutes"
    aria-label="Duration"
    value={minutes}
    onChange={(e) => onChange(Number(e.target.value))}
  >
    {DURATIONS.map((duration) => (
      <option key={duration} value={duration}>
        {duration} minutes
      </option>
    ))}
  </select>
);

export default DurationPicker;
