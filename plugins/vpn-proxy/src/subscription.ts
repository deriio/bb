import { createHash } from "node:crypto";

export type ProxyProtocol = "vless" | "trojan" | "vmess" | "shadowsocks";

export interface SubscriptionUserInfo {
  upload: number;
  download: number;
  total: number;
  expire: number | null;
}

export interface ParsedProxyNode {
  id: string;
  name: string;
  protocol: ProxyProtocol;
  host: string;
  port: number;
  security: string;
  network: string;
  rawUri: string;
  vless?: {
    uuid: string;
    encryption: string;
    flow?: string;
    sni?: string;
    fp?: string;
    pbk?: string;
    sid?: string;
    spx?: string;
    alpn?: string[];
    path?: string;
    hostHeader?: string;
    serviceName?: string;
    headerType?: string;
    allowInsecure?: boolean;
  };
  trojan?: {
    password: string;
    sni?: string;
    fp?: string;
    alpn?: string[];
    path?: string;
    hostHeader?: string;
    serviceName?: string;
    allowInsecure?: boolean;
  };
  vmess?: {
    uuid: string;
    alterId: number;
    cipher: string;
    sni?: string;
    fp?: string;
    path?: string;
    hostHeader?: string;
    serviceName?: string;
    headerType?: string;
    allowInsecure?: boolean;
  };
  shadowsocks?: {
    method: string;
    password: string;
  };
}

export interface ParsedSubscription {
  profileTitle: string | null;
  userinfo: SubscriptionUserInfo | null;
  nodes: ParsedProxyNode[];
}

function nodeIdFor(rawUri: string): string {
  return createHash("sha256").update(rawUri).digest("hex").slice(0, 12);
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function decodeBase64Utf8(input: string): string {
  const normalized = input
    .trim()
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .replace(/\s+/g, "");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

function parseProfileTitleHeader(header: string | null): string | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase().startsWith("base64:")) {
    try {
      const decoded = decodeBase64Utf8(trimmed.slice("base64:".length)).trim();
      return decoded || null;
    } catch {
      return null;
    }
  }
  return trimmed;
}

function parseUserInfoHeader(header: string | null): SubscriptionUserInfo | null {
  if (!header) return null;
  const values = new Map<string, number>();
  for (const part of header.split(";")) {
    const [rawKey, rawVal] = part.split("=");
    if (!rawKey || !rawVal) continue;
    const key = rawKey.trim().toLowerCase();
    const num = Number(rawVal.trim());
    if (Number.isFinite(num) && num >= 0) {
      values.set(key, num);
    }
  }
  if (values.size === 0) return null;
  const expire = values.get("expire");
  return {
    upload: values.get("upload") ?? 0,
    download: values.get("download") ?? 0,
    total: values.get("total") ?? 0,
    expire: expire && expire > 0 ? expire : null,
  };
}

