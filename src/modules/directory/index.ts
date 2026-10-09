import { NoopDirectoryProvider } from "./providers/noop";
export type { DirectoryProvider, DirectoryProfile } from "./provider";
export const directoryProvider = new NoopDirectoryProvider();
export async function syncUserOnLogin(
  user: { entraOid: string | null },
  accessToken?: string,
) {
  // Only Stage 0 is enabled. Future modes require the discovery decision gate.
  try {
    return await directoryProvider.getProfile({
      oid: user.entraOid || undefined,
      accessToken,
    });
  } catch {
    console.warn("Directory sync unavailable; sign-in continues.");
    return null;
  }
}
export function directoryStatus() {
  return {
    mode: "off",
    requestedMode: process.env.DIRECTORY_SYNC_MODE || "off",
    lastSync: null,
    errors: 0,
  };
}
