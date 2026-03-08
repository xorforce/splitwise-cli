import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCreateExpenseBody,
  extractCreatedExpense,
  parseParticipantArg,
} from "../src/add-expense.js";

test("parseParticipantArg parses compact participant syntax", () => {
  assert.deepEqual(parseParticipantArg("123:10.00:5.00"), {
    userId: 123,
    paidShare: "10.00",
    owedShare: "5.00",
  });
});

test("buildCreateExpenseBody builds equal split payload", () => {
  assert.deepEqual(
    buildCreateExpenseBody({
      description: "Dinner",
      cost: "48.00",
      groupId: 99,
      splitEqually: true,
      participants: [],
      payment: false,
    }),
    {
      description: "Dinner",
      cost: "48.00",
      group_id: 99,
      split_equally: true,
    },
  );
});

test("buildCreateExpenseBody builds explicit share payload", () => {
  assert.deepEqual(
    buildCreateExpenseBody({
      description: "Dinner",
      cost: "48.00",
      splitEqually: false,
      participants: [
        { userId: 111, paidShare: "48.00", owedShare: "24.00" },
        { userId: 222, paidShare: "0.00", owedShare: "24.00" },
      ],
      payment: true,
    }),
    {
      description: "Dinner",
      cost: "48.00",
      group_id: 0,
      payment: true,
      users__0__user_id: 111,
      users__0__paid_share: "48.00",
      users__0__owed_share: "24.00",
      users__1__user_id: 222,
      users__1__paid_share: "0.00",
      users__1__owed_share: "24.00",
    },
  );
});

test("extractCreatedExpense rejects API errors", () => {
  assert.throws(
    () => extractCreatedExpense({ expenses: [], errors: { base: ["bad"] } as never }),
    /validation errors/,
  );
});
