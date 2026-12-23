const BATCH_FOR = 200;
const MAX_RETRY_DELAY = 30000;

// Listens to a Server-Sent Events stream and calls onChange when something changed.
// Returns a function that stops listening.
const subscribe = (url, onChange) => {
  let source;
  let changeTimer = null;
  let retryTimer = null;
  let retryDelay = 2000;
  let missedSome = false;

  // several events close together cause one call
  const changed = () => {
    changeTimer ??= setTimeout(() => {
      changeTimer = null;
      onChange();
    }, BATCH_FOR);
  };

  const connect = () => {
    source = new EventSource(url);
    source.onmessage = changed;

    source.onopen = () => {
      retryDelay = 2000;
      // events sent while we were disconnected are gone, so look again
      if (missedSome) changed();
      missedSome = false;
    };

    source.onerror = () => {
      missedSome = true;
      // The browser reconnects by itself after a dropped connection, but gives up after
      // an error page (e.g. a 502 while the API restarts). Then it's up to us.
      if (source.readyState !== EventSource.CLOSED) return;
      // the random part keeps all browsers from coming back at the same moment
      retryTimer = setTimeout(connect, retryDelay * (0.5 + Math.random() / 2));
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY);
    };
  };

  connect();

  return () => {
    clearTimeout(changeTimer);
    clearTimeout(retryTimer);
    source.close();
  };
};

export default subscribe;
