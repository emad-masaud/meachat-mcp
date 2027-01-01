export interface MeaChatConfig {
  apiKey: string;
  baseUrl: string;
  defaultPhoneNumberId?: string;
}

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export class MeaChatClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  public readonly defaultPhoneNumberId?: string;

  constructor(config: MeaChatConfig) {
    if (!config.apiKey || !config.apiKey.trim()) {
      throw new Error(
        "MEACHAT_API_KEY is required. Get your API key from https://app.meachat.com/api/developer/console"
      );
    }
    this.apiKey = config.apiKey.trim();
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.defaultPhoneNumberId = config.defaultPhoneNumberId?.trim() || undefined;
  }

  public getApiKeyForInternalRelay(): string {
    return this.apiKey;
  }

  public resolvePhoneNumberId(provided?: string): string {
    const id = provided?.trim() || this.defaultPhoneNumberId;
    if (!id) {
      throw new Error(
        "phone_number_id is required (pass it as a parameter or set MEACHAT_PHONE_NUMBER_ID in env)."
      );
    }
    return id;
  }

  public async request<T = unknown>(
    method: HttpMethod,
    path: string,
    params: Record<string, string | number | boolean | undefined> = {}
  ): Promise<T> {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const searchParams = new URLSearchParams();
    const jsonBody: Record<string, string | number | boolean> = {};

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && String(value) !== "") {
        searchParams.set(key, String(value));
        jsonBody[key] = value;
      }
    }

    let url = `${this.baseUrl}${cleanPath}`;
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${this.apiKey}`,
      "User-Agent": "MeaChat-MCP/2.0",
    };

    const init: RequestInit = { method, headers };

    if (method === "GET" || method === "DELETE") {
      const qs = searchParams.toString();
      if (qs) url += (url.includes("?") ? "&" : "?") + qs;
    } else if (method === "PATCH" || method === "PUT") {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(jsonBody);
    } else {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      init.body = searchParams.toString();
    }

    const response = await fetch(url, init);
    const rawText = await response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { raw: rawText };
    }

    if (!response.ok) {
      throw new Error(
        `MeaChat API HTTP ${response.status} on ${method} ${cleanPath}: ${
          typeof parsed === "string" ? parsed : JSON.stringify(parsed)
        }`
      );
    }

    return parsed as T;
  }

  public get<T = unknown>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {}
  ): Promise<T> {
    return this.request<T>("GET", path, params);
  }

  public postForm<T = unknown>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {}
  ): Promise<T> {
    return this.request<T>("POST", path, params);
  }

  public patch<T = unknown>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {}
  ): Promise<T> {
    return this.request<T>("PATCH", path, params);
  }
}
