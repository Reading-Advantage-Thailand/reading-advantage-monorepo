/**
 * Legacy Reading to monorepo transform (P5.3). Pure functions only: no database access,
 * no environment reads, no logging. The runner script wires the database and the hasher.
 */
export { LegacyTransformError } from "./errors.js";
export { LEGACY_ID_NAMESPACE, isUuid, uuidV5, mapIdValue } from "./ids.js";
export { LEGACY_ENUM_LABELS, mapEnumLabel, mapEnumLabelOneOf } from "./enums.js";
export { transformPassword, type PasswordHasher } from "./passwords.js";
export {
  createTransformContext,
  type ClassroomTeacher,
  type LegacyRow,
  type TransformContext,
  type TransformContextOptions,
} from "./context.js";
export { deriveUsername, type DerivedUsername } from "./usernames.js";
export { tables, WRITE_ORDER, type MappedRows, type TableTransform } from "./tables.js";
export {
  computeInvariants,
  compareInvariants,
  sumXpByUserActivity,
  type InvariantOptions,
  type Invariants,
} from "./invariants.js";
