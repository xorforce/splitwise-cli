import type { Expense, NormalizedExpense } from "./types.js";
import { formatUserName } from "./name-resolution.js";

const ANSI_RED = "\u001B[31m";
const ANSI_GREEN = "\u001B[32m";
const ANSI_YELLOW = "\u001B[33m";
const ANSI_RESET = "\u001B[0m";

function valueWidth(value: string, fallback: number): number {
  return Math.max(fallback, value.length);
}

function parseAmount(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getMyShareDetails(expense: Expense, currentUserId: number | undefined) {
  const userShare = expense.users?.find((share) => share.user_id === currentUserId);
  if (!userShare) {
    return {
      myShare: "-",
      myNetBalance: "-",
      myPosition: "unknown" as const,
    };
  }

  const myShare = userShare.owed_share ? `${userShare.owed_share} ${expense.currency_code ?? ""}`.trim() : "-";
  const netBalance = userShare.net_balance ?? "-";
  const parsedNetBalance = parseAmount(userShare.net_balance);

  if (parsedNetBalance === null) {
    return {
      myShare,
      myNetBalance: netBalance,
      myPosition: "unknown" as const,
    };
  }

  if (parsedNetBalance < 0) {
    return {
      myShare,
      myNetBalance: `${Math.abs(parsedNetBalance).toFixed(2)} ${expense.currency_code ?? ""}`.trim(),
      myPosition: "owe" as const,
    };
  }

  if (parsedNetBalance > 0) {
    return {
      myShare,
      myNetBalance: `${parsedNetBalance.toFixed(2)} ${expense.currency_code ?? ""}`.trim(),
      myPosition: "owed" as const,
    };
  }

  return {
    myShare,
    myNetBalance: "0.00",
    myPosition: "settled" as const,
  };
}

function colorize(value: string, color: string): string {
  return `${color}${value}${ANSI_RESET}`;
}

function renderMyPosition(expense: NormalizedExpense): string {
  switch (expense.myPosition) {
    case "owe":
      return colorize(`You owe ${expense.myNetBalance}`, ANSI_RED);
    case "owed":
      return colorize(`You're owed ${expense.myNetBalance}`, ANSI_GREEN);
    case "settled":
      return colorize("Settled", ANSI_YELLOW);
    default:
      return "-";
  }
}

export function normalizeExpense(expense: Expense, currentUserId?: number): NormalizedExpense {
  const myShareDetails = getMyShareDetails(expense, currentUserId);
  return {
    id: expense.id ?? 0,
    date: expense.date ?? "",
    description: expense.description ?? "",
    cost: expense.cost ?? "",
    currencyCode: expense.currency_code ?? "",
    createdBy: expense.created_by ? formatUserName(expense.created_by) : "Unknown",
    participants:
      expense.users?.map((share) => {
        if (share.user) {
          return formatUserName(share.user);
        }

        return `#${share.user_id}`;
      }) ?? [],
    myShare: myShareDetails.myShare,
    myNetBalance: myShareDetails.myNetBalance,
    myPosition: myShareDetails.myPosition,
    groupId: expense.group_id ?? null,
    friendshipId: expense.friendship_id ?? null,
    raw: expense,
  };
}

function expenseContext(expense: NormalizedExpense): string {
  if (expense.groupId !== null) {
    return `group:${expense.groupId}`;
  }

  if (expense.friendshipId !== null) {
    return `friendship:${expense.friendshipId}`;
  }

  return "-";
}

export function renderExpensesTable(expenses: NormalizedExpense[]): string {
  if (expenses.length === 0) {
    return "No expenses matched the provided filters.";
  }

  const rows = expenses.map((expense) => ({
    date: expense.date.slice(0, 10),
    description: expense.description,
    cost: `${expense.cost} ${expense.currencyCode}`,
    myShare: expense.myShare,
    myPosition: renderMyPosition(expense),
    myPositionRaw:
      expense.myPosition === "owe"
        ? `You owe ${expense.myNetBalance}`
        : expense.myPosition === "owed"
          ? `You're owed ${expense.myNetBalance}`
          : expense.myPosition === "settled"
            ? "Settled"
            : "-",
    creator: expense.createdBy,
    context: expenseContext(expense),
  }));

  const widths = {
    date: rows.reduce((max, row) => valueWidth(row.date, max), 10),
    description: rows.reduce((max, row) => valueWidth(row.description, max), 11),
    cost: rows.reduce((max, row) => valueWidth(row.cost, max), 4),
    myShare: rows.reduce((max, row) => valueWidth(row.myShare, max), 8),
    myPosition: rows.reduce((max, row) => valueWidth(row.myPositionRaw, max), 11),
    creator: rows.reduce((max, row) => valueWidth(row.creator, max), 7),
    context: rows.reduce((max, row) => valueWidth(row.context, max), 7),
  };

  const header = [
    "Date".padEnd(widths.date),
    "Description".padEnd(widths.description),
    "Cost".padEnd(widths.cost),
    "My Share".padEnd(widths.myShare),
    "My Position".padEnd(widths.myPosition),
    "Creator".padEnd(widths.creator),
    "Context".padEnd(widths.context),
  ].join("  ");

  const separator = [
    "-".repeat(widths.date),
    "-".repeat(widths.description),
    "-".repeat(widths.cost),
    "-".repeat(widths.myShare),
    "-".repeat(widths.myPosition),
    "-".repeat(widths.creator),
    "-".repeat(widths.context),
  ].join("  ");

  const body = rows.map((row) =>
    [
      row.date.padEnd(widths.date),
      row.description.padEnd(widths.description),
      row.cost.padEnd(widths.cost),
      row.myShare.padEnd(widths.myShare),
      row.myPositionRaw === row.myPosition
        ? row.myPosition.padEnd(widths.myPosition)
        : row.myPosition + " ".repeat(widths.myPosition - row.myPositionRaw.length),
      row.creator.padEnd(widths.creator),
      row.context.padEnd(widths.context),
    ].join("  "),
  );

  return [header, separator, ...body].join("\n");
}
