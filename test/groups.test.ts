import test from "node:test";
import assert from "node:assert/strict";

import { normalizeGroup, renderGroupsTable } from "../src/output.js";
import type { Group } from "../src/types.js";

const group = {
  id: 321,
  name: "Trip",
  group_type: "trip",
  updated_at: "2026-03-08T12:00:00Z",
  simplify_by_default: true,
  members: [
    {
      id: 1,
      first_name: "Ada",
      last_name: "Lovelace",
      email: "ada@example.com",
      registration_status: "confirmed",
      picture: {
        small: "",
        medium: "",
        large: "",
      },
      balance: [{ currency_code: "USD", amount: "-12.50" }],
    },
  ],
  original_debts: [],
  simplified_debts: [],
  avatar: {
    original: null,
    xxlarge: "",
    xlarge: "",
    large: "",
    medium: "",
    small: "",
  },
  custom_avatar: false,
  cover_photo: {
    xxlarge: "",
    xlarge: "",
  },
  invite_link: "",
} as Group;

test("normalizeGroup derives outstanding position from current user balance", () => {
  const normalized = normalizeGroup(group, 1);

  assert.equal(normalized.id, 321);
  assert.equal(normalized.name, "Trip");
  assert.equal(normalized.type, "trip");
  assert.equal(normalized.memberCount, 1);
  assert.equal(normalized.outstanding, "12.50 USD");
  assert.equal(normalized.position, "owe");
});

test("renderGroupsTable includes colored outstanding status", () => {
  const table = renderGroupsTable([normalizeGroup(group, 1)]);

  assert.match(table, /Type/);
  assert.match(table, /Members/);
  assert.match(table, /Outstanding/);
  assert.match(table, /Trip/);
  assert.match(table, /\u001B\[31mYou owe 12\.50 USD\u001B\[0m/);
});
