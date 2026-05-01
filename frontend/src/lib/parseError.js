// Maps API validation errors to friendly messages
const friendlyMessages = {
  email:    "Please enter a valid email address.",
  password: "Password must contain letters, numbers and symbols.",
  username: "Username is already taken.",
  name:     "Please enter a valid name.",
};

export function parseApiError(err) {
  if (!err) return "Something went wrong.";

  // String detail
  if (typeof err.detail === "string") {
    const d = err.detail.toLowerCase();
    if (d.includes("email"))    return friendlyMessages.email;
    if (d.includes("password")) return friendlyMessages.password;
    if (d.includes("username") || d.includes("already")) return friendlyMessages.username;
    return err.detail;
  }

  // Array of validation errors (FastAPI style)
  if (Array.isArray(err.detail)) {
    const first = err.detail[0];
    const field = first?.loc?.[first.loc.length - 1] || "";
    const msg   = (first?.msg || "").toLowerCase();

    if (field === "email"    || msg.includes("email"))    return friendlyMessages.email;
    if (field === "password" || msg.includes("password")) return friendlyMessages.password;
    if (field === "username" || msg.includes("username")) return friendlyMessages.username;
    if (field === "name"     || msg.includes("name"))     return friendlyMessages.name;
    return first?.msg || "Invalid input.";
  }

  return err.message || "Something went wrong.";
}
