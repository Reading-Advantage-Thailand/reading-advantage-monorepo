import { parseArgs } from "node:util";

import {
  createCompanyIdentityDirectClient,
  createCompanyIdentityDirectConfig,
} from "@reading-advantage/db/company-identity";

import { setCompanyAdminByOperator } from "../../postgres-repository.js";

/**
 * Gives (or, with `--remove`, removes) the company administrator role of one account.
 * Usage: `pnpm --filter accounts company-admin:set --username <name> --operator <who runs it> [--remove]`.
 */
async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      username: { type: "string" },
      operator: { type: "string" },
      remove: { type: "boolean", default: false },
    },
  });
  const sql = await createCompanyIdentityDirectClient(
    createCompanyIdentityDirectConfig({
      COMPANY_AUTH_DIRECT_DATABASE_URL: process.env.COMPANY_AUTH_DIRECT_DATABASE_URL,
    }),
  );
  try {
    const result = await setCompanyAdminByOperator(sql, {
      username: values.username,
      companyAdmin: !values.remove,
      operator: values.operator,
    });
    process.stdout.write(
      `${JSON.stringify({
        operation: "company_admin_set",
        changed: result.changed,
        username: result.username,
        status: result.status,
        companyRoles: result.companyRoles,
        appRoles: result.appRoles,
      })}\n`,
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

await main();
