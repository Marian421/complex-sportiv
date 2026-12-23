import isUpcomingReservation from "../services/isUpcomingReservation";

describe("isUpcomingReservation", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2025-04-24T12:00:00.000Z") });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("should return true while more than 30 minutes remain", () => {
    expect(isUpcomingReservation("2025-04-24T12:31:00.000Z")).toBe(true);
    expect(isUpcomingReservation("2025-04-25T12:00:00.000Z")).toBe(true);
  });

  it("should return false from exactly 30 minutes before", () => {
    expect(isUpcomingReservation("2025-04-24T12:30:00.000Z")).toBe(false);
  });

  it("should return false if the reservation is in the past", () => {
    expect(isUpcomingReservation("2025-04-23T12:00:00.000Z")).toBe(false);
  });
});
