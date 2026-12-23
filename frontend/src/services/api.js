const BASE_URL = import.meta.env.VITE_API_URL || "/api";

const fetchData = async (url, options = {}) => {
  try {
    const response = await fetch(`${BASE_URL}${url}`, options);

    if (!response.ok) {
      // a proxy error page (e.g. 502 from nginx) is HTML, not JSON
      const errorData = await response.json().catch(() => ({}));
      const error = new Error(errorData.message || `Error: ${response.status}`);
      error.status = response.status;
      throw error;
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

export const getAvailability = async (fieldId, date, minutes) => {
  const queryParams = new URLSearchParams({ date, minutes }).toString();

  return fetchData(`/fields/${fieldId}/availability?${queryParams}`);
};

// for an EventSource, which makes its own request
export const fieldEventsUrl = (fieldId) =>
  `${BASE_URL}/fields/${fieldId}/events`;

export const getOpeningHours = async (fieldId) => {
  return fetchData(`/fields/${fieldId}/hours`);
};

export const saveOpeningHours = async (fieldId, hours) => {
  const options = {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hours }),
  };

  return fetchData(`/admin/fields/${fieldId}/hours`, options);
};

export const bookField = async (fieldId, startsAt, minutes, bookingKey) => {
  const options = {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": bookingKey,
    },
    body: JSON.stringify({ fieldId, startsAt, minutes }),
  };

  return fetchData("/reservations", options);
};

export const payReservation = async (reservationId) => {
  const options = {
    method: "POST",
    credentials: "include",
  };

  return fetchData(`/reservations/${reservationId}/pay`, options);
};

export const postField = async (data) => {
  const options = {
    method: "POST",
    credentials: "include",
    body: data,
  };

  return fetchData("/admin/fields", options);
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

  return fetchData("/reservations", options);
};

export const cancelReservation = async (reservationId) => {
  const options = {
    method: "DELETE",
    credentials: "include",
  };

  return fetchData(`/reservations/${reservationId}`, options);
};

export const makeReservation = async (formData, bookingKey) => {
  const options = {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": bookingKey,
    },
    body: JSON.stringify(formData),
  };

  return fetchData("/admin/reservations", options);
};

export const deleteField = async (fieldId) => {
  const options = {
    method: "DELETE",
    credentials: "include",
  };

  return fetchData(`/admin/fields/${fieldId}`, options);
};

export const seeReservations = async (data) => {
  const queryParams = new URLSearchParams(data).toString();

  const options = {
    method: "GET",
    credentials: "include",
  };

  return fetchData(`/admin/reservations?${queryParams}`, options);
};
