import crypto from "crypto";

const DEFAULT_JWKS_CACHE_MS = 5 * 60 * 1000;
const DEFAULT_CLOCK_TOLERANCE_SECONDS = 30;

export type KeycloakVerifyOptions = {
  jwksUri: string;
  issuer?: string;
  audience?: string | string[];
  clientId?: string;
  jwksCacheMs?: number;
  clockToleranceSeconds?: number;
};

export type KeycloakClaims = {
  sub?: string;
  iss?: string;
  aud?: string | string[];
  azp?: string;
  exp?: number;
  nbf?: number;
  iat?: number;
  email?: string;
  name?: string;
  preferred_username?: string;
  realm_access?: {
    roles?: string[];
  };
  resource_access?: Record<string, { roles?: string[] }>;
  [claim: string]: unknown;
};

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  roles: string[];
};

type JwkKey = crypto.JsonWebKeyInput["key"] & {
  kid?: string;
  kty?: string;
};

type JwksCacheEntry = {
  keys: JwkKey[];
  expiresAt: number;
};

const jwksCache = new Map<string, JwksCacheEntry>();

const base64UrlDecode = (value: string): Buffer => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "=",
  );

  return Buffer.from(padded, "base64");
};

const parseJsonSegment = <T extends Record<string, unknown>>(
  segment: string,
  label: string,
): T => {
  try {
    return JSON.parse(base64UrlDecode(segment).toString("utf8")) as T;
  } catch {
    throw new Error(`Invalid JWT ${label}`);
  }
};

const fetchJson = async (url: string): Promise<{ keys?: JwkKey[] }> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Unable to fetch JWKS: ${response.status}`);
  }

  return (await response.json()) as { keys?: JwkKey[] };
};

const getJwks = async (
  jwksUri: string,
  cacheMs: number = DEFAULT_JWKS_CACHE_MS,
): Promise<JwkKey[]> => {
  const cached = jwksCache.get(jwksUri);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.keys;
  }

  const jwks = await fetchJson(jwksUri);
  if (!Array.isArray(jwks.keys)) {
    throw new Error("Invalid JWKS response");
  }

  jwksCache.set(jwksUri, {
    keys: jwks.keys,
    expiresAt: Date.now() + cacheMs,
  });

  return jwks.keys;
};

const assertRegisteredClaims = (
  claims: KeycloakClaims,
  options: KeycloakVerifyOptions,
): void => {
  const now = Math.floor(Date.now() / 1000);
  const tolerance =
    options.clockToleranceSeconds ?? DEFAULT_CLOCK_TOLERANCE_SECONDS;

  if (typeof claims.exp !== "number" || claims.exp + tolerance < now) {
    throw new Error("Token expired");
  }

  if (typeof claims.nbf === "number" && claims.nbf - tolerance > now) {
    throw new Error("Token not yet valid");
  }

  if (options.issuer && claims.iss !== options.issuer) {
    throw new Error("Invalid token issuer");
  }

  const acceptedAudiences = options.audience
    ? Array.isArray(options.audience)
      ? options.audience
      : [options.audience]
    : [];

  if (acceptedAudiences.length > 0) {
    const tokenAudiences = Array.isArray(claims.aud)
      ? claims.aud
      : claims.aud
        ? [claims.aud]
        : [];

    const hasAudience = acceptedAudiences.some((audience) =>
      tokenAudiences.includes(audience),
    );
    const hasAuthorizedParty =
      typeof claims.azp === "string" && acceptedAudiences.includes(claims.azp);

    if (!hasAudience && !hasAuthorizedParty) {
      throw new Error("Invalid token audience");
    }
  }
};

const verifySignature = (token: string, jwk: JwkKey): void => {
  const [encodedHeader, encodedPayload, encodedSignature] = token.split(".");
  const verifier = crypto.createVerify("RSA-SHA256");

  verifier.update(`${encodedHeader}.${encodedPayload}`);
  verifier.end();

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const signature = base64UrlDecode(encodedSignature);

  if (!verifier.verify(publicKey, signature)) {
    throw new Error("Invalid token signature");
  }
};

export const verifyKeycloakToken = async (
  token: string,
  options: KeycloakVerifyOptions = {} as KeycloakVerifyOptions,
): Promise<KeycloakClaims> => {
  if (!token || typeof token !== "string") {
    throw new Error("Missing token");
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid JWT format");
  }

  const header = parseJsonSegment<{ alg?: string; kid?: string }>(
    parts[0],
    "header",
  );
  const claims = parseJsonSegment<KeycloakClaims>(parts[1], "payload");

  if (header.alg !== "RS256") {
    throw new Error("Unsupported token algorithm");
  }

  if (!header.kid) {
    throw new Error("Missing token key id");
  }

  if (!options.jwksUri) {
    throw new Error("Keycloak JWKS URI is not configured");
  }

  const keys = await getJwks(options.jwksUri, options.jwksCacheMs);
  const jwk = keys.find((key) => key.kid === header.kid && key.kty === "RSA");
  if (!jwk) {
    throw new Error("Signing key not found");
  }

  verifySignature(token, jwk);
  assertRegisteredClaims(claims, options);

  return claims;
};

export const extractBearerToken = (
  authorizationHeader: string | string[] | undefined,
): string | null => {
  if (Array.isArray(authorizationHeader)) {
    return extractBearerToken(authorizationHeader[0]);
  }

  if (typeof authorizationHeader !== "string") {
    return null;
  }

  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
};

const collectRoles = (claims: KeycloakClaims, clientId?: string): string[] => {
  const realmRoles = claims.realm_access?.roles || [];
  const clientRoles = clientId
    ? claims.resource_access?.[clientId]?.roles || []
    : [];

  return [...new Set([...realmRoles, ...clientRoles])].filter(
    (role): role is string => typeof role === "string" && Boolean(role.trim()),
  );
};

export const claimsToAuthenticatedUser = (
  claims: KeycloakClaims,
  { clientId }: { clientId?: string } = {},
): AuthenticatedUser | null => {
  const roles = collectRoles(claims, clientId);
  const normalizedRoles = roles.map((role) => role.toUpperCase());
  const role = normalizedRoles.includes("ADMIN") ? "ADMIN" : "USER";
  const name = claims.name || claims.preferred_username || claims.email;

  if (!claims.sub || !claims.email || !name) {
    return null;
  }

  return {
    id: String(claims.sub),
    email: String(claims.email),
    name: String(name),
    role,
    roles: normalizedRoles,
  };
};

export const clearJwksCache = (): void => {
  jwksCache.clear();
};
