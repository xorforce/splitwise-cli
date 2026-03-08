import { readFile } from "node:fs/promises";

import type { CreateExpenseBody } from "./client.js";
import type { CreateExpenseResponse, Expense } from "./types.js";
import { parseCliDate } from "./date.js";

export type ParticipantInput = {
  userId?: number;
  email?: string;
  firstName?: string;
  lastName?: string;
  paidShare: string;
  owedShare: string;
};

export type AddExpenseOptions = {
  description: string;
  cost: string;
  groupId?: number;
  splitEqually: boolean;
  participants: ParticipantInput[];
  details?: string;
  date?: string;
  currencyCode?: string;
  categoryId?: number;
  payment: boolean;
};

function isPositiveishDecimal(value: string): boolean {
  return /^\d+(\.\d{1,2})?$/.test(value);
}

function validateAmount(name: string, value: string): void {
  if (!isPositiveishDecimal(value)) {
    throw new Error(`${name} must be a decimal string with up to 2 decimal places`);
  }
}

export function parseParticipantArg(value: string): ParticipantInput {
  const [userIdRaw, paidShare, owedShare] = value.split(":");
  if (!userIdRaw || !paidShare || !owedShare) {
    throw new Error(`Invalid --participant value "${value}". Expected userId:paidShare:owedShare`);
  }

  const userId = Number(userIdRaw);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error(`Invalid participant user id "${userIdRaw}"`);
  }

  validateAmount("paidShare", paidShare);
  validateAmount("owedShare", owedShare);

  return {
    userId,
    paidShare,
    owedShare,
  };
}

export async function loadParticipantsFile(filePath: string): Promise<ParticipantInput[]> {
  const raw = await readFile(filePath, "utf8");
  const parsed = JSON.parse(raw) as unknown;

  if (!Array.isArray(parsed)) {
    throw new Error("Participants file must contain a JSON array");
  }

  return parsed.map((entry, index) => {
    if (!entry || typeof entry !== "object") {
      throw new Error(`Participant at index ${index} must be an object`);
    }

    const participant = entry as Record<string, unknown>;
    const paidShare = String(participant.paidShare ?? "");
    const owedShare = String(participant.owedShare ?? "");
    validateAmount(`participants[${index}].paidShare`, paidShare);
    validateAmount(`participants[${index}].owedShare`, owedShare);

    const userId = participant.userId;
    if (typeof userId === "number") {
      return {
        userId,
        paidShare,
        owedShare,
      };
    }

    const email = typeof participant.email === "string" ? participant.email : undefined;
    const firstName =
      typeof participant.firstName === "string" ? participant.firstName : undefined;
    const lastName = typeof participant.lastName === "string" ? participant.lastName : undefined;

    if (!email || !firstName || !lastName) {
      throw new Error(
        `Participant at index ${index} must include either userId or email + firstName + lastName`,
      );
    }

    return {
      email,
      firstName,
      lastName,
      paidShare,
      owedShare,
    };
  });
}

export function buildCreateExpenseBody(options: AddExpenseOptions): CreateExpenseBody {
  if (!options.description.trim()) {
    throw new Error("--description is required");
  }

  validateAmount("cost", options.cost);

  const body: CreateExpenseBody = {
    description: options.description.trim(),
    cost: options.cost,
  };

  if (options.details) {
    body.details = options.details;
  }

  if (options.date) {
    body.date = parseCliDate(options.date, "start");
  }

  if (options.currencyCode) {
    body.currency_code = options.currencyCode;
  }

  if (options.categoryId !== undefined) {
    body.category_id = options.categoryId;
  }

  if (options.payment) {
    body.payment = true;
  }

  if (options.splitEqually) {
    if (options.groupId === undefined) {
      throw new Error("--group-id is required with --split-equally");
    }

    if (options.participants.length > 0) {
      throw new Error("Do not combine --split-equally with participants");
    }

    body.group_id = options.groupId;
    body.split_equally = true;
    return body;
  }

  const participants = options.participants;
  if (participants.length === 0) {
    throw new Error("Provide either --split-equally or at least one participant");
  }

  body.group_id = options.groupId ?? 0;

  participants.forEach((participant, index) => {
    if (participant.userId !== undefined) {
      body[`users__${index}__user_id`] = participant.userId;
    } else {
      if (!participant.email || !participant.firstName || !participant.lastName) {
        throw new Error(
          `Participant ${index + 1} must include either userId or email + firstName + lastName`,
        );
      }

      body[`users__${index}__email`] = participant.email;
      body[`users__${index}__first_name`] = participant.firstName;
      body[`users__${index}__last_name`] = participant.lastName;
    }

    body[`users__${index}__paid_share`] = participant.paidShare;
    body[`users__${index}__owed_share`] = participant.owedShare;
  });

  return body;
}

export function extractCreatedExpense(response: CreateExpenseResponse): Expense {
  const errors = response.errors;
  if (errors && Object.keys(errors).length > 0) {
    throw new Error(`Splitwise returned validation errors: ${JSON.stringify(errors)}`);
  }

  const expense = response.expenses?.[0];
  if (!expense) {
    throw new Error("Splitwise did not return a created expense");
  }

  return expense;
}
