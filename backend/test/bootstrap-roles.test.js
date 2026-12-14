import test from "node:test";
import assert from "node:assert/strict";
import { planRoleBootstrap } from "../scripts/bootstrap-roles.js";

const ALL = [
  { id: 1, name: "Admin", description: "a" },
  { id: 2, name: "Doctor", description: "b" },
  { id: 3, name: "Patient", description: "c" },
  { id: 4, name: "Receptionist", description: "d" },
  { id: 5, name: "STAFF", description: "e" },
];

test("empty roles table plans creation of all five system roles", () => {
  const plan = planRoleBootstrap([]);
  assert.deepEqual(plan.conflicts, []);
  assert.deepEqual(plan.toCreate.map((r) => r.id), [1, 2, 3, 4, 5]);
  assert.deepEqual(plan.unchanged, []);
});

test("exact matches are left unchanged and nothing is created", () => {
  const plan = planRoleBootstrap(ALL);
  assert.deepEqual(plan.conflicts, []);
  assert.equal(plan.toCreate.length, 0);
  assert.equal(plan.unchanged.length, 5);
});

test("partial state only creates the missing roles", () => {
  const plan = planRoleBootstrap([ALL[0], ALL[2]]);
  assert.deepEqual(plan.conflicts, []);
  assert.deepEqual(plan.toCreate.map((r) => r.name), ["Doctor", "Receptionist", "STAFF"]);
});

test("a name bound to a different ID is a conflict and never auto-fixed", () => {
  const plan = planRoleBootstrap([{ id: 9, name: "STAFF", description: "x" }]);
  assert.equal(plan.conflicts.length, 1);
  assert.match(plan.conflicts[0], /STAFF/);
  assert.match(plan.conflicts[0], /ID 9/);
});

test("an ID bound to a different name is a conflict", () => {
  const plan = planRoleBootstrap([{ id: 1, name: "Manager", description: "x" }]);
  assert.ok(plan.conflicts.some((c) => /ID 1/.test(c) && /Manager/.test(c)));
});

test("a case-only name mismatch is a conflict (DB collation is case-insensitive)", () => {
  const plan = planRoleBootstrap([{ id: 5, name: "staff", description: "x" }]);
  assert.equal(plan.conflicts.length, 1);
  assert.match(plan.conflicts[0], /"staff"/);
  assert.equal(plan.toCreate.some((r) => r.id === 5), false);
});

test("a same-ID case mismatch under a different ID is reported as a name conflict", () => {
  const plan = planRoleBootstrap([{ id: 9, name: "admin", description: "x" }]);
  assert.ok(plan.conflicts.some((c) => /admin/.test(c)));
  assert.equal(plan.toCreate.some((r) => r.name === "Admin"), false);
});

test("unrelated extra roles are reported but not touched", () => {
  const plan = planRoleBootstrap([...ALL, { id: 9, name: "Auditor", description: "x" }]);
  assert.deepEqual(plan.conflicts, []);
  assert.deepEqual(plan.extraRoles, ["Auditor"]);
});
