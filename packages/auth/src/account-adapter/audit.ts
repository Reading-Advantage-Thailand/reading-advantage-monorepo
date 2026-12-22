import {
  accountAuditEventSchema,
  parseAccountRequest,
  type AccountAdapter,
  type AccountAudit,
} from "./contracts.js";

/**
 * Builds the audit member of the adapter (FR-1, SEC-4).
 *
 * The adapter validates the event and hands it to the audit writer of the
 * app. The adapter holds no database handle of its own for audit rows.
 * @param deps The audit writer of the app.
 * @returns The audit calls of the adapter.
 */
export function createAuditMembers(deps: { audit: AccountAudit }): AccountAdapter["audit"] {
  return {
    record: async (event) => {
      const parsed = parseAccountRequest(accountAuditEventSchema, event);
      await deps.audit.record(parsed);
    },
  };
}
