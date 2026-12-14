import { createElement } from "react";
import { withRouteDiagnostic } from "./test-support/i18n-namespaces/route-diagnostic";

type RouteError = Parameters<typeof withRouteDiagnostic>[0];

/**
 * Makes next-intl missing-message errors name the route and the prefix in the i18n namespace suite only.
 * The suite renders the real provider with its own `onError`. This wrapper decorates the error before that handler runs.
 * `jest.setup.ts` loads this file, so a test file mocks nothing for it.
 */
const namespaceSuite = (expect.getState().testPath ?? "").includes("/__tests__/i18n-namespaces/");

if (namespaceSuite) {
  jest.doMock("use-intl/react", () => {
    const actual = jest.requireActual("use-intl/react");
    return {
      ...actual,
      IntlProvider: (props: { onError?: (error: RouteError) => void }) =>
        createElement(actual.IntlProvider, {
          ...props,
          onError: props.onError && ((error: RouteError) => props.onError?.(withRouteDiagnostic(error))),
        }),
    };
  });
}
