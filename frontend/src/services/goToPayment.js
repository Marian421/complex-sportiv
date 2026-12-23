import { payReservation } from "./api";

// Leaves our site. The provider sends the user back to /profile?reservation=<id>.
const goToPayment = async (reservationId) => {
  const response = await payReservation(reservationId);
  const { url } = await response.json();
  window.location.assign(url);
};

export default goToPayment;
