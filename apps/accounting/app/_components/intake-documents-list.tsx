"use client";

import type { JSX } from "react";
import type { AccountingIntakeDocument } from "@reading-advantage/backend/accounting";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@reading-advantage/ui";

/** Props for the intake documents list. */
export interface IntakeDocumentsListProps {
  /** Rows of `accounting_intake_documents` visible to the signed-in actor. */
  readonly rows: readonly AccountingIntakeDocument[];
}

/**
 * Renders the submission link or the duplicate reference for one row.
 * @param row One intake document row.
 * @returns A submission link when the row names a submission, else the duplicate reference as plain text.
 */
function rowTarget(row: AccountingIntakeDocument): JSX.Element | null {
  if (row.submissionId) {
    return (
      <a
        href={`/submissions/${row.submissionId}`}
        className="text-sm font-medium text-primary underline"
      >
        View submission
      </a>
    );
  }
  if (row.duplicateOfSubmissionId) {
    return (
      <a
        href={`/submissions/${row.duplicateOfSubmissionId}`}
        className="text-sm font-medium text-primary underline"
      >
        View original submission
      </a>
    );
  }
  if (row.duplicateOfIntakeDocumentId) {
    return (
      <span className="break-all font-mono text-xs text-muted-foreground">
        {row.duplicateOfIntakeDocumentId}
      </span>
    );
  }
  return null;
}

/**
 * Renders intake document rows with their status, reason, extraction marker,
 * history marker, and sighting count.
 * @param props Visible intake document rows.
 * @returns The intake-documents card. Rows carry no approve or reject action;
 * review happens in the pending-submissions list.
 */
export function IntakeDocumentsList({
  rows,
}: IntakeDocumentsListProps): JSX.Element {
  return (
    <Card>
      <CardHeader>
        <CardTitle id="intake-documents-heading">Intake documents</CardTitle>
        <CardDescription>
          Every sighting the intake recorded, with its status and markers.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No intake documents yet.
          </p>
        ) : (
          <ul aria-labelledby="intake-documents-heading" className="space-y-4">
            {rows.map((row) => (
              <li key={row.id}>
                <Card className="shadow-none">
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold">{row.documentType}</h3>
                        <p className="text-sm text-muted-foreground">
                          {row.sourceMonth}
                        </p>
                      </div>
                      <Badge variant="secondary">{row.status}</Badge>
                    </div>
                    <dl className="space-y-2 text-sm">
                      {row.extraction ? (
                        <div className="flex flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
                          <dt className="font-medium">Extraction</dt>
                          <dd>{row.extraction}</dd>
                        </div>
                      ) : null}
                      {row.isHistory ? (
                        <div className="flex flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
                          <dt className="font-medium">History</dt>
                          <dd>
                            history
                            {row.historySource
                              ? ` (${row.historySource})`
                              : null}
                          </dd>
                        </div>
                      ) : null}
                      <div className="flex flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
                        <dt className="font-medium">Sightings</dt>
                        <dd>{row.sightingCount}</dd>
                      </div>
                      {row.failureReason ? (
                        <div className="flex flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
                          <dt className="font-medium">Reason</dt>
                          <dd>{row.failureReason}</dd>
                        </div>
                      ) : null}
                    </dl>
                    {rowTarget(row)}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
