import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";
import { RiCalendarLine } from "react-icons/ri";
import { bookField, fetchFields } from "../../services/api";
import newBookingKey from "../../services/newBookingKey";
import goToPayment from "../../services/goToPayment";
import { formatPeriod, todayAtField } from "../../services/fieldTime";
import { DEFAULT_DURATION, MAX_DAYS_AHEAD } from "../../services/bookingRules";
import useAvailability from "../../hooks/useAvailability";
import DurationPicker from "../../components/DurationPicker";
import TimeSlotCard from "../../components/TimeSlotCard";
import Modal from "react-modal";
import { useAuth } from "../../contexts/AuthContext";
import dayjs from "dayjs";
import styles from "./FieldDetails.module.css";
import Navbar from "../../components/Navbar";
import ErrorMessage from "../../components/ErrorMessage";
import HoldCountdown from "../../components/HoldCountdown";

const FieldDetails = () => {
  const { fieldId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [field, setField] = useState(location.state?.field);
  const [fieldMissing, setFieldMissing] = useState(false);
  const [chosenDate, setChosenDate] = useState(null);
  const [minutes, setMinutes] = useState(DEFAULT_DURATION);
  const [showCalendar, setShowCalendar] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [bookingKey, setBookingKey] = useState(null);
  const [hold, setHold] = useState(null); // the unpaid reservation, once we have it
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");

  // Dates are plain "YYYY-MM-DD" days. Until one is picked, it's today where the field is.
  const today = field ? todayAtField(field.timezone) : "";
  const selectedDate = chosenDate ?? today;
  const longDate = dayjs(selectedDate).format("dddd, MMMM D, YYYY");

  const {
    slots,
    error: slotsError,
    reload,
  } = useAvailability(fieldId, selectedDate, minutes);

  // Someone else took the time while the question is on screen. Not after a failed try:
  // then it may be our own booking, and "Yes" must still be able to repeat it.
  const justTaken =
    selectedSlot &&
    !hold &&
    !loading &&
    !bookingError &&
    slots?.find((slot) => slot.starts_at === selectedSlot.starts_at)
      ?.available === false;

  const openModal = (slot) => {
    if (!user) {
      setShowLoginPrompt(true);
      return;
    }
    setBookingError("");
    setSelectedSlot(slot);
    setHold(null);
    // One key per decision to book: pressing "Yes" again repeats the same booking
    setBookingKey(newBookingKey());
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedSlot(null);
  };

  const handleDateChange = (date) => {
    setChosenDate(dayjs(date).format("YYYY-MM-DD"));
    setShowCalendar(false);
  };

  const toggleCalendar = () => {
    setShowCalendar((prevState) => !prevState);
  };

  const handleBooking = async () => {
    setBookingError("");
    setLoading(true);
    try {
      const response = await bookField(
        fieldId,
        selectedSlot.starts_at,
        minutes,
        bookingKey,
      );
      const newHold = await response.json();
      setHold(newHold);
      await goToPayment(newHold.id);
    } catch (error) {
      setBookingError(error.message);
    }
    // refresh after a failure too: the usual reason is that someone else took the slot
    await reload();
    setLoading(false);
  };

  // when the payment page couldn't be opened, the time is still held
  const handlePayAgain = async () => {
    setBookingError("");
    setLoading(true);
    try {
      await goToPayment(hold.id);
    } catch (error) {
      setBookingError(error.message);
    }
    setLoading(false);
  };

  // the field comes from the list page; on a direct link there is no state, so look it up
  useEffect(() => {
    if (field) return;

    const loadField = async () => {
      try {
        const response = await fetchFields();
        const fields = await response.json();
        const found = fields.find((item) => String(item.id) === fieldId);
        setField(found);
        setFieldMissing(!found);
      } catch (error) {
        console.error(error.message);
        setFieldMissing(true);
      }
    };

    loadField();
  }, [field, fieldId]);

  if (!field) {
    return <p>{fieldMissing ? "Missing field details" : "Loading..."}</p>;
  }

  return (
    <div className={styles.fieldDetails}>
      <Navbar option="fieldDetails" />
      <h2>{field.name}</h2>
      <p>{field.description}</p>
      <p>Location: {field.location}</p>
      <p>Price: {field.price_per_hour} lei/ora</p>
      {field.image_path && (
        <img src={field.image_path} alt={field.name} width="400" />
      )}

      <div className={styles.flexRow}>
        <h3>Available Time Slots for {longDate}:</h3>
        <button className={styles.calendarButton} onClick={toggleCalendar}>
          <RiCalendarLine />
        </button>
      </div>

      {showCalendar && (
        <div className={styles.calendarWrapper}>
          <Calendar
            onChange={handleDateChange}
            value={dayjs(selectedDate).toDate()}
            maxDetail="month"
            minDate={dayjs(today).toDate()}
            maxDate={dayjs(today).add(MAX_DAYS_AHEAD, "day").toDate()}
          />
        </div>
      )}

      <label>
        Duration: <DurationPicker minutes={minutes} onChange={setMinutes} />
      </label>

      <ErrorMessage message={slotsError} />

      <div className={styles.timeslotsContainer}>
        {!slots && <div>Loading...</div>}
        {slots?.length === 0 && !slotsError && (
          <div>The field is closed on this day</div>
        )}
        {slots?.map((slot) => (
          <TimeSlotCard
            key={slot.starts_at}
            slot={slot}
            timezone={field.timezone}
            onBook={openModal}
          />
        ))}
      </div>

      <Modal
        isOpen={isModalOpen}
        onRequestClose={closeModal}
        contentLabel="Confirm Booking"
        style={{
          overlay: {
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          },
          content: {
            position: "static",
            inset: "unset",
            maxWidth: "400px",
            width: "90%",
            margin: "auto",
            padding: "20px",
            borderRadius: "12px",
            border: "none",
            textAlign: "center",
            boxShadow: "0 5px 15px rgba(0,0,0,0.3)",
          },
        }}
      >
        <h2>Confirm Booking</h2>
        {selectedSlot && (
          <>
            <p>
              Book <strong>{formatPeriod(selectedSlot, field.timezone)}</strong>{" "}
              on {longDate}?
            </p>
            <p>
              Total price: {((field.price_per_hour * minutes) / 60).toFixed(2)}{" "}
              lei
            </p>
          </>
        )}
        {hold ? (
          <p>
            Held for you: <HoldCountdown expiresAt={hold.hold_expires_at} />
          </p>
        ) : (
          <p>We hold the time for you while you pay on the next page.</p>
        )}
        <ErrorMessage
          message={
            justTaken
              ? "Someone just took this time. Please choose another one."
              : bookingError
          }
        />
        <button
          className={styles.modalButtons}
          onClick={hold ? handlePayAgain : handleBooking}
          disabled={loading || justTaken}
        >
          {hold ? "Pay now" : "Yes, Book it!"}
        </button>
        {hold ? (
          <button
            className={styles.cancel}
            onClick={() => navigate("/profile")}
          >
            Go to my reservations
          </button>
        ) : (
          <button className={styles.cancel} onClick={closeModal}>
            Cancel
          </button>
        )}
        {loading && <p style={{ color: "black" }}>Loading...</p>}
      </Modal>

      <Modal
        isOpen={showLoginPrompt}
        onRequestClose={() => setShowLoginPrompt(false)}
        style={{
          overlay: {
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          },
          content: {
            maxWidth: "400px",
            width: "100%",
            postition: "static",
            inset: "unset",
            maxHeight: "500px",
            margin: "auto",
            padding: "2rem",
            borderRadius: "12px",
            textAlign: "center",
            border: "none",
          },
        }}
      >
        <h2 style={{ color: "black" }}>Please log in to continue</h2>
        <p>You need to be signed in to book a time slot.</p>
        <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
          <button onClick={() => navigate("/login")}>Log In</button>
          <button onClick={() => navigate("/register")}>Register</button>
          <button
            className={styles.cancel}
            onClick={() => setShowLoginPrompt(false)}
          >
            Cancel
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default FieldDetails;
