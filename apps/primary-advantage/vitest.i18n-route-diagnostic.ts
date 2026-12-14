import { createElement, type ComponentProps } from "react";
import { expect, vi } from "vitest";

/**
 * Makes next-intl missing-message errors name the route and the prefix in the i18n namespace suite only.
 * The suite renders the real provider with its own `onError`. This wrapper decorates the error before that handler runs.
 * Vitest loads this file for every suite, so the check on the test path keeps every other suite unchanged.
 */
const namespaceSuite = (expect.getState().testPath ?? "").includes("/__tests__/i18n-namespaces/");

if (namespaceSuite) {
  const { withRouteDiagnostic } = await import("./test-support/i18n-namespaces/route-diagnostic");
  vi.doMock("next-intl", async () => {
    const actual = await vi.importActual<typeof import("next-intl")>("next-intl");
    type Props = ComponentProps<typeof actual.NextIntlClientProvider>;
    const NextIntlClientProvider = (props: Props) =>
      createElement(actual.NextIntlClientProvider, {
        ...props,
        onError: props.onError && ((error: Parameters<NonNullable<Props["onError"]>>[0]) => props.onError?.(withRouteDiagnostic(error as never) as never)),
      });
    return { ...actual, NextIntlClientProvider };
  });
}
