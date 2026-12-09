import test from "node:test";
import assert from "node:assert/strict";
import { toProfileForm, toProfilePayload } from "./profile-form.js";

test("toProfileForm maps a user into editable profile fields", () => {
  const form = toProfileForm({
    first_name: "An",
    last_name: "Nguyễn",
    phone: "0901234567",
    gender: "Male",
    date_of_birth: "1990-01-02T00:00:00.000Z",
    address: "TP.HCM",
  });

  assert.deepEqual(form, {
    first_name: "An",
    last_name: "Nguyễn",
    phone: "0901234567",
    gender: "Male",
    date_of_birth: "1990-01-02",
    address: "TP.HCM",
  });
});

test("toProfileForm returns empty fields for a missing user", () => {
  assert.deepEqual(toProfileForm(null), {
    first_name: "",
    last_name: "",
    phone: "",
    gender: "",
    date_of_birth: "",
    address: "",
  });
});

test("toProfilePayload trims fields and converts blanks to null", () => {
  assert.deepEqual(
    toProfilePayload({
      first_name: "  An  ",
      last_name: " Nguyễn ",
      phone: "   ",
      gender: "",
      date_of_birth: "",
      address: "  ",
    }),
    {
      first_name: "An",
      last_name: "Nguyễn",
      phone: null,
      gender: null,
      date_of_birth: null,
      address: null,
    },
  );
});
