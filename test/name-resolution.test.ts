import test from "node:test";
import assert from "node:assert/strict";

import { resolveUserSelector } from "../src/name-resolution.js";
import type { components } from "../src/generated/api.js";

type User = components["schemas"]["user"];

const users: User[] = [
  { id: 1, first_name: "Ada", last_name: "Lovelace", email: "ada@example.com" },
  { id: 2, first_name: "Grace", last_name: "Hopper", email: "grace@example.com" },
  { id: 3, first_name: "Grace", last_name: "Jones", email: "grace.jones@example.com" },
];

test("resolveUserSelector accepts numeric ids", () => {
  assert.deepEqual(resolveUserSelector("42", users), { id: 42, label: "42" });
});

test("resolveUserSelector matches full names exactly", () => {
  assert.deepEqual(resolveUserSelector("Ada Lovelace", users), { id: 1, label: "Ada Lovelace" });
});

test("resolveUserSelector rejects ambiguous first-name matches", () => {
  assert.throws(() => resolveUserSelector("Grace", users), /Ambiguous user selector/);
});

test("resolveUserSelector rejects missing names", () => {
  assert.throws(() => resolveUserSelector("Linus", users), /No Splitwise user found/);
});
