/**
 * The request metadata limits of the account adapter, for the package barrel.
 *
 * The definition sits beside the contracts that own the limits, in
 * `account-adapter/request-meta.ts`. The main barrel never names the adapter
 * folder: `local-adversarial.test.ts` pins that, so that the barrel stays
 * light. This module loads only the pure limit module, not the adapter.
 */
export {
  ACCOUNT_IP_MAX_LENGTH,
  ACCOUNT_USER_AGENT_MAX_LENGTH,
  boundAccountRequestMeta,
  type AccountRequestMeta,
  type AccountRequestMetaInput,
} from "./account-adapter/request-meta.js";
