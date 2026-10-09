export type DirectoryProfile = {
  oid: string;
  displayName?: string;
  email?: string;
  jobTitle?: string;
  department?: string;
  officeLocation?: string;
  accountEnabled?: boolean;
  manager?: { oid: string; email?: string; displayName?: string } | null;
};
export interface DirectoryProvider {
  getProfile(ctx: {
    accessToken?: string;
    oid?: string;
  }): Promise<DirectoryProfile | null>;
  getDirectReports?(ctx: {
    accessToken?: string;
    oid: string;
  }): Promise<DirectoryProfile[]>;
}
