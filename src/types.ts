import type { components, paths } from "./generated/api.js";

export type CurrentUserResponse =
  paths["/get_current_user"]["get"]["responses"][200]["content"]["application/json"];
export type FriendsResponse =
  paths["/get_friends"]["get"]["responses"][200]["content"]["application/json"];
export type ExpensesResponse =
  paths["/get_expenses"]["get"]["responses"][200]["content"]["application/json"];

export type CurrentUser = NonNullable<CurrentUserResponse["user"]>;
export type Friend = NonNullable<FriendsResponse["friends"]>[number];
export type Expense = components["schemas"]["expense"];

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
