import type { components, paths } from "./generated/api.js";

export type CurrentUserResponse =
  paths["/get_current_user"]["get"]["responses"][200]["content"]["application/json"];
export type FriendsResponse =
  paths["/get_friends"]["get"]["responses"][200]["content"]["application/json"];
export type ExpensesResponse =
  paths["/get_expenses"]["get"]["responses"][200]["content"]["application/json"];
export type GroupsResponse =
  paths["/get_groups"]["get"]["responses"][200]["content"]["application/json"];
export type CreateExpenseResponse =
  paths["/create_expense"]["post"]["responses"][200]["content"]["application/json"];

export type CurrentUser = NonNullable<CurrentUserResponse["user"]>;
export type Friend = NonNullable<FriendsResponse["friends"]>[number];
export type Expense = components["schemas"]["expense"];
export type Group = NonNullable<GroupsResponse["groups"]>[number];

export type NormalizedExpense = {
  id: number;
  date: string;
  description: string;
  cost: string;
  currencyCode: string;
  createdBy: string;
  participants: string[];
  myShare: string;
  myNetBalance: string;
  myPosition: "owe" | "owed" | "settled" | "unknown";
  groupId: number | null;
  friendshipId: number | null;
  raw: Expense;
};

export type NormalizedGroup = {
  id: number;
  name: string;
  type: string;
  memberCount: number;
  outstanding: string;
  position: "owe" | "owed" | "settled" | "unknown";
  raw: Group;
};
