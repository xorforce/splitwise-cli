import type { components } from "./generated/api.js";

type User = components["schemas"]["user"];

export type ResolvedUser = {
  id: number;
  label: string;
};

function normalized(text: string): string {
  return text.trim().toLocaleLowerCase();
}

export function formatUserName(user: Pick<User, "first_name" | "last_name" | "email">): string {
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
  return fullName || user.email || "Unknown";
}

function requireUserId(user: User): number {
  if (typeof user.id !== "number") {
    throw new Error(`Splitwise user is missing an id: ${formatUserName(user)}`);
  }

  return user.id;
}

export function resolveUserSelector(value: string, users: User[]): ResolvedUser {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error("User selector cannot be empty");
  }

  if (/^\d+$/.test(trimmed)) {
    return { id: Number(trimmed), label: trimmed };
  }

  const target = normalized(trimmed);
  const fullMatches = users.filter((user) => normalized(formatUserName(user)) === target);
  if (fullMatches.length === 1) {
    const user = fullMatches[0]!;
    return { id: requireUserId(user), label: formatUserName(user) };
  }

  if (fullMatches.length > 1) {
    const options = fullMatches.map((user) => `${formatUserName(user)} (#${user.id})`).join(", ");
    throw new Error(`Ambiguous user selector "${value}". Matches: ${options}`);
  }

  const firstNameMatches = users.filter((user) => normalized(user.first_name ?? "") === target);
  if (firstNameMatches.length === 1) {
    const user = firstNameMatches[0]!;
    return { id: requireUserId(user), label: formatUserName(user) };
  }

  if (firstNameMatches.length > 1) {
    const options = firstNameMatches.map((user) => `${formatUserName(user)} (#${user.id})`).join(", ");
    throw new Error(`Ambiguous user selector "${value}". Matches: ${options}`);
  }

  throw new Error(`No Splitwise user found for "${value}"`);
}
