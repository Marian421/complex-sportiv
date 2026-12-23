import { useState } from "react";
import { postField } from "../../../services/api";
import { useAuth } from "../../../contexts/AuthContext";
import ErrorMessage from "../../../components/ErrorMessage";
import SuccessMessage from "../../../components/SuccessMessage";

const EMPTY_FORM = {
  name: "",
  description: "",
  location: "",
  price_per_hour: "",
  image: null,
};

const AddField = () => {
  const { user } = useAuth();

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    if (name === "image") {
      setFormData({ ...formData, image: files[0] });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const data = new FormData();
    Object.keys(formData).forEach((key) => {
      if (formData[key] !== null) data.append(key, formData[key]);
    });

    setErrorMessage("");
    setSuccessMessage("");
    setLoading(true);
    try {
      await postField(data);
      form.reset();
      setFormData(EMPTY_FORM);
      setSuccessMessage(
        "Field added. You can change its schedule under Opening hours.",
      );
    } catch (error) {
      setErrorMessage(error.message);
    }
    setLoading(false);
  };

  if (!user || user.role !== "admin") return <p>You have to be an admin</p>;

  return (
    <form onSubmit={handleSubmit}>
      <input name="name" placeholder="Name" onChange={handleChange} />
      <input
        name="description"
        placeholder="Description"
        onChange={handleChange}
      />
      <input name="location" placeholder="Location" onChange={handleChange} />
      <input
        name="price_per_hour"
        placeholder="Price"
        onChange={handleChange}
      />
      <input name="image" type="file" onChange={handleChange} />
      <ErrorMessage message={errorMessage} />
      <SuccessMessage message={successMessage} />
      <button type="submit" disabled={loading}>
        Add Field
      </button>
    </form>
  );
};

export default AddField;
