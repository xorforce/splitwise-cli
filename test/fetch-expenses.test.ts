import test from "node:test";
import assert from "node:assert/strict";

import { fetchExpenses } from "../src/fetch-expenses.js";
import type { CurrentUser, Expense, Friend } from "../src/types.js";

const currentUser: CurrentUser = {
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
};

const friends: Friend[] = [
  {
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
];

const expenses = [
  {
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
    created_by: friends[0],
    updated_at: "2026-03-08T12:00:00Z",
    updated_by: friends[0],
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
  },
  {
    id: 101,
    group_id: 10,
    friendship_id: null,
    expense_bundle_id: null,
    description: "Groceries",
    repeats: false,
    repeat_interval: "never",
    email_reminder: false,
    email_reminder_in_advance: null,
    next_repeat: null,
    details: null,
    comments_count: 0,
    payment: false,
    transaction_confirmed: false,
    cost: "50.00",
    currency_code: "USD",
    repayments: [],
    date: "2026-03-09T12:00:00Z",
    created_at: "2026-03-09T12:00:00Z",
    created_by: currentUser,
    updated_at: "2026-03-09T12:00:00Z",
    updated_by: currentUser,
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
        paid_share: "50.00",
        owed_share: "25.00",
        net_balance: "25.00",
      },
      {
        user: {
          id: 2,
          first_name: "Grace",
          last_name: "Hopper",
          picture: { medium: "" },
        },
        user_id: 2,
        paid_share: "0.00",
        owed_share: "25.00",
        net_balance: "-25.00",
      },
    ],
    comments: [],
  },
] as Expense[];

test("fetchExpenses applies creator filter locally", async () => {
  const calls: Array<{ limit?: number; offset?: number }> = [];
  const client = {
    async getCurrentUser() {
      return { user: currentUser };
    },
    async getFriends() {
      return { friends };
    },
    async getExpenses(query: { limit?: number; offset?: number }) {
      calls.push(query);
      return { expenses };
    },
  };

  const result = await fetchExpenses(
    {
      creator: "Grace Hopper",
      limit: 20,
      offset: 0,
    },
    { client: client as never },
  );

  assert.equal(result.expenses.length, 1);
  assert.equal(result.expenses[0]?.id, 100);
  assert.equal(calls[0]?.limit, 100);
});

test("fetchExpenses applies involvement filter locally", async () => {
  const client = {
    async getCurrentUser() {
      return { user: currentUser };
    },
    async getFriends() {
      return { friends };
    },
    async getExpenses() {
      return { expenses };
    },
  };

  const result = await fetchExpenses(
    {
      involvement: "Ada Lovelace",
      limit: 20,
      offset: 0,
    },
    { client: client as never },
  );

  assert.equal(result.expenses.length, 2);
});
