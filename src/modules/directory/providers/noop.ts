import type { DirectoryProvider } from "../provider";
export class NoopDirectoryProvider implements DirectoryProvider {
  async getProfile(ctx?: { accessToken?: string; oid?: string }) {
    void ctx;
    return null;
  }
}
