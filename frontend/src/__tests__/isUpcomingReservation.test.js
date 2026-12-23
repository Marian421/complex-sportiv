import isUpcomingReservation from "../services/isUpcomingReservation";
import dayjs from "dayjs";

describe("isUpcomingReservation", () => {
  // fixed clock: 24 April 2025, 12:00
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2025, 3, 24, 12, 0) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("should compare the start of the time interval with a 30 minute limit", () => {
    const today = dayjs().toISOString();
    expect(isUpcomingReservation(today, "12:30 PM - 2:00 PM")).toBe(true);
    expect(isUpcomingReservation(today, "12:29 PM - 2:00 PM")).toBe(false);
  });

  it("should return true if the reservation date is in the future", () => {
    const futureDate = dayjs().add(1, "day").toISOString();
    expect(isUpcomingReservation(futureDate)).toBe(true);
  });

  it("should return false if the reservation already started today", () => {
    const today = dayjs().toISOString();
    expect(isUpcomingReservation(today, "11:00 AM - 12:30 PM")).toBe(false);
  });

  it("should return true if the reservation is later today", () => {
    const today = dayjs().toISOString();
    expect(isUpcomingReservation(today, "6:00 PM - 7:30 PM")).toBe(true);
  });

  it("should return false if the reservation date is in the past", () => {
    const pastDate = dayjs().subtract(1, "day").toISOString();
    expect(isUpcomingReservation(pastDate)).toBe(false);
  });
});
