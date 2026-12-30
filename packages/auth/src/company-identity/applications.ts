/** The only company organization whose members can sign in to a product application. */
export const COMPANY_ORGANIZATION_KEY = "internal-company";

/** How one application maps an Accounts role to a local role. */
export interface CompanyApplication {
  /** The application key in Accounts. It is also the token audience. */
  readonly applicationKey: string;
  /** The Accounts role that gives access. */
  readonly companyRole: string;
  /** The role of the local staff user. */
  readonly localRole: "SYSTEM";
}

/** The applications that accept the company sign-in. A new application adds its entry here. */
export const companyApplications = {
  reading: { applicationKey: "reading", companyRole: "SYSTEM", localRole: "SYSTEM" },
  primary: { applicationKey: "primary", companyRole: "SYSTEM", localRole: "SYSTEM" },
} as const satisfies Record<string, CompanyApplication>;

/**
 * Finds the entry of an application.
 * @param applicationKey The application key or token audience.
 * @returns The entry, or null when the application does not accept the company sign-in.
 */
export function findCompanyApplication(applicationKey: string): CompanyApplication | null {
  return Object.hasOwn(companyApplications, applicationKey)
    ? companyApplications[applicationKey as keyof typeof companyApplications]
    : null;
}
