import { Link } from "react-router-dom";
import { useState } from "react";
import { forgotPassword } from "../services/api";
import ErrorMessage from "../components/ErrorMessage";

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await forgotPassword(email);
      setErrorMessage("");
      setSubmitted(true);
    } catch (error) {
      console.error("Fetch error", error.message);
      setErrorMessage(error.message);
      setEmail("");
    }
  };

  return (
    <div>
      <h1>Forgot your password?</h1>
      {!submitted ? (
        <form onSubmit={handleSubmit}>
          <p>Enter your email and we’ll send you a reset link.</p>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <ErrorMessage message={errorMessage} />
          <button type="submit">Send reset link</button>
          <div>
            <Link to="/login">Back to login</Link>
          </div>
        </form>
      ) : (
        <div>
          Check your email — if it exists in our system, you’ll get a reset link
          shortly.
          <div>
            <Link to="/login">Back to login</Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default ForgotPasswordPage;