function parseVlessUri(rawUri: string): ParsedProxyNode | null {
  let url: URL;
  try {
    url = new URL(rawUri);
  } catch {
    return null;
  }
  const uuid = safeDecodeURIComponent(url.username);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const port = Number(url.port || "443");
  if (!uuid || !host || !Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  const params = url.searchParams;
  const security = (params.get("security") || "none").toLowerCase();
  const network = (params.get("type") || "tcp").toLowerCase();
  const remark = safeDecodeURIComponent(url.hash.replace(/^#/, "")).trim();
  const alpnRaw = params.get("alpn");
  return {
    id: nodeIdFor(rawUri),
    name: remark || `${host}:${port}`,
    protocol: "vless",
    host,
    port,
    security,
    network,
    rawUri,
    vless: {
      uuid,
      encryption: params.get("encryption") || "none",
      flow: params.get("flow") || undefined,
      sni: params.get("sni") || params.get("peer") || undefined,
      fp: params.get("fp") || undefined,
      pbk: params.get("pbk") || undefined,
      sid: params.get("sid") || undefined,
      spx: params.get("spx") || undefined,
      alpn: alpnRaw
        ? alpnRaw
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean)
        : undefined,
      path: params.get("path") || undefined,
      hostHeader: params.get("host") || undefined,
      serviceName: params.get("serviceName") || undefined,
      headerType: params.get("headerType") || undefined,
      allowInsecure:
        params.get("allowInsecure") === "1" ||
        params.get("allowInsecure") === "true",
    },
  };
}

function parseTrojanUri(rawUri: string): ParsedProxyNode | null {
  let url: URL;
  try {
    url = new URL(rawUri);
  } catch {
    return null;
  }
  const password = safeDecodeURIComponent(url.username);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const port = Number(url.port || "443");
  if (
    !password ||
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    return null;
  }
  const params = url.searchParams;
  const security = (params.get("security") || "tls").toLowerCase();
  const network = (params.get("type") || "tcp").toLowerCase();
  const remark = safeDecodeURIComponent(url.hash.replace(/^#/, "")).trim();
  const alpnRaw = params.get("alpn");
  return {
    id: nodeIdFor(rawUri),
    name: remark || `${host}:${port}`,
    protocol: "trojan",
    host,
    port,
    security,
    network,
    rawUri,
    trojan: {
      password,
      sni: params.get("sni") || params.get("peer") || undefined,
      fp: params.get("fp") || undefined,
      alpn: alpnRaw
        ? alpnRaw
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean)
        : undefined,
      path: params.get("path") || undefined,
      hostHeader: params.get("host") || undefined,
      serviceName: params.get("serviceName") || undefined,
      allowInsecure:
        params.get("allowInsecure") === "1" ||
        params.get("allowInsecure") === "true",
    },
  };
}

function parseVmessUri(rawUri: string): ParsedProxyNode | null {
  const payload = rawUri.slice("vmess://".length).trim();
  if (!payload) return null;
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(decodeBase64Utf8(payload)) as Record<string, unknown>;
  } catch {
    return null;
  }
  const host = typeof obj.add === "string" ? obj.add.trim() : "";
  const port = Number(obj.port);
  const uuid = typeof obj.id === "string" ? obj.id.trim() : "";
  if (!host || !uuid || !Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  const security =
    typeof obj.tls === "string" && obj.tls.toLowerCase() === "tls"
      ? "tls"
      : "none";
  const network =
    typeof obj.net === "string" && obj.net.trim()
      ? obj.net.trim().toLowerCase()
      : "tcp";
  const name =
    typeof obj.ps === "string" && obj.ps.trim()
      ? obj.ps.trim()
      : `${host}:${port}`;
  return {
    id: nodeIdFor(rawUri),
    name,
    protocol: "vmess",
    host,
    port,
    security,
    network,
    rawUri,
    vmess: {
      uuid,
      alterId: Number.isFinite(Number(obj.aid)) ? Number(obj.aid) : 0,
      cipher:
        typeof obj.scy === "string" && obj.scy.trim() ? obj.scy.trim() : "auto",
      sni:
        typeof obj.sni === "string" && obj.sni.trim()
          ? obj.sni.trim()
          : undefined,
      fp:
        typeof obj.fp === "string" && obj.fp.trim() ? obj.fp.trim() : undefined,
      path:
        typeof obj.path === "string" && obj.path.trim()
          ? obj.path.trim()
          : undefined,
      hostHeader:
        typeof obj.host === "string" && obj.host.trim()
          ? obj.host.trim()
          : undefined,
      headerType:
        typeof obj.type === "string" && obj.type.trim()
          ? obj.type.trim()
          : undefined,
      allowInsecure: obj.skipCertVerify === true,
    },
  };
}

function parseShadowsocksUri(rawUri: string): ParsedProxyNode | null {
  const withoutScheme = rawUri.slice("ss://".length);
  const hashIndex = withoutScheme.indexOf("#");
  const mainPart =
    hashIndex === -1 ? withoutScheme : withoutScheme.slice(0, hashIndex);
  const remark =
    hashIndex === -1
      ? ""
      : safeDecodeURIComponent(withoutScheme.slice(hashIndex + 1)).trim();

  let method = "";
  let password = "";
  let host = "";
  let port = 0;

  if (mainPart.includes("@")) {
    const [rawUserInfo, rawHostPort] = mainPart.split("@");
    if (!rawUserInfo || !rawHostPort) return null;
    const hostPortNoQuery = rawHostPort.split("?")[0] ?? "";
    const colonIdx = hostPortNoQuery.lastIndexOf(":");
    if (colonIdx === -1) return null;
    host = hostPortNoQuery.slice(0, colonIdx).replace(/^\[|\]$/g, "");
    port = Number(hostPortNoQuery.slice(colonIdx + 1));
    const decodedUserInfo = rawUserInfo.includes(":")
      ? safeDecodeURIComponent(rawUserInfo)
      : decodeBase64Utf8(rawUserInfo);
    const sep = decodedUserInfo.indexOf(":");
    if (sep === -1) return null;
    method = decodedUserInfo.slice(0, sep);
    password = decodedUserInfo.slice(sep + 1);
  } else {
    const decoded = decodeBase64Utf8(mainPart.split("?")[0] ?? "");
    const atIdx = decoded.lastIndexOf("@");
    if (atIdx === -1) return null;
    const userInfo = decoded.slice(0, atIdx);
    const hostPort = decoded.slice(atIdx + 1);
    const sep = userInfo.indexOf(":");
    const colonIdx = hostPort.lastIndexOf(":");
    if (sep === -1 || colonIdx === -1) return null;
    method = userInfo.slice(0, sep);
    password = userInfo.slice(sep + 1);
    host = hostPort.slice(0, colonIdx).replace(/^\[|\]$/g, "");
    port = Number(hostPort.slice(colonIdx + 1));
  }

  if (
    !method ||
    !password ||
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    return null;
  }

  return {
    id: nodeIdFor(rawUri),
    name: remark || `${host}:${port}`,
    protocol: "shadowsocks",
    host,
    port,
    security: "none",
    network: "tcp",
    rawUri,
    shadowsocks: { method, password },
  };
}

export function parseProxyUri(line: string): ParsedProxyNode | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("vless://")) return parseVlessUri(trimmed);
  if (trimmed.startsWith("trojan://")) return parseTrojanUri(trimmed);
  if (trimmed.startsWith("vmess://")) return parseVmessUri(trimmed);
  if (trimmed.startsWith("ss://")) return parseShadowsocksUri(trimmed);
  return null;
}

export function parseSubscriptionPayload(rawText: string): ParsedProxyNode[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const looksLikePlainUris = /^(vless|trojan|vmess|ss):\/\//im.test(trimmed);
  const text = looksLikePlainUris ? trimmed : tryDecodeSubscriptionBase64(trimmed);

  const nodes: ParsedProxyNode[] = [];
  const seenIds = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const parsed = parseProxyUri(line);
    if (!parsed || seenIds.has(parsed.id)) continue;
    seenIds.add(parsed.id);
    nodes.push(parsed);
  }
  return nodes;
}

