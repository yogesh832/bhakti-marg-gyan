async function getJson(url, headers, operation) {
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`${operation} returned HTTP ${response.status}`);
  }

  return response.json();
}

async function start() {
  const tokenUrl = new URL(
    "http://169.254.169.254/metadata/identity/oauth2/token",
  );
  tokenUrl.search = new URLSearchParams({
    "api-version": "2018-02-01",
    resource: "https://vault.azure.net",
    client_id: process.env.AZURE_CLIENT_ID,
  });

  const token = await getJson(tokenUrl, { Metadata: "true" }, "Managed identity");
  const secretUrl = new URL(
    "/secrets/bhakti-runtime?api-version=2025-07-01",
    process.env.BHAKTI_VAULT_URL,
  );
  const secret = await getJson(
    secretUrl,
    { Authorization: `Bearer ${token.access_token}` },
    "Key Vault",
  );
  const config = JSON.parse(secret.value);

  const systemdManaged = new Set([
    "PORT",
    "HOST",
    "AUTO_SEED",
    "TRANSCRIPT_SEARCH_PROVIDER",
  ]);

  for (const [key, value] of Object.entries(config)) {
    if (!systemdManaged.has(key) && typeof value === "string" && value.trim()) {
      process.env[key] = value.trim();
    }
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }

  require("./server.js");
}

start().catch((error) => {
  console.error(`Azure startup failed: ${error.message}`);
  process.exit(1);
});