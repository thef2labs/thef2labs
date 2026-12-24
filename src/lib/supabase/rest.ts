export type SupabaseRestClient = {
  select<T>(table: string, query?: Record<string, string>): Promise<T[]>;
};

export function createSupabaseRestClient(url: string, apiKey: string, fetcher: typeof fetch = fetch): SupabaseRestClient {
  const base = new URL("rest/v1/", url.endsWith("/") ? url : `${url}/`);
  return {
    async select<T>(table: string, query: Record<string, string> = {}) {
      if (!/^[a-z][a-z0-9_]*$/.test(table)) throw new Error("Invalid Supabase table name.");
      const endpoint = new URL(table, base);
      for (const [key, value] of Object.entries(query)) endpoint.searchParams.set(key, value);
      const response = await fetcher(endpoint, {
        // Publishable and secret API keys are not user JWTs.
        headers: { apikey: apiKey, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`Supabase catalog request failed (${response.status}).`);
      return response.json() as Promise<T[]>;
    },
  };
}
