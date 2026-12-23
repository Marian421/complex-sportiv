import {
  dayAtField,
  formatDate,
  formatPeriod,
  todayAtField,
} from "../services/fieldTime";

const BUCHAREST = "Europe/Bucharest";

// the tests run in UTC (see jest.config.cjs), so the zone really comes from the argument
describe("fieldTime", () => {
  it("should show summer times 3 hours ahead of UTC", () => {
    const period = {
      starts_at: "2025-07-10T15:00:00.000Z",
      ends_at: "2025-07-10T16:30:00.000Z",
    };
    expect(formatPeriod(period, BUCHAREST)).toBe("18:00 - 19:30");
  });

  it("should show winter times 2 hours ahead of UTC", () => {
    const period = {
      starts_at: "2025-01-10T16:00:00.000Z",
      ends_at: "2025-01-10T17:30:00.000Z",
    };
    expect(formatPeriod(period, BUCHAREST)).toBe("18:00 - 19:30");
  });

  it("should write midnight as 00:00", () => {
    const period = {
      starts_at: "2025-07-10T19:30:00.000Z",
      ends_at: "2025-07-10T21:00:00.000Z",
    };
    expect(formatPeriod(period, BUCHAREST)).toBe("22:30 - 00:00");
  });

  it("should use the field's day, which can already be tomorrow", () => {
    expect(dayAtField("2025-04-24T21:00:00.000Z", BUCHAREST)).toBe(
      "2025-04-25",
    );
    expect(dayAtField("2025-04-24T20:59:00.000Z", BUCHAREST)).toBe(
      "2025-04-24",
    );
    expect(formatDate("2025-04-24T21:00:00.000Z", BUCHAREST)).toBe(
      "25-04-2025",
    );
  });

  it("should give today's date at the field", () => {
    jest.useFakeTimers({ now: new Date("2025-01-10T22:30:00.000Z") });
    expect(todayAtField(BUCHAREST)).toBe("2025-01-11");
    expect(todayAtField("America/New_York")).toBe("2025-01-10");
    jest.useRealTimers();
  });
});
