#!/usr/bin/env node

import { Command } from "commander";

import { SplitwiseApiClient } from "./client.js";
import {
  buildCreateExpenseBody,
  extractCreatedExpense,
  loadParticipantsFile,
  parseParticipantArg,
} from "./add-expense.js";
import { clearConfig, loadConfig, saveConfig } from "./config.js";
import { parseCliDate, validateDateRange } from "./date.js";
import { fetchExpenses, formatResolvedFilters } from "./fetch-expenses.js";
import { runOAuthLogin } from "./oauth.js";
import { normalizeGroup, renderExpensesTable, renderGroupsTable } from "./output.js";

function requiredString(value: string | undefined, message: string): string {
  if (!value?.trim()) {
    throw new Error(message);
  }

  return value.trim();
}

function envApiKeyConfig() {
  const token = process.env.SPLITWISE_API_KEY?.trim();
  if (!token) {
    return null;
  }

  return {
    auth: {
      type: "api_key" as const,
      token,
    },
  };
}

async function createAuthenticatedClient(): Promise<{
  client: SplitwiseApiClient;
}> {
  const fileConfig = await loadConfig();
  const config = fileConfig ?? envApiKeyConfig();
  if (!config) {
    throw new Error(
      "No auth configuration found. Run `splitwise auth api-key`, `splitwise auth login`, or set SPLITWISE_API_KEY.",
    );
  }

  return {
    client: new SplitwiseApiClient(config, saveConfig),
  };
}

const program = new Command();
program.name("splitwise").description("Splitwise CLI").version("0.1.0");

const auth = program.command("auth").description("Authenticate with Splitwise");

auth
  .command("api-key")
  .description("Store a personal Splitwise API key")
  .option("--token <token>", "Splitwise personal API key", process.env.SPLITWISE_API_KEY)
  .action(async ({ token }: { token?: string }) => {
    await saveConfig({
      auth: {
        type: "api_key",
        token: requiredString(
          token,
          "API key token is required. Pass --token or set SPLITWISE_API_KEY.",
        ),
      },
    });

    process.stdout.write("Stored Splitwise API key.\n");
  });

auth
  .command("login")
  .description("Run OAuth authorization-code login")
  .option("--client-id <clientId>", "OAuth client ID", process.env.SPLITWISE_CLIENT_ID)
  .option("--client-secret <clientSecret>", "OAuth client secret", process.env.SPLITWISE_CLIENT_SECRET)
  .option("--redirect-uri <redirectUri>", "OAuth redirect URI", process.env.SPLITWISE_REDIRECT_URI ?? "http://127.0.0.1:8789/callback")
  .action(
    async ({
      clientId,
      clientSecret,
      redirectUri,
    }: {
      clientId?: string;
      clientSecret?: string;
      redirectUri?: string;
    }) => {
      const oauth = await runOAuthLogin({
        clientId: requiredString(clientId, "OAuth client ID is required. Pass --client-id or set SPLITWISE_CLIENT_ID."),
        clientSecret: requiredString(
          clientSecret,
          "OAuth client secret is required. Pass --client-secret or set SPLITWISE_CLIENT_SECRET.",
        ),
        redirectUri: requiredString(redirectUri, "OAuth redirect URI is required."),
      });

      await saveConfig({
        auth: {
          type: "oauth",
          accessToken: oauth.accessToken,
          refreshToken: oauth.refreshToken,
          expiresAt: oauth.expiresAt,
          clientId: requiredString(clientId, "OAuth client ID is required."),
          clientSecret: requiredString(clientSecret, "OAuth client secret is required."),
          redirectUri: requiredString(redirectUri, "OAuth redirect URI is required."),
        },
      });

      const { client } = await createAuthenticatedClient();
      const currentUser = await client.getCurrentUser();
      const user = currentUser.user;
      process.stdout.write(`Authenticated as ${user?.first_name ?? "unknown"} (OAuth).\n`);
    },
  );

auth
  .command("status")
  .description("Show the current auth status")
  .action(async () => {
    const fileConfig = await loadConfig();
    const envConfig = envApiKeyConfig();
    const config = fileConfig ?? envConfig;
    if (!config) {
      process.stdout.write("No Splitwise credentials stored.\n");
      return;
    }

    const client = new SplitwiseApiClient(config, saveConfig);
    const currentUser = await client.getCurrentUser();
    const user = currentUser.user;
    process.stdout.write(
      [
        `Auth mode: ${config.auth.type}${!fileConfig && envConfig ? " (env)" : ""}`,
        `User: ${user?.first_name ?? "Unknown"}${user?.last_name ? ` ${user.last_name}` : ""} (#${user?.id ?? "?"})`,
        user?.email ? `Email: ${user.email}` : undefined,
      ]
        .filter(Boolean)
        .join("\n") + "\n",
    );
  });

auth
  .command("logout")
  .description("Remove stored credentials")
  .action(async () => {
    await clearConfig();
    process.stdout.write("Removed stored Splitwise credentials.\n");
  });

