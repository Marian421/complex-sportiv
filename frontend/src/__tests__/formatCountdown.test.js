import formatCountdown from "../services/formatCountdown";

describe("formatCountdown", () => {
  it("should show minutes and seconds", () => {
    expect(formatCountdown(600000)).toBe("10:00");
    expect(formatCountdown(61000)).toBe("01:01");
  });

  it("should reach zero only when the time is really over", () => {
    expect(formatCountdown(1)).toBe("00:01");
    expect(formatCountdown(0)).toBe("00:00");
  });

  it("should not go below zero", () => {
    expect(formatCountdown(-5000)).toBe("00:00");
  });
});
