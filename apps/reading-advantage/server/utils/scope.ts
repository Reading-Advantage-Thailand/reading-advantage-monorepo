/** One caller or target person for the scope rule. */
export interface ScopeIdentity {
  /** The school id, from the users row or the session user. */
  schoolId?: string | null;
  /** The license id, from the users row or the session user. */
  licenseId?: string | null;
}

/**
 * Returns true when the caller and the other person are in the same scope.
 *
 * Both schoolId values non-null: the two values must be equal.
 * Otherwise: both licenseId values must be non-null and equal.
 * Null never equals null. Two different schools never match, also with
 * the same license. An empty string counts as no value.
 * @param caller The signed-in person.
 * @param other The person or row that the caller wants to see or change.
 * @returns True when both are in the same scope.
 */
export function sameScope(caller: ScopeIdentity, other: ScopeIdentity): boolean {
  const callerSchoolId = caller.schoolId || null;
  const otherSchoolId = other.schoolId || null;
  if (callerSchoolId !== null && otherSchoolId !== null) {
    return callerSchoolId === otherSchoolId;
  }
  const callerLicenseId = caller.licenseId || null;
  const otherLicenseId = other.licenseId || null;
  return (
    callerLicenseId !== null &&
    otherLicenseId !== null &&
    callerLicenseId === otherLicenseId
  );
}
