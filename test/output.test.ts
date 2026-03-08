import test from "node:test";
import assert from "node:assert/strict";

import { normalizeExpense, renderExpensesTable } from "../src/output.js";
import type { Expense } from "../src/types.js";

const expense = {
  id: 100,
  group_id: 10,
  friendship_id: null,
  expense_bundle_id: null,
  description: "Dinner",
  repeats: false,
  repeat_interval: "never",
  email_reminder: false,
  email_reminder_in_advance: null,
  next_repeat: null,
  details: null,
  comments_count: 0,
  payment: false,
  transaction_confirmed: false,
  cost: "25.00",
  currency_code: "USD",
  repayments: [],
  date: "2026-03-08T12:00:00Z",
  created_at: "2026-03-08T12:00:00Z",
  created_by: {
    id: 2,
    first_name: "Grace",
    last_name: "Hopper",
    email: "grace@example.com",
    registration_status: "confirmed",
    picture: {
      small: "",
      medium: "",
      large: "",
    },
  },
  updated_at: "2026-03-08T12:00:00Z",
  updated_by: {
    id: 2,
    first_name: "Grace",
    last_name: "Hopper",
    email: "grace@example.com",
    registration_status: "confirmed",
    picture: {
      small: "",
      medium: "",
      large: "",
    },
  },
  deleted_at: null,
  deleted_by: undefined,
  category: { id: 1, name: "Food" },
  receipt: { large: null, original: null },
  users: [
    {
      user: {
        id: 1,
        first_name: "Ada",
        last_name: "Lovelace",
        picture: { medium: "" },
      },
      user_id: 1,
      paid_share: "0.00",
      owed_share: "12.50",
      net_balance: "-12.50",
    },
    {
      user: {
        id: 2,
        first_name: "Grace",
        last_name: "Hopper",
        picture: { medium: "" },
      },
      user_id: 2,
      paid_share: "25.00",
      owed_share: "12.50",
      net_balance: "12.50",
    },
  ],
  comments: [],
} as Expense;

test("normalizeExpense derives my share and owed state", () => {
  const normalized = normalizeExpense(expense, 1);

  assert.equal(normalized.myShare, "12.50 USD");
  assert.equal(normalized.myPosition, "owe");
  assert.equal(normalized.myNetBalance, "12.50 USD");
});

test("renderExpensesTable includes my share and colored position", () => {
  const table = renderExpensesTable([normalizeExpense(expense, 1)]);

  assert.match(table, /My Share/);
  assert.match(table, /My Position/);
  assert.match(table, /12\.50 USD/);
  assert.match(table, /\u001B\[31mYou owe 12\.50 USD\u001B\[0m/);
});
