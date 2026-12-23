import { useRef, useState } from "react";
import { makeReservation } from "../../../services/api";
import { DEFAULT_DURATION } from "../../../services/bookingRules";
import useAvailability from "../../../hooks/useAvailability";
import DurationPicker from "../../../components/DurationPicker";
import ErrorMessage from "../../../components/ErrorMessage";
import SuccessMessage from "../../../components/SuccessMessage";
import GuestInfo from "../Components/GuestInfo";
import DatePicker from "../Components/DatePicker";
import FieldSelector from "../Components/FieldSelector";
import SlotSelector from "../Components/SlotSelector";
import useFieldAndDateManager from "../hooks/useFieldAndDateManager";

const MakeReservation = () => {
  const {
    fieldId,
    setFieldId,
    field,
    fields,
    today,
    selectedDate,
    setSelectedDate,
    loadError,
  } = useFieldAndDateManager();

  const [minutes, setMinutes] = useState(DEFAULT_DURATION);
  const {
    slots,
    error: slotsError,
    reload,
  } = useAvailability(fieldId, selectedDate, minutes);

  const [formData, setFormData] = useState({
    guestName: "",
    guestPhone: "",
  });
  const [chosenSlot, setChosenSlot] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const lastTry = useRef({});

  const freeSlots = (slots ?? []).filter((slot) => slot.available);
  // Undefined until the admin picks a time, or when the picked one is no longer free.
  // Never pick one for them: a second click could then book a time nobody asked for.
  const selectedSlot = freeSlots.find((slot) => slot.starts_at === chosenSlot);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");
    setLoading(true);

    const reservation = {
      ...formData,
      fieldId,
      startsAt: selectedSlot.starts_at,
      minutes,
    };
    // The same form sent again repeats the same booking; a changed form is a new one
    const form = JSON.stringify(reservation);
    if (lastTry.current.form !== form) {
      lastTry.current = { form, bookingKey: crypto.randomUUID() };
    }

    try {
      await makeReservation(reservation, lastTry.current.bookingKey);
      lastTry.current = {};
      setSuccessMessage("Reservation made");
      setChosenSlot("");
      await reload();
    } catch (error) {
      if (error.status === 409) {
        setErrorMessage(`${error.message}. Please choose another time.`);
        setChosenSlot("");
        await reload();
      } else {
        // Say, the connection dropped: the time may be booked already. Keep the form as
        // it is, so trying again sends the same booking with the same key.
        setErrorMessage(error.message);
      }
    }
    setLoading(false);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <form onSubmit={handleSubmit}>
      <GuestInfo formData={formData} onChange={handleChange} />
      <FieldSelector fields={fields} value={fieldId} onChange={setFieldId} />
      <DatePicker
        selectedDate={selectedDate}
        today={today}
        onChange={setSelectedDate}
      />
      <DurationPicker minutes={minutes} onChange={setMinutes} />
      <SlotSelector
        slots={freeSlots}
        timezone={field?.timezone}
        value={selectedSlot?.starts_at ?? ""}
        onChange={setChosenSlot}
      />
      <ErrorMessage message={errorMessage || slotsError || loadError} />
      <SuccessMessage message={successMessage} />
      <button type="submit" disabled={!selectedSlot || loading}>
        Rezerva
      </button>
    </form>
  );
};

export default MakeReservation;
