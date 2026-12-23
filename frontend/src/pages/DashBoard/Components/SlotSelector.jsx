import { formatPeriod } from "../../../services/fieldTime";

const SlotSelector = ({ slots, timezone, value, onChange }) => (
  <select
    aria-label="Time"
    value={value}
    onChange={(e) => onChange(e.target.value)}
  >
    <option value="" disabled>
      Choose a time
    </option>
    {slots.map((slot) => (
      <option key={slot.starts_at} value={slot.starts_at}>
        {formatPeriod(slot, timezone)}
      </option>
    ))}
  </select>
);

export default SlotSelector;
