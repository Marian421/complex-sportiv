// A random key, 32 hex characters. Not crypto.randomUUID(): browsers only offer that on
// https and localhost, and this must also work on a plain http address.
const newBookingKey = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
};

export default newBookingKey;
