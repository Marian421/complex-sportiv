import { useState } from "react";
import { deleteField } from "../../../services/api";
import FieldSelector from "../Components/FieldSelector";
import useFieldAndDateManager from "../hooks/useFieldAndDateManager";
import ErrorMessage from "../../../components/ErrorMessage";
import Modal from "react-modal";

const RemoveField = () => {
  const { fieldId, setFieldId, fields, loadFields, loadError } =
    useFieldAndDateManager();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const openModal = () => {
    setErrorMessage("");
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    setErrorMessage("");
    try {
      await deleteField(fieldId);
      setIsModalOpen(false);
      await loadFields();
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  return (
    <div>
      <FieldSelector fields={fields} value={fieldId} onChange={setFieldId} />
      <ErrorMessage message={loadError} />
      <button onClick={openModal}>Delete Field</button>

      <Modal
        isOpen={isModalOpen}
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
        <h2>Are you sure you want to delete this field?</h2>
        <ErrorMessage message={errorMessage} />
        <button onClick={handleDelete}>Yes, delete it</button>
        <button onClick={() => setIsModalOpen(false)}>Cancel</button>
      </Modal>
    </div>
  );
};

export default RemoveField;
