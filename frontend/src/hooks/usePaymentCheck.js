import { useEffect, useState } from "react";

const CHECK_FOR = 15000;

// The provider confirms a payment to our API directly, and that message can arrive a
// moment after the user is back. So ask again every second until the answer is there.
// Returns true while it's still checking.
const usePaymentCheck = (reservationId, loadReservations) => {
  const [checking, setChecking] = useState(Boolean(reservationId));

  useEffect(() => {
    if (!reservationId) return;

    let stopped = false;

    const check = async () => {
      setChecking(true);
      const deadline = Date.now() + CHECK_FOR;

      while (!stopped) {
        const reservations = await loadReservations();
        const status = reservations.find(
          (item) => String(item.id) === reservationId,
        )?.status;
        const answered = ["confirmed", "cancelled", "expired"].includes(status);
        if (answered || Date.now() >= deadline) break;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      if (!stopped) setChecking(false);
    };

    check();

    return () => {
      stopped = true;
    };
  }, [reservationId, loadReservations]);

  return checking;
};

export default usePaymentCheck;
