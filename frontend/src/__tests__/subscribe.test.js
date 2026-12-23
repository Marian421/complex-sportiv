import subscribe from "../services/subscribe";

class FakeEventSource {
  static CLOSED = 2;
  static all = [];

  constructor(url) {
    this.url = url;
    this.readyState = 1;
    this.close = jest.fn();
    FakeEventSource.all.push(this);
  }
}

describe("subscribe", () => {
  let onChange;
  let stop;
  const last = () => FakeEventSource.all.at(-1);

  beforeEach(() => {
    jest.useFakeTimers();
    globalThis.EventSource = FakeEventSource;
    FakeEventSource.all = [];
    onChange = jest.fn();
    stop = subscribe("/events", onChange);
    last().onopen();
  });

  afterEach(() => {
    stop();
    jest.useRealTimers();
    delete globalThis.EventSource;
  });

  it("should call onChange once for events close together", () => {
    last().onmessage();
    last().onmessage();
    jest.advanceTimersByTime(200);
    expect(onChange).toHaveBeenCalledTimes(1);

    last().onmessage();
    jest.advanceTimersByTime(200);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("should not call onChange for the first connection", () => {
    jest.advanceTimersByTime(1000);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("should look again after the browser reconnected", () => {
    last().readyState = 0; // the browser is already trying again
    last().onerror();
    last().onopen();
    jest.advanceTimersByTime(200);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(FakeEventSource.all).toHaveLength(1);
  });

  it("should reconnect itself when the browser gave up", () => {
    last().readyState = FakeEventSource.CLOSED;
    last().onerror();
    jest.advanceTimersByTime(2000);
    expect(FakeEventSource.all).toHaveLength(2);

    last().onopen();
    jest.advanceTimersByTime(200);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("should do nothing more after stopping", () => {
    last().onmessage();
    last().readyState = FakeEventSource.CLOSED;
    last().onerror();
    stop();
    jest.advanceTimersByTime(60000);
    expect(onChange).not.toHaveBeenCalled();
    expect(last().close).toHaveBeenCalled();
    expect(FakeEventSource.all).toHaveLength(1);
  });
});
