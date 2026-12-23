// 61000 -> "01:01"
const formatCountdown = (milliseconds) => {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const pad = (number) => String(number).padStart(2, "0");

  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
};

export default formatCountdown;
