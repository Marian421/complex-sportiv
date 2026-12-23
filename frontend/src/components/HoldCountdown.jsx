import { useEffect, useState } from "react";
import formatCountdown from "../services/formatCountdown";

const timeLeft = (expiresAt) => new Date(expiresAt) - Date.now();

// onExpire must be a stable function (useCallback), or it runs on every render after zero
const HoldCountdown = ({ expiresAt, onExpire }) => {
  const [left, setLeft] = useState(() => timeLeft(expiresAt));
  const expired = left <= 0;

  useEffect(() => {
    // read the clock each time: browsers slow down timers in background tabs
    const timer = setInterval(() => setLeft(timeLeft(expiresAt)), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  useEffect(() => {
    if (expired && onExpire) onExpire();
  }, [expired, onExpire]);

  return <span>{formatCountdown(left)}</span>;
};

export default HoldCountdown;
