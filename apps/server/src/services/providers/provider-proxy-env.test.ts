import { describe, expect, it } from "vitest";
import {
  buildProviderProxyEnvEntries,
  DEFAULT_PROVIDER_NO_PROXY,
} from "./provider-proxy-env.js";

describe("buildProviderProxyEnvEntries", () => {
  it("builds proxy env entries for valid http and socks5 URLs", () => {
    const httpEntries = buildProviderProxyEnvEntries(
      "http://user:pass@127.0.0.1:10809",
    );
    expect(httpEntries).toEqual([
      {
        name: "HTTP_PROXY",
        value: "http://user:pass@127.0.0.1:10809",
        source: { core: "provider-proxy" },
        reason: "Configured provider proxy",
      },
      {
        name: "HTTPS_PROXY",
        value: "http://user:pass@127.0.0.1:10809",
        source: { core: "provider-proxy" },
        reason: "Configured provider proxy",
      },
      {
        name: "ALL_PROXY",
        value: "http://user:pass@127.0.0.1:10809",
        source: { core: "provider-proxy" },
        reason: "Configured provider proxy",
      },
      {
        name: "NO_PROXY",
        value: DEFAULT_PROVIDER_NO_PROXY,
        source: { core: "provider-proxy" },
        reason: "Configured provider proxy",
      },
    ]);

    const socksEntries = buildProviderProxyEnvEntries(
      "socks5://127.0.0.1:10808",
    );
    expect(socksEntries.map((entry) => [entry.name, entry.value])).toEqual([
      ["HTTP_PROXY", "socks5://127.0.0.1:10808"],
      ["HTTPS_PROXY", "socks5://127.0.0.1:10808"],
      ["ALL_PROXY", "socks5://127.0.0.1:10808"],
      ["NO_PROXY", DEFAULT_PROVIDER_NO_PROXY],
    ]);
  });

  it("returns empty list for invalid proxy URLs", () => {
    expect(buildProviderProxyEnvEntries("")).toEqual([]);
    expect(buildProviderProxyEnvEntries("127.0.0.1:10809")).toEqual([]);
    expect(buildProviderProxyEnvEntries("ftp://127.0.0.1:21")).toEqual([]);
  });
});