program
  .command("add")
  .description("Create a Splitwise expense")
  .requiredOption("--description <text>", "Expense description")
  .requiredOption("--cost <amount>", "Expense total amount")
  .option("--group-id <id>", "Group id to assign the expense to", (value) => Number(value))
  .option("--split-equally", "Split equally across the group", false)
  .option("--participant <userId:paid:owed>", "Participant share; repeatable", (value, previous: string[] = []) => {
    previous.push(value);
    return previous;
  }, [])
  .option("--participants-file <path>", "JSON file for advanced participant definitions")
  .option("--details <text>", "Expense notes")
  .option("--date <date>", "Expense date, either YYYY-MM-DD or ISO-8601")
  .option("--currency <code>", "Currency code, for example USD")
  .option("--category-id <id>", "Splitwise category id", (value) => Number(value))
  .option("--payment", "Mark the expense as a payment", false)
  .action(
    async (options: {
      description: string;
      cost: string;
      groupId?: number;
      splitEqually: boolean;
      participant: string[];
      participantsFile?: string;
      details?: string;
      date?: string;
      currency?: string;
      categoryId?: number;
      payment: boolean;
    }) => {
      if (options.participantsFile && options.participant.length > 0) {
        throw new Error("Use either --participant or --participants-file, not both");
      }

      const participants =
        options.participantsFile
          ? await loadParticipantsFile(options.participantsFile)
          : options.participant.map(parseParticipantArg);

      const body = buildCreateExpenseBody({
        description: options.description,
        cost: options.cost,
        groupId: options.groupId,
        splitEqually: options.splitEqually,
        participants,
        details: options.details,
        date: options.date,
        currencyCode: options.currency,
        categoryId: options.categoryId,
        payment: options.payment,
      });

      const { client } = await createAuthenticatedClient();
      const response = await client.createExpense(body);
      const expense = extractCreatedExpense(response);
      process.stdout.write(
        [
          `Created expense #${expense.id ?? "?"}`,
          `Description: ${expense.description ?? options.description}`,
          `Cost: ${expense.cost ?? options.cost} ${expense.currency_code ?? options.currency ?? ""}`.trim(),
          expense.date ? `Date: ${expense.date}` : undefined,
        ]
          .filter(Boolean)
          .join("\n") + "\n",
      );
    },
  );

program
  .command("groups")
  .description("List current Splitwise groups and your outstanding balance")
  .action(async () => {
    const { client } = await createAuthenticatedClient();
    const currentUser = await client.getCurrentUser();
    const currentUserId = currentUser.user?.id;

    if (!currentUserId) {
      throw new Error("Splitwise did not return the current user id");
    }

    const groupsResponse = await client.getGroups();
    const groups = (groupsResponse.groups ?? []).map((group) => normalizeGroup(group, currentUserId));
    process.stdout.write(`${renderGroupsTable(groups)}\n`);
  });

program
  .command("fetch")
  .description("Fetch Splitwise expenses")
  .option("--from <date>", "Start date, either YYYY-MM-DD or ISO-8601")
  .option("--to <date>", "End date, either YYYY-MM-DD or ISO-8601")
  .option("--creator <nameOrId>", "Filter by transaction creator")
  .option("--involvement <nameOrId>", "Filter by any user participating in the transaction")
  .option("--friend <nameOrId>", "Restrict to expenses involving a specific friend")
  .option("--group-id <id>", "Restrict to a specific group", (value) => Number(value))
  .option("--limit <count>", "Number of results to return", (value) => Number(value), 20)
  .option("--offset <count>", "Number of filtered results to skip", (value) => Number(value), 0)
  .option("--json", "Print JSON instead of a table", false)
  .action(
    async (options: {
      from?: string;
      to?: string;
      creator?: string;
      involvement?: string;
      friend?: string;
      groupId?: number;
      limit: number;
      offset: number;
      json: boolean;
    }) => {
      if (!Number.isInteger(options.limit) || options.limit <= 0) {
        throw new Error("--limit must be a positive integer");
      }

      if (!Number.isInteger(options.offset) || options.offset < 0) {
        throw new Error("--offset must be a non-negative integer");
      }

      const from = options.from ? parseCliDate(options.from, "start") : undefined;
      const to = options.to ? parseCliDate(options.to, "end") : undefined;
      validateDateRange(from, to);

      const { client } = await createAuthenticatedClient();
      const filters = {
        limit: options.limit,
        offset: options.offset,
        ...(options.creator ? { creator: options.creator } : {}),
        ...(options.involvement ? { involvement: options.involvement } : {}),
        ...(options.friend ? { friend: options.friend } : {}),
        ...(options.groupId !== undefined ? { groupId: options.groupId } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      };
      const { expenses, resolved } = await fetchExpenses(filters, { client });

      if (options.json) {
        process.stdout.write(`${JSON.stringify(expenses, null, 2)}\n`);
        return;
      }

      const filterLines = formatResolvedFilters(resolved);
      if (filterLines.length > 0) {
        process.stdout.write(`${filterLines.join("\n")}\n`);
      }

      process.stdout.write(`${renderExpensesTable(expenses)}\n`);
    },
  );

program.configureOutput({
  outputError: (message, write) => {
    write(message);
  },
});

program.parseAsync(process.argv).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Error: ${message}\n`);
  process.exitCode = 1;
});
