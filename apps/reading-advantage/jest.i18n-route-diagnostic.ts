/**
 * Makes next-intl missing-message errors name the route and the prefix in the i18n namespace suite only.
 * The suite renders the real provider with its own `onError`. This wrapper decorates the error before that handler runs.
 */
const testPath: string = expect.getState().testPath ?? "";

if (testPath.includes("/__tests__/i18n-namespaces/")) {
  jest.doMock("use-intl/react", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createElement } = require("react");
    const actual = jest.requireActual("use-intl/react");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { withRouteDiagnostic } = require("./test-support/i18n-namespaces/route-diagnostic");
    return {
      ...actual,
      IntlProvider: (props: { onError?: (error: never) => void }) =>
        createElement(actual.IntlProvider, {
          ...props,
          onError: props.onError && ((error: never) => props.onError?.(withRouteDiagnostic(error))),
        }),
    };
  });
}
