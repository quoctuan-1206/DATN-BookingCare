const EMPTY_PROFILE = Object.freeze({
  first_name: "",
  last_name: "",
  phone: "",
  gender: "",
  date_of_birth: "",
  address: "",
});

export function toProfileForm(user) {
  if (!user) return { ...EMPTY_PROFILE };
  return {
    first_name: user.first_name || "",
    last_name: user.last_name || "",
    phone: user.phone || "",
    gender: user.gender || "",
    date_of_birth: user.date_of_birth ? String(user.date_of_birth).slice(0, 10) : "",
    address: user.address || "",
  };
}

export function toProfilePayload(form = {}) {
  return {
    first_name: String(form.first_name || "").trim(),
    last_name: String(form.last_name || "").trim(),
    phone: String(form.phone || "").trim() || null,
    gender: form.gender || null,
    date_of_birth: form.date_of_birth || null,
    address: String(form.address || "").trim() || null,
  };
}
