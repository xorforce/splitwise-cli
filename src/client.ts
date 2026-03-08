import { refreshOAuthToken } from "./oauth.js";
import type { ExpensesResponse, FriendsResponse, CurrentUserResponse } from "./types.js";
import { isOAuthConfig, type AuthConfig, type OAuthAuthConfig, type SplitwiseConfig } from "./config.js";

const BASE_URL = "https://secure.splitwise.com/api/v3.0";

type SaveConfig = (config: SplitwiseConfig) => Promise<void>;

export type ExpenseQuery = {
  group_id?: number;
  friend_id?: number;
  dated_after?: string;
  dated_before?: string;
  limit?: number;
  offset?: number;
};

export function buildAuthHeader(auth: AuthConfig): string {
  return auth.type === "api_key" ? `Bearer ${auth.token}` : `Bearer ${auth.accessToken}`;
}

function needsRefresh(auth: OAuthAuthConfig): boolean {
  if (!auth.expiresAt || !auth.refreshToken) {
    return false;
  }

  return new Date(auth.expiresAt).getTime() <= Date.now() + 30_000;
}

export class SplitwiseApiClient {
  constructor(
    private config: SplitwiseConfig,
    private saveConfig: SaveConfig,
  ) {}

  private async ensureAuth(): Promise<AuthConfig> {
    if (isOAuthConfig(this.config.auth) && needsRefresh(this.config.auth)) {
      const refreshed = await refreshOAuthToken({
        clientId: this.config.auth.clientId,
        clientSecret: this.config.auth.clientSecret,
        refreshToken: this.config.auth.refreshToken!,
      });

      this.config = {
        auth: {
          ...this.config.auth,
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken ?? this.config.auth.refreshToken,
          expiresAt: refreshed.expiresAt,
        },
      };

      await this.saveConfig(this.config);
    }

    return this.config.auth;
  }

  private async request<T>(pathname: string, query?: Record<string, string | number | undefined>): Promise<T> {
    const auth = await this.ensureAuth();
    const url = new URL(`${BASE_URL}${pathname}`);

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        authorization: buildAuthHeader(auth),
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Splitwise API request failed (${response.status}) for ${pathname}: ${text}`);
    }

    return (await response.json()) as T;
  }

  async getCurrentUser(): Promise<CurrentUserResponse> {
    return this.request<CurrentUserResponse>("/get_current_user");
  }

  async getFriends(): Promise<FriendsResponse> {
    return this.request<FriendsResponse>("/get_friends");
  }

  async getExpenses(query: ExpenseQuery): Promise<ExpensesResponse> {
    return this.request<ExpensesResponse>("/get_expenses", query);
  }
}
