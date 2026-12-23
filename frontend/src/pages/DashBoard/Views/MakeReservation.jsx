import { useState } from "react";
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

  const freeSlots = (slots ?? []).filter((slot) => slot.available);
  // the chosen time can disappear when the day or duration changes
  const selectedSlot =
    freeSlots.find((slot) => slot.starts_at === chosenSlot) ?? freeSlots[0];

  const handleSubmit = async (e) => {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");
    setLoading(true);
    try {
      await makeReservation({
        ...formData,
        fieldId,
        startsAt: selectedSlot.starts_at,
        minutes,
      });
      setSuccessMessage("Reservation made");
    } catch (error) {
      setErrorMessage(error.message);
    }
    // after a failure too: the slot may have just been taken
    await reload();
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
