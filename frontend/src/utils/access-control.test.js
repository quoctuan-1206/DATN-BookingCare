import test from "node:test";
import assert from "node:assert/strict";
import { getRoleName, getRouteAccess } from "./access-control.js";

const patient = { id: 1, role: { name: "Patient" } };
const doctor = { id: 2, role: { name: "Doctor" } };
const staff = { id: 3, role: { name: "STAFF" } };
const admin = { id: 4, role: { name: "Admin" } };
const receptionist = { id: 5, role: { name: "Receptionist" } };

test("getRoleName supports object role and string role", () => {
  assert.equal(getRoleName(patient), "Patient");
  assert.equal(getRoleName({ role: "Doctor" }), "Doctor");
  assert.equal(getRoleName(null), null);
  assert.equal(getRoleName({}), null);
});

test("guest is sent to login", () => {
  assert.equal(
    getRouteAccess({ user: null, loading: false, roles: ["Patient"] }),
    "login",
  );
});

test("authentication loading never redirects early", () => {
  assert.equal(
    getRouteAccess({ user: null, loading: true, roles: ["Patient"] }),
    "loading",
  );
  assert.equal(
    getRouteAccess({ user: patient, loading: true, roles: ["Patient"] }),
    "loading",
  );
});

test("Patient is allowed only in Patient routes", () => {
  assert.equal(
    getRouteAccess({ user: patient, loading: false, roles: ["Patient"] }),
    "allow",
  );
  assert.equal(
    getRouteAccess({ user: patient, loading: false, roles: ["Doctor"] }),
    "unauthorized",
  );
  assert.equal(
    getRouteAccess({ user: patient, loading: false, roles: ["STAFF", "Admin"] }),
    "unauthorized",
  );
});

test("Doctor is allowed only in Doctor routes and consultation", () => {
  assert.equal(
    getRouteAccess({ user: doctor, loading: false, roles: ["Doctor"] }),
    "allow",
  );
  assert.equal(
    getRouteAccess({ user: doctor, loading: false, roles: ["Patient"] }),
    "unauthorized",
  );
  assert.equal(
    getRouteAccess({
      user: doctor,
      loading: false,
      roles: ["Patient", "Doctor"],
    }),
    "allow",
  );
});

test("Staff and Admin keep their existing groups", () => {
  assert.equal(
    getRouteAccess({ user: staff, loading: false, roles: ["STAFF", "Admin"] }),
    "allow",
  );
  assert.equal(
    getRouteAccess({ user: staff, loading: false, roles: ["Admin"] }),
    "unauthorized",
  );
  assert.equal(
    getRouteAccess({ user: admin, loading: false, roles: ["Admin"] }),
    "allow",
  );
  assert.equal(
    getRouteAccess({ user: admin, loading: false, roles: ["STAFF", "Admin"] }),
    "allow",
  );
});

test("Receptionist and unknown roles never receive another role's routes", () => {
  assert.equal(
    getRouteAccess({
      user: receptionist,
      loading: false,
      roles: ["Patient"],
    }),
    "unauthorized",
  );
  assert.equal(
    getRouteAccess({
      user: receptionist,
      loading: false,
      roles: ["Patient", "Doctor"],
    }),
    "unauthorized",
  );
  assert.equal(
    getRouteAccess({
      user: receptionist,
      loading: false,
      roles: ["STAFF", "Admin"],
    }),
    "unauthorized",
  );
  assert.equal(
    getRouteAccess({
      user: { role: { name: "UnknownRole" } },
      loading: false,
      roles: ["Patient"],
    }),
    "unauthorized",
  );
});
