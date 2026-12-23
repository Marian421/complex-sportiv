import { useState } from "react";
import { makeReservation } from "../../../services/api";
import GuestInfo from "../Components/GuestInfo";
import DatePicker from "../Components/DatePicker";
import FieldSelector from "../Components/FieldSelector";
import SlotSelector from "../Components/SlotSelector";
import ErrorMessage from "../../../components/ErrorMessage";
import useFieldAndDateManager from "../hooks/useFieldAndDateManager";

const MakeReservation = () => {
  const {
    fieldId,
    setFieldId,
    selectedDate,
    setSelectedDate,
    selectedSlot,
    setSelectedSlot,
    fields,
    slots,
    fetchTimeSlots,
    loadError,
  } = useFieldAndDateManager();

  const [formData, setFormData] = useState({
    guest_name: "",
    guest_phone: "",
  });
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      ...formData,
      fieldId,
      slotId: selectedSlot,
      date: selectedDate,
    };

    setErrorMessage("");
    try {
      await makeReservation(payload);
    } catch (error) {
      setErrorMessage(error.message);
    }
    // after a failure too: the slot may have just been taken
    await fetchTimeSlots();
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <form onSubmit={handleSubmit}>
      <GuestInfo formData={formData} onChange={handleChange} />
      <DatePicker selectedDate={selectedDate} onChange={setSelectedDate} />
      <FieldSelector fields={fields} value={fieldId} onChange={setFieldId} />
      <SlotSelector
        slots={slots}
        value={selectedSlot}
        onChange={setSelectedSlot}
      />
      <ErrorMessage message={errorMessage || loadError} />
      <button type="submit">Rezerva</button>
    </form>
  );
};

export default MakeReservation;
