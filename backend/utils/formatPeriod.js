// "Tuesday, 29 December 2026, 18:00-19:30" in the field's own time zone.
const formatPeriod = (startsAt, endsAt, timeZone) => {
  const format = (date, options) =>
    new Intl.DateTimeFormat("en-GB", { timeZone, ...options }).format(date);
  const day = format(startsAt, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = (date) => format(date, { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time(startsAt)}-${time(endsAt)}`;
};

module.exports = formatPeriod;
