import { dayAtField, todayAtField } from "./fieldTime";

const filterDates = (reservations, dateFilter) => {
  return reservations.filter(({ starts_at, timezone }) => {
    const startsAt = new Date(starts_at);

    switch (dateFilter) {
      case "today":
        return dayAtField(startsAt, timezone) === todayAtField(timezone);
      case "past":
        return startsAt < Date.now();
      case "upcoming":
        return startsAt > Date.now();
      default:
        return true;
    }
  });
};

export default filterDates;
