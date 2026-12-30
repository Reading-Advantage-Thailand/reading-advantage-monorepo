/**
 * The top role that a company administrator holds in each application, by application key.
 * An application with no entry gives an administrator no derived role.
 */
const DERIVED_ADMINISTRATOR_ROLES: ReadonlyMap<string, string> = new Map([
  ["reading", "SYSTEM"],
  ["primary", "SYSTEM"],
  ["marketing", "ADMIN"],
  ["sales", "SALES_ADMIN"],
  ["codecamp", "ADMIN"],
  ["accounting", "OWNER"],
]);

/**
 * Adds the top role of an application to the assigned roles of a company administrator.
 * The result is computed for each request and is never stored.
 * @param assignedRoles The role keys that are assigned to the membership.
 * @param applicationKey The stable key of the application.
 * @param activeDefinitions The role keys of the application that have an active definition.
 * @returns The sorted role keys, each one time.
 */
export function withDerivedAdministratorRole(
  assignedRoles: readonly string[],
  applicationKey: string,
  activeDefinitions: readonly string[],
): string[] {
  const derived = DERIVED_ADMINISTRATOR_ROLES.get(applicationKey);
  if (derived === undefined || !activeDefinitions.includes(derived)) {
    return [...assignedRoles];
  }
  return [...new Set([...assignedRoles, derived])].sort();
}
