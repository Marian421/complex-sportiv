import { useState } from "react";
import { postField } from "../../../services/api";
import { useAuth } from "../../../contexts/AuthContext";
import ErrorMessage from "../../../components/ErrorMessage";

const AddField = () => {
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    location: "",
    price_per_hour: "",
    image: null,
  });
  const [errorMessage, setErrorMessage] = useState("");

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
    const data = new FormData();
    Object.keys(formData).forEach((key) => {
      if (formData[key] !== null) data.append(key, formData[key]);
    });

    setErrorMessage("");
    try {
      await postField(data);
    } catch (error) {
      setErrorMessage(error.message);
    }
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
      <button type="submit">Add Field</button>
    </form>
  );
};

export default AddField;
