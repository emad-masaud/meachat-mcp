export interface MeaChatConfig {
  apiKey: string;
  baseUrl: string;
  defaultPhoneNumberId?: string;
}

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

  public resolvePhoneNumberId(provided?: string): string {
    const id = provided?.trim() || this.defaultPhoneNumberId;
    if (!id) {
      throw new Error(
        "phone_number_id is required (pass it as a parameter or set MEACHAT_PHONE_NUMBER_ID in env)."
      );
    }
    return id;
  }

  public async postForm<T = unknown>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {}
  ): Promise<T> {
    const body = new URLSearchParams();
    body.set("apiToken", this.apiKey);

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && String(value) !== "") {
        body.set(key, String(value));
      }
    }

    const url = `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    const rawText = await response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { raw: rawText };
    }

    if (!response.ok) {
      throw new Error(
        `MeaChat API HTTP ${response.status} on ${path}: ${
          typeof parsed === "string" ? parsed : JSON.stringify(parsed)
        }`
      );
    }

    return parsed as T;
  }
}
