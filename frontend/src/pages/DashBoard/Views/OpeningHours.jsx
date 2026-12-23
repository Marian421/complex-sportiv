import { useEffect, useState } from "react";
import { getOpeningHours, saveOpeningHours } from "../../../services/api";
import ErrorMessage from "../../../components/ErrorMessage";
import SuccessMessage from "../../../components/SuccessMessage";
import FieldSelector from "../Components/FieldSelector";
import useFieldAndDateManager from "../hooks/useFieldAndDateManager";
import styles from "./styles/OpeningHours.module.css";

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

// "00:00", "00:30" ... "24:00"
const TIMES = Array.from({ length: 49 }, (_, i) => {
  const hour = String(Math.floor(i / 2)).padStart(2, "0");
  return `${hour}:${i % 2 ? "30" : "00"}`;
});

// The API leaves closed days out; the form needs a row for every day
const toRows = (hours) =>
  WEEKDAYS.map((name, i) => {
    const day = hours.find((item) => item.weekday === i + 1);
    return {
      weekday: i + 1,
      name,
      isOpen: Boolean(day),
      opens: day?.opens ?? "10:00",
      closes: day?.closes ?? "22:00",
    };
  });

const OpeningHours = () => {
  const { fieldId, setFieldId, fields, loadError } = useFieldAndDateManager();
  const [rows, setRows] = useState(null); // null = not loaded, so nothing to save
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!fieldId) return;

    let outdated = false; // set when another field is chosen meanwhile

    const loadHours = async () => {
      setRows(null);
      setErrorMessage("");
      setSuccessMessage("");
      try {
        const response = await getOpeningHours(fieldId);
        const hours = await response.json();
        if (!outdated) setRows(toRows(hours));
      } catch (error) {
        if (!outdated) setErrorMessage(error.message);
      }
    };

    loadHours();

    return () => {
      outdated = true;
    };
  }, [fieldId]);

  const changeRow = (weekday, change) => {
    setSuccessMessage("");
    setRows(
      rows.map((row) =>
        row.weekday === weekday ? { ...row, ...change } : row,
      ),
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const hours = rows
      .filter((row) => row.isOpen)
      .map(({ weekday, opens, closes }) => ({ weekday, opens, closes }));

    setErrorMessage("");
    setSuccessMessage("");
    setSaving(true);
    try {
      await saveOpeningHours(fieldId, hours);
      setSuccessMessage("Opening hours saved");
    } catch (error) {
      setErrorMessage(error.message);
    }
    setSaving(false);
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* locked while saving, so the result always belongs to the field on screen */}
      <fieldset className={styles.form} disabled={saving}>
        <FieldSelector fields={fields} value={fieldId} onChange={setFieldId} />
        {rows?.map((row) => (
          <div key={row.weekday} className={styles.row}>
            <label className={styles.day}>
              <input
                type="checkbox"
                checked={row.isOpen}
                onChange={(e) =>
                  changeRow(row.weekday, { isOpen: e.target.checked })
                }
              />
              {row.name}
            </label>
            {row.isOpen ? (
              <>
                <select
                  aria-label={`${row.name} opens`}
                  value={row.opens}
                  onChange={(e) =>
                    changeRow(row.weekday, { opens: e.target.value })
                  }
                >
                  {TIMES.slice(0, -1).map((time) => (
                    <option key={time}>{time}</option>
                  ))}
                </select>
                -
                <select
                  aria-label={`${row.name} closes`}
                  value={row.closes}
                  onChange={(e) =>
                    changeRow(row.weekday, { closes: e.target.value })
                  }
                >
                  {TIMES.slice(1).map((time) => (
                    <option key={time}>{time}</option>
                  ))}
                </select>
              </>
            ) : (
              "Closed"
            )}
          </div>
        ))}
        <ErrorMessage message={errorMessage || loadError} />
        <SuccessMessage message={successMessage} />
        <button type="submit" disabled={!rows}>
          Save
        </button>
      </fieldset>
    </form>
  );
};

export default OpeningHours;
