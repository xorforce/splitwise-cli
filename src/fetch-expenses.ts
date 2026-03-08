import { formatUserName, resolveUserSelector, type ResolvedUser } from "./name-resolution.js";
import { normalizeExpense } from "./output.js";
import type { SplitwiseApiClient, ExpenseQuery } from "./client.js";
import type { CurrentUser, Expense, Friend, NormalizedExpense } from "./types.js";

export type FetchFilters = {
  creator?: string;
  involvement?: string;
  friend?: string;
  groupId?: number;
  from?: string;
  to?: string;
  limit: number;
  offset: number;
};

type FetchDependencies = {
  client: SplitwiseApiClient;
  currentUser?: CurrentUser;
  friends?: Friend[];
};

type ResolvedFilters = {
  creator?: ResolvedUser;
  involvement?: ResolvedUser;
  friend?: ResolvedUser;
};

function needsUserResolution(filters: FetchFilters): boolean {
  return Boolean(filters.creator || filters.involvement || filters.friend);
}

function buildUserIndex(currentUser: CurrentUser, friends: Friend[]): Friend[] {
  const seen = new Set<number>();
  const users: Friend[] = [];

  for (const user of [currentUser, ...friends]) {
    if (typeof user.id !== "number") {
      continue;
    }

    if (!seen.has(user.id)) {
      seen.add(user.id);
      users.push(user);
    }
  }

  return users;
}

async function resolveFilters(
  filters: FetchFilters,
  dependencies: FetchDependencies,
): Promise<ResolvedFilters> {
  if (!needsUserResolution(filters)) {
    return {};
  }

  const currentUser = dependencies.currentUser ?? (await dependencies.client.getCurrentUser()).user;
  const friends = dependencies.friends ?? (await dependencies.client.getFriends()).friends ?? [];
  if (!currentUser) {
    throw new Error("Splitwise did not return the current user");
  }

  const users = buildUserIndex(currentUser, friends);
  const resolved: ResolvedFilters = {};

  if (filters.creator) {
    resolved.creator = resolveUserSelector(filters.creator, users);
  }

  if (filters.involvement) {
    resolved.involvement = resolveUserSelector(filters.involvement, users);
  }

  if (filters.friend) {
    resolved.friend = resolveUserSelector(filters.friend, users);
  }

  return resolved;
}

function applyLocalFilters(expenses: Expense[], filters: ResolvedFilters): Expense[] {
  return expenses.filter((expense) => {
    if (filters.creator && expense.created_by?.id !== filters.creator.id) {
      return false;
    }

    if (
      filters.involvement &&
      !expense.users?.some((share) => share.user_id === filters.involvement?.id)
    ) {
      return false;
    }

    return true;
  });
}

export async function fetchExpenses(
  filters: FetchFilters,
  dependencies: FetchDependencies,
): Promise<{ expenses: NormalizedExpense[]; resolved: ResolvedFilters }> {
  const resolved = await resolveFilters(filters, dependencies);
  const currentUser = dependencies.currentUser ?? (await dependencies.client.getCurrentUser()).user;
  if (!currentUser?.id) {
    throw new Error("Splitwise did not return the current user id");
  }

  const baseQuery: ExpenseQuery = {};
  if (filters.groupId !== undefined) {
    baseQuery.group_id = filters.groupId;
  }
  if (resolved.friend) {
    baseQuery.friend_id = resolved.friend.id;
  }
  if (filters.from) {
    baseQuery.dated_after = filters.from;
  }
  if (filters.to) {
    baseQuery.dated_before = filters.to;
  }

  const needsLocalFilters = Boolean(resolved.creator || resolved.involvement);
  let expenses: Expense[] = [];

  if (!needsLocalFilters) {
    const response = await dependencies.client.getExpenses({
      ...baseQuery,
      limit: filters.limit,
      offset: filters.offset,
    });
    expenses = response.expenses ?? [];
  } else {
    const pageSize = Math.max(filters.limit + filters.offset, 100);
    let offset = 0;

    while (true) {
      const response = await dependencies.client.getExpenses({
        ...baseQuery,
        limit: pageSize,
        offset,
      });

      const page = response.expenses ?? [];
      expenses.push(...page);

      if (page.length < pageSize) {
        break;
      }

      offset += pageSize;
    }

    expenses = applyLocalFilters(expenses, resolved).slice(
      filters.offset,
      filters.offset + filters.limit,
    );
  }

  return {
    expenses: expenses.map((expense) => normalizeExpense(expense, currentUser.id)),
    resolved,
  };
}

export function formatResolvedFilters(resolved: ResolvedFilters): string[] {
  const lines: string[] = [];

  if (resolved.creator) {
    lines.push(`Creator filter: ${resolved.creator.label} (#${resolved.creator.id})`);
  }

  if (resolved.involvement) {
    lines.push(`Involvement filter: ${resolved.involvement.label} (#${resolved.involvement.id})`);
  }

  if (resolved.friend) {
    lines.push(`Friend filter: ${resolved.friend.label} (#${resolved.friend.id})`);
  }

  return lines;
}

export function listKnownUsers(currentUser: CurrentUser, friends: Friend[]): string[] {
  const users = buildUserIndex(currentUser, friends);
  return users.map((user) => `${formatUserName(user)} (#${user.id})`);
}
