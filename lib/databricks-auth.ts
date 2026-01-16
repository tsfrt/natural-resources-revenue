/**
 * Databricks Authentication Helpers
 * 
 * Supports two authentication methods:
 * 1. OAuth Client Credentials (M2M) - using DATABRICKS_CLIENT_ID and DATABRICKS_CLIENT_SECRET
 * 2. Personal Access Token - using DATABRICKS_TOKEN (fallback)
 * 
 * When running as a Databricks App, credentials are automatically available.
 */

export interface DatabricksConfig {
  host: string;
  warehouseId: string;
  genieSpaceId: string;
  modelEndpoint: string;
}

interface TokenCache {
  accessToken: string;
  expiresAt: number;
}

// In-memory token cache
let tokenCache: TokenCache | null = null;

/**
 * Normalize the Databricks host URL to ensure it has https:// protocol
 */
function normalizeHost(host: string): string {
  let normalized = host.trim().replace(/\/$/, ''); // Remove trailing slash
  
  // Add https:// if no protocol specified
  if (!normalized.startsWith('http://') && !normalized.startsWith('https://')) {
    normalized = `https://${normalized}`;
  }
  
  return normalized;
}

/**
 * Get base Databricks configuration from environment variables
 */
export function getDatabricksConfig(): DatabricksConfig {
  const host = process.env.DATABRICKS_HOST;
  const warehouseId = process.env.SQL_WAREHOUSE_ID;
  const genieSpaceId = process.env.GENIE_SPACE_ID;
  const modelEndpoint = process.env.MODEL_ENDPOINT_NAME;

  if (!host) {
    throw new Error('Missing DATABRICKS_HOST environment variable.');
  }

  return {
    host: normalizeHost(host),
    warehouseId: warehouseId || '',
    genieSpaceId: genieSpaceId || '',
    modelEndpoint: modelEndpoint || '',
  };
}

/**
 * Get OAuth access token using client credentials flow
 */
async function getOAuthToken(): Promise<string> {
  const config = getDatabricksConfig();
  const clientId = process.env.DATABRICKS_CLIENT_ID;
  const clientSecret = process.env.DATABRICKS_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      'Missing OAuth credentials. Ensure DATABRICKS_CLIENT_ID and DATABRICKS_CLIENT_SECRET are set.'
    );
  }

  // Check if we have a valid cached token
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60000) {
    // Token is valid for at least 1 more minute
    return tokenCache.accessToken;
  }

  // Request new token
  const tokenUrl = `${config.host}/oidc/v1/token`;
  
  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
      scope: 'all-apis',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OAuth token request failed (${response.status}): ${errorText}`);
  }

  const tokenData = await response.json();

  // Cache the token
  tokenCache = {
    accessToken: tokenData.access_token,
    // expires_in is in seconds, convert to milliseconds
    expiresAt: Date.now() + (tokenData.expires_in * 1000),
  };

  return tokenCache.accessToken;
}

/**
 * Get access token - supports both OAuth and PAT authentication
 */
export async function getAccessToken(): Promise<string> {
  // Check for direct token first (PAT or injected by Databricks Apps)
  const directToken = process.env.DATABRICKS_TOKEN;
  if (directToken) {
    return directToken;
  }

  // Fall back to OAuth client credentials
  return getOAuthToken();
}

/**
 * Create authorization headers for Databricks API calls
 */
export async function getAuthHeaders(): Promise<HeadersInit> {
  const token = await getAccessToken();
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Build a full API URL for Databricks
 */
export function buildApiUrl(path: string): string {
  const config = getDatabricksConfig();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${config.host}${cleanPath}`;
}

/**
 * Wrapper for authenticated Databricks API fetch calls
 */
export async function databricksFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = buildApiUrl(path);
  
  console.log(`[Databricks API] ${options.method || 'GET'} ${url}`);
  
  const headers = await getAuthHeaders();

  const response = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...options.headers,
    },
  });

  console.log(`[Databricks API] Response status: ${response.status}`);

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[Databricks API] ERROR: ${response.status} - ${errorText}`);
    throw new Error(
      `Databricks API error (${response.status}): ${errorText}`
    );
  }

  const data = await response.json();
  console.log(`[Databricks API] Response received, keys:`, Object.keys(data));
  
  return data as T;
}

/**
 * Check if the current environment has valid Databricks credentials
 */
export function hasValidCredentials(): boolean {
  try {
    getDatabricksConfig();
    // Check if we have either a token or client credentials
    const hasToken = !!process.env.DATABRICKS_TOKEN;
    const hasClientCreds = !!(process.env.DATABRICKS_CLIENT_ID && process.env.DATABRICKS_CLIENT_SECRET);
    return hasToken || hasClientCreds;
  } catch {
    return false;
  }
}

/**
 * Clear the token cache (useful for testing or forced refresh)
 */
export function clearTokenCache(): void {
  tokenCache = null;
}
