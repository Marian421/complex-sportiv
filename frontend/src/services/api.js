const BASE_URL = import.meta.env.VITE_API_URL || "/api";

const fetchData = async (url, options = {}) => {
  try {
    const response = await fetch(`${BASE_URL}${url}`, options);

    if (!response.ok) {
      // a proxy error page (e.g. 502 from nginx) is HTML, not JSON
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Error: ${response.status}`);
    }

    return response;
  } catch (error) {
    console.error("API Error:", error.message);
    throw error;
  }
};

export const loginUser = async (formData) => {
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(formData),
    credentials: "include",
  };

  return fetchData("/auth/login", options);
};

export const registerUser = async (formData) => {
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(formData),
  };

  return fetchData("/auth/register", options);
};

export const forgotPassword = async (email) => {
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  };

  return fetchData("/auth/reset", options);
};

export const verifyResetCode = async (code) => {
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  };

  return fetchData("/auth/verify-reset-code", options);
};

export const resetPassword = async (code, newPassword) => {
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, newPassword }),
  };

  return fetchData("/auth/reset-password", options);
};

export const getCurrentUser = async () => {
  const options = {
    credentials: "include",
  };
  return fetchData("/auth/me", options);
};

export const handleLogout = async () => {
  const options = {
    method: "POST",
    credentials: "include",
  };

  return fetchData("/auth/logout", options);
};

export const fetchFields = async () => {
  return fetchData("/fields");
};

export const timeSlots = async (fieldId, date) => {
  const dateToUse = date || new Date().toISOString().split("T")[0];
  return fetchData(
    `/fields/${fieldId}/availability/?date=${encodeURIComponent(dateToUse)}`,
  );
};

export const bookField = async (fieldId, slotId, date, bookingKey) => {
  const options = {
    method: "POST",
    headers: { "Idempotency-Key": bookingKey },
    credentials: "include",
  };

  return fetchData(
    `/fields/book/${fieldId}/${slotId}/?date=${encodeURIComponent(date)}`,
    options,
  );
};

export const postField = async (data) => {
  const options = {
    method: "POST",
    credentials: "include",
    body: data,
  };

  return fetchData("/admin/add-field", options);
};

export const deleteUser = async () => {
  const options = {
    method: "DELETE",
    credentials: "include",
  };

  return fetchData("/auth/delete-account", options);
};

export const getReservations = async () => {
  const options = {
    method: "GET",
    credentials: "include",
  };

  return fetchData("/fields/reservations-history", options);
};

export const cancelReservation = async (reservationId) => {
  const options = {
    method: "DELETE",
    credentials: "include",
  };

  return fetchData(`/fields/cancel-reservation/${reservationId}`, options);
};

export const makeReservation = async (formData) => {
  const options = {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(formData),
  };

  return fetchData("/admin/make-reservation", options);
};

export const deleteField = async (field_id) => {
  const options = {
    method: "DELETE",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ field_id }),
  };

  return fetchData("/admin/delete-field", options);
};

export const seeReservations = async (data) => {
  const queryParams = new URLSearchParams(data).toString();

  const options = {
    method: "GET",
    credentials: "include",
  };

  return fetchData(`/admin/see-reservations?${queryParams}`, options);
};
