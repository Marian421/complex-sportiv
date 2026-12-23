const GuestInfo = ({ formData, onChange }) => (
  <>
    <input
      type="text"
      name="guestName"
      placeholder="Guest name"
      value={formData.guestName}
      onChange={onChange}
    />
    <input
      type="tel"
      name="guestPhone"
      placeholder="Guest phone number"
      value={formData.guestPhone}
      onChange={onChange}
    />
  </>
);

export default GuestInfo;