function tryDecodeSubscriptionBase64(input: string): string {
  try {
    const decoded = decodeBase64Utf8(input);
    if (/^(vless|trojan|vmess|ss):\/\//im.test(decoded)) {
      return decoded;
    }
  } catch {
    // fall through
  }
  return input;
}

export async function fetchSubscription(
  input: string,
): Promise<ParsedSubscription> {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Subscription URL or proxy key is empty.");
  }

  // Allow pasting direct proxy URIs (one or multiple lines)
  if (/^(vless|trojan|vmess|ss):\/\//im.test(trimmed)) {
    const nodes = parseSubscriptionPayload(trimmed);
    if (nodes.length === 0) {
      throw new Error("Could not parse any supported proxy URIs.");
    }
    return { profileTitle: null, userinfo: null, nodes };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(
      "Enter a valid https:// subscription URL or a vless:// / trojan:// / vmess:// / ss:// link.",
    );
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Subscription URL must start with http:// or https://.");
  }

  const response = await fetch(url.toString(), {
    headers: {
      "User-Agent": "v2rayN/6.0",
      Accept: "*/*",
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(
      `Subscription request failed with HTTP ${response.status}.`,
    );
  }

  const body = await response.text();
  const nodes = parseSubscriptionPayload(body);
  if (nodes.length === 0) {
    throw new Error(
      "Subscription loaded, but no supported VLESS/Trojan/VMess/SS servers were found.",
    );
  }

  return {
    profileTitle: parseProfileTitleHeader(response.headers.get("profile-title")),
    userinfo: parseUserInfoHeader(
      response.headers.get("subscription-userinfo"),
    ),
    nodes,
  };
}

function buildStreamSettings(node: ParsedProxyNode): Record<string, unknown> {
  const network = node.network || "tcp";
  const security = node.security || "none";
  const stream: Record<string, unknown> = { network, security };

  const details = node.vless ?? node.trojan ?? node.vmess;
  if (security === "tls" && details) {
    const tlsSettings: Record<string, unknown> = {
      serverName: details.sni || node.host,
      allowInsecure: details.allowInsecure === true,
    };
    if (details.fp) tlsSettings.fingerprint = details.fp;
    if ("alpn" in details && details.alpn && details.alpn.length > 0) {
      tlsSettings.alpn = details.alpn;
    }
    stream.tlsSettings = tlsSettings;
  } else if (security === "reality" && node.vless) {
    stream.realitySettings = {
      serverName: node.vless.sni || node.host,
      fingerprint: node.vless.fp || "chrome",
      publicKey: node.vless.pbk || "",
      shortId: node.vless.sid || "",
      spiderX: node.vless.spx || "/",
    };
  }

  if (network === "ws" && details) {
    stream.wsSettings = {
      path: details.path || "/",
      headers: details.hostHeader ? { Host: details.hostHeader } : undefined,
    };
  } else if (network === "grpc" && details) {
    stream.grpcSettings = {
      serviceName: details.serviceName || details.path || "",
    };
  } else if (network === "httpupgrade" && details) {
    stream.httpupgradeSettings = {
      path: details.path || "/",
      host: details.hostHeader || undefined,
    };
  } else if (network === "xhttp" && details) {
    stream.xhttpSettings = {
      path: details.path || "/",
      host: details.hostHeader || undefined,
    };
  }

  return stream;
}

export function buildXrayConfig(
  node: ParsedProxyNode,
  ports: { httpPort: number; socksPort: number },
): Record<string, unknown> {
  let proxyOutbound: Record<string, unknown>;

  if (node.protocol === "vless" && node.vless) {
    proxyOutbound = {
      tag: "proxy",
      protocol: "vless",
      settings: {
        vnext: [
          {
            address: node.host,
            port: node.port,
            users: [
              {
                id: node.vless.uuid,
                encryption: node.vless.encryption || "none",
                ...(node.vless.flow ? { flow: node.vless.flow } : {}),
              },
            ],
          },
        ],
      },
      streamSettings: buildStreamSettings(node),
    };
  } else if (node.protocol === "trojan" && node.trojan) {
    proxyOutbound = {
      tag: "proxy",
      protocol: "trojan",
      settings: {
        servers: [
          {
            address: node.host,
            port: node.port,
            password: node.trojan.password,
          },
        ],
      },
      streamSettings: buildStreamSettings(node),
    };
  } else if (node.protocol === "vmess" && node.vmess) {
    proxyOutbound = {
      tag: "proxy",
      protocol: "vmess",
      settings: {
        vnext: [
          {
            address: node.host,
            port: node.port,
            users: [
              {
                id: node.vmess.uuid,
                alterId: node.vmess.alterId,
                security: node.vmess.cipher || "auto",
              },
            ],
          },
        ],
      },
      streamSettings: buildStreamSettings(node),
    };
  } else if (node.protocol === "shadowsocks" && node.shadowsocks) {
    proxyOutbound = {
      tag: "proxy",
      protocol: "shadowsocks",
      settings: {
        servers: [
          {
            address: node.host,
            port: node.port,
            method: node.shadowsocks.method,
            password: node.shadowsocks.password,
          },
        ],
      },
    };
  } else {
    throw new Error(`Unsupported proxy node protocol: ${node.protocol}`);
  }

  return {
    log: {
      loglevel: "warning",
    },
    inbounds: [
      {
        tag: "http-in",
        listen: "127.0.0.1",
        port: ports.httpPort,
        protocol: "http",
        settings: { allowTransparent: false },
      },
      {
        tag: "socks-in",
        listen: "127.0.0.1",
        port: ports.socksPort,
        protocol: "socks",
        settings: { auth: "noauth", udp: true },
      },
    ],
    outbounds: [
      proxyOutbound,
      {
        tag: "direct",
        protocol: "freedom",
      },
    ],
    routing: {
      domainStrategy: "AsIs",
      rules: [
        {
          type: "field",
          ip: [
            "127.0.0.0/8",
            "10.0.0.0/8",
            "172.16.0.0/12",
            "192.168.0.0/16",
            "::1/128",
          ],
          outboundTag: "direct",
        },
      ],
    },
  };
}
