export function isAssessmentDatabaseUrlPair(
  pooledUrl: string,
  directUrl: string,
  databaseName: string,
): boolean {
  try {
    const pooled = new URL(pooledUrl);
    const direct = new URL(directUrl);
    const pooledHost = pooled.hostname.replace(/-pooler\./u, ".");

    return (
      pooled.protocol === "postgresql:" &&
      direct.protocol === "postgresql:" &&
      pooled.hostname.endsWith(".neon.tech") &&
      direct.hostname.endsWith(".neon.tech") &&
      pooled.hostname.includes("-pooler.") &&
      !direct.hostname.includes("-pooler.") &&
      pooledHost === direct.hostname &&
      pooled.pathname === `/${databaseName}` &&
      direct.pathname === `/${databaseName}`
    );
  } catch {
    return false;
  }
}
