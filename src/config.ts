import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { z } from "zod";

const apiKeyAuthSchema = z.object({
  type: z.literal("api_key"),
  token: z.string().min(1),
});

const oauthAuthSchema = z.object({
  type: z.literal("oauth"),
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1).optional(),
  expiresAt: z.string().min(1).optional(),
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
  redirectUri: z.string().url(),
});

const configSchema = z.object({
  auth: z.union([apiKeyAuthSchema, oauthAuthSchema]),
});

export type ApiKeyAuthConfig = z.infer<typeof apiKeyAuthSchema>;
export type OAuthAuthConfig = z.infer<typeof oauthAuthSchema>;
export type AuthConfig = ApiKeyAuthConfig | OAuthAuthConfig;
export type SplitwiseConfig = z.infer<typeof configSchema>;

const APP_DIR = "splitwise-cli";
const CONFIG_FILE = "config.json";

function baseConfigDir(): string {
  if (process.env.XDG_CONFIG_HOME) {
    return process.env.XDG_CONFIG_HOME;
  }

  if (process.platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support");
  }

  return path.join(os.homedir(), ".config");
}

export function getConfigDir(): string {
  return path.join(baseConfigDir(), APP_DIR);
}

export function getConfigPath(): string {
  return path.join(getConfigDir(), CONFIG_FILE);
}

export async function loadConfig(): Promise<SplitwiseConfig | null> {
  try {
    const raw = await readFile(getConfigPath(), "utf8");
    return configSchema.parse(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

export async function saveConfig(config: SplitwiseConfig): Promise<void> {
  await mkdir(getConfigDir(), { recursive: true });
  await writeFile(getConfigPath(), JSON.stringify(config, null, 2) + "\n", "utf8");
}

export async function clearConfig(): Promise<void> {
  await rm(getConfigPath(), { force: true });
}

export function isOAuthConfig(auth: AuthConfig): auth is OAuthAuthConfig {
  return auth.type === "oauth";
}
