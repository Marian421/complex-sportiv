const THIRTY_MINUTES = 30 * 60 * 1000;

// a reservation can be cancelled while more than 30 minutes remain
const isUpcomingReservation = (startsAt) =>
  new Date(startsAt) - Date.now() > THIRTY_MINUTES;

export default isUpcomingReservation;
