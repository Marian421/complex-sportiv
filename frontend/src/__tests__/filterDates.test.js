import filterDates from "../services/filterDates";
import dayjs from "dayjs";

describe("filterDates", () => {
  // fixed clock, so the results don't depend on when the tests run
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2025, 3, 24, 12, 0) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const today = dayjs(new Date(2025, 3, 24));
  const tomorrow = today.add(1, "day");
  const yesterday = today.subtract(1, "day");

  const reservations = [
    {
      id: 1,
      reservation_date: today,
      start_time: "18:00:00",
    },
    {
      id: 2,
      reservation_date: tomorrow,
      start_time: "18:00:00",
    },
    {
      id: 3,
      reservation_date: yesterday,
      start_time: "18:00:00",
    },
  ];

  it("should return all entries", () => {
    expect(filterDates(reservations, "all")).toEqual(reservations);
  });

  it("should return upcoming reservations", () => {
    expect(filterDates(reservations, "upcoming")[0]).toEqual(reservations[0]);
    expect(filterDates(reservations, "upcoming")[1]).toEqual(reservations[1]);
  });

  it("should return yesterday date", () => {
    expect(filterDates(reservations, "past")[0]).toEqual(reservations[2]);
  });

  it("should return today's date", () => {
    expect(filterDates(reservations, "today")[0]).toEqual(reservations[0]);
  });

  it("should return all entries for an invalid filter", () => {
    expect(filterDates(reservations, "invalid")).toEqual(reservations);
  });

  it("should handle empty reservations", () => {
    expect(filterDates([], "today")).toEqual([]);
  });

  it("should return an empty array if reservation date is invalid", () => {
    const invalidReservations = [
      { id: 1, reservation_date: "invalid-date", start_time: "18:00:00" },
      { id: 2, reservation_date: null, start_time: "18:00:00" },
    ];

    const result = filterDates(invalidReservations, "all");
    expect(result).toEqual([]);
  });

  it("should handle null or undefined reservation", () => {
    const invalidReservations = [
      {
        id: 1,
        reservation_date: today.format("YYYY-MM-DD"),
        start_time: "18:00:00",
      },
      null,
      { id: 2, reservation_date: tomorrow, start_time: "18:00:00" },
    ];

    const result = filterDates(invalidReservations, "all");
    expect(result).toEqual([
      {
        id: 1,
        reservation_date: today.format("YYYY-MM-DD"),
        start_time: "18:00:00",
      },
      { id: 2, reservation_date: tomorrow, start_time: "18:00:00" },
    ]);
  });

  it("should use the current date on every call", () => {
    expect(filterDates(reservations, "today")).toEqual([reservations[0]]);

    jest.setSystemTime(new Date(2025, 3, 25, 12, 0));

    expect(filterDates(reservations, "today")).toEqual([reservations[1]]);
  });
});
