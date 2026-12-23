import filterDates from "../services/filterDates";

describe("filterDates", () => {
  // fixed clock: 24 April 2025, 15:00 in Bucharest
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2025-04-24T12:00:00.000Z") });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const timezone = "Europe/Bucharest";
  const today = { id: 1, starts_at: "2025-04-24T15:00:00.000Z", timezone };
  const tomorrow = { id: 2, starts_at: "2025-04-25T15:00:00.000Z", timezone };
  const yesterday = { id: 3, starts_at: "2025-04-23T15:00:00.000Z", timezone };
  const reservations = [today, tomorrow, yesterday];

  it("should return all entries", () => {
    expect(filterDates(reservations, "all")).toEqual(reservations);
  });

  it("should return upcoming reservations", () => {
    expect(filterDates(reservations, "upcoming")).toEqual([today, tomorrow]);
  });

  it("should return past reservations", () => {
    expect(filterDates(reservations, "past")).toEqual([yesterday]);
  });

  it("should return today's reservations", () => {
    expect(filterDates(reservations, "today")).toEqual([today]);
  });

  it("should decide what today is in the field's timezone", () => {
    // 00:30 on the 25th in Bucharest, still the 24th in UTC
    const afterMidnight = { starts_at: "2025-04-24T21:30:00.000Z", timezone };
    expect(filterDates([afterMidnight], "today")).toEqual([]);
  });

  it("should return all entries for an invalid filter", () => {
    expect(filterDates(reservations, "invalid")).toEqual(reservations);
  });

  it("should handle empty reservations", () => {
    expect(filterDates([], "today")).toEqual([]);
  });

  it("should use the current date on every call", () => {
    expect(filterDates(reservations, "today")).toEqual([today]);

    jest.setSystemTime(new Date("2025-04-25T12:00:00.000Z"));

    expect(filterDates(reservations, "today")).toEqual([tomorrow]);
  });
});
