// The API sends exact moments in UTC. These helpers show a moment as the clock on the
// field's wall does, whatever timezone the browser is in.

// "2025-04-24" (Swedish dates are written exactly like that)
export const dayAtField = (moment, timeZone) =>
  new Date(moment).toLocaleDateString("sv-SE", { timeZone });

export const todayAtField = (timeZone) => dayAtField(Date.now(), timeZone);

// "24-04-2025"
export const formatDate = (moment, timeZone) =>
  dayAtField(moment, timeZone).split("-").reverse().join("-");

const formatTime = (moment, timeZone) =>
  new Date(moment).toLocaleTimeString("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  });

// "18:00 - 19:30"
export const formatPeriod = ({ starts_at, ends_at }, timeZone) =>
  `${formatTime(starts_at, timeZone)} - ${formatTime(ends_at, timeZone)}`;
