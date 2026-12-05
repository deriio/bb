import { describe, expect, it } from "vitest";
import {
  buildXrayConfig,
  parseProxyUri,
  parseSubscriptionPayload,
} from "./subscription.js";

describe("vpn-proxy subscription parser", () => {
  it("parses vless reality URI and builds valid Xray config", () => {
    const uri =
      "vless://11111111-2222-3333-4444-555555555555@example.com:443?encryption=none&flow=xtls-rprx-vision&security=reality&sni=www.google.com&fp=chrome&pbk=TEST_PBK&sid=ab12&type=tcp#Germany%201";
    const node = parseProxyUri(uri);
    expect(node).not.toBeNull();
    expect(node?.protocol).toBe("vless");
    expect(node?.name).toBe("Germany 1");
    expect(node?.host).toBe("example.com");
    expect(node?.port).toBe(443);
    expect(node?.security).toBe("reality");

    const config = buildXrayConfig(node!, { httpPort: 10819, socksPort: 10818 });
    const inbounds = config.inbounds as Array<{ port: number; protocol: string }>;
    expect(inbounds.map((i) => [i.protocol, i.port])).toEqual([
      ["http", 10819],
      ["socks", 10818],
    ]);
    const outbounds = config.outbounds as Array<{
      tag: string;
      protocol: string;
      streamSettings?: { realitySettings?: { publicKey: string; shortId: string } };
    }>;
    expect(outbounds[0]?.protocol).toBe("vless");
    expect(outbounds[0]?.streamSettings?.realitySettings?.publicKey).toBe(
      "TEST_PBK",
    );
    expect(outbounds[0]?.streamSettings?.realitySettings?.shortId).toBe("ab12");
  });

  it("decodes base64 subscription with multiple URIs", () => {
    const plain = [
      "vless://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee@de.example.com:443?security=tls&type=ws&path=/ws#DE",
      "trojan://secretpass@nl.example.com:443?sni=nl.example.com#NL",
    ].join("\n");
    const encoded = Buffer.from(plain, "utf8").toString("base64");
    const nodes = parseSubscriptionPayload(encoded);
    expect(nodes).toHaveLength(2);
    expect(nodes[0]?.name).toBe("DE");
    expect(nodes[0]?.protocol).toBe("vless");
    expect(nodes[1]?.name).toBe("NL");
    expect(nodes[1]?.protocol).toBe("trojan");
  });

  it("parses shadowsocks SIP002 URI", () => {
    const creds = Buffer.from("aes-256-gcm:mysecret", "utf8").toString("base64");
    const node = parseProxyUri(`ss://${creds}@ss.example.com:8388#SS-Node`);
    expect(node?.protocol).toBe("shadowsocks");
    expect(node?.name).toBe("SS-Node");
    expect(node?.shadowsocks).toEqual({
      method: "aes-256-gcm",
      password: "mysecret",
    });
  });
});
