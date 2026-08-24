import dlv from "dlv";
import type { Scale, Token } from "./types";

const legacyKeyMap: Record<string, string> = {
  value: "$value",
  type: "$type",
  description: "$description",
  extensions: "$extensions",
};

/**
 * Converts a legacy draft token config (`value`/`type`/`description`/`extensions`)
 * to the DTCG format (`$value`/`$type`/`$description`/`$extensions`).
 * The DTCG key always wins when both are present. Value payloads (composite
 * values such as shadow objects) are treated as raw data and left untouched.
 * Returns a deep copy; the input object is never mutated.
 */
export function normalizeTokens(obj: Record<string, any>): Record<string, any> {
  if (Array.isArray(obj)) {
    return obj.map((item) =>
      typeof item === "object" && item !== null ? normalizeTokens(item) : item,
    ) as any;
  }
  const normalized: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    const dtcgKey = legacyKeyMap[key];
    const targetKey = dtcgKey && !(dtcgKey in obj) ? dtcgKey : key;
    if (key === "value" || key === "$value") {
      // value payloads are raw data (possibly composite objects/arrays) — do not descend
      normalized[targetKey] = value;
      continue;
    }
    if (typeof value === "object" && value !== null) {
      normalized[targetKey] = normalizeTokens(value);
    } else {
      normalized[targetKey] = value;
    }
  }
  return normalized;
}

export function flatten(obj: Record<string, any>, path: string[] = []) {
  const flattened: Record<string, any> = {};
  Object.keys(obj).forEach((key) => {
    const value = obj[key];
    if (key === "value" || key === "$value") {
      flattened[path.join(".")] = value;
    } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      Object.assign(flattened, flatten(value, [...path, key]));
    }
  });
  return flattened;
}

export function resolveTokens(tokens: Record<string, any>): Record<string, Token> {
  tokens = normalizeTokens(tokens);
  const result: Record<string, Token> = {};
  const keys = Object.keys(flatten(tokens));
  for (const key of keys) {
    const token = resolveToken(key, tokens)!;
    if (typeof token.$value === "object") {
      result[token.$path] = token;
    }
    result[token.$path] = token;
  }
  return result;
}

export function resolveTokensByScale(
  tokens: Record<string, any>,
): Record<Scale, Record<string, Token>> {
  tokens = normalizeTokens(tokens);
  const result: Record<Scale, Record<string, Token>> = {} as any;
  const keys = Object.keys(flatten(tokens));
  for (const key of keys) {
    const token = resolveToken(key, tokens)!;
    const name = token.$path.split(".");
    if (token.$scale) {
      const scale = token.$scale as Scale;
      let keyed: string;
      if (name[0] === token.$scale) {
        keyed = name.slice(1).join(".");
      } else {
        keyed = name.join(".");
      }
      if (typeof result[scale] === "object") {
        result[scale][keyed] = token;
      } else {
        result[scale] = {
          [keyed]: token,
        };
      }
    }
  }
  return result;
}

const scales = new Set([
  "color",
  "space",
  "size",
  "width",
  "height",
  "radius",
  "shadow",
  "font",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "easing",
  "media",
  "unknown",
]);

function deriveTokenType(token: Token, tokens: Record<string, any>): Token {
  if (token.$type) return token;
  let n = token.$path.split(".");
  while (!token.$type) {
    n = n.slice(0, -1);
    if (n.length === 0) break;
    token.$type = dlv(tokens, `${n.join(".")}.$type`);
  }
  if (token.$type) return token;
  switch (typeof token.$value) {
    case "string":
    case "number":
    case "boolean": {
      token.$type = typeof token.$value;
      return token;
    }
    default: {
      if (!token.$value) {
        token.$type = "null";
        return token;
      }
      if (Array.isArray(token.$value)) {
        token.$type = "array";
        return token;
      }
      token.$type = "object";
      return token;
    }
  }
}

function deriveTokenValueFromCustomType(token: Token, tokens: Record<string, any>): Token {
  const type = resolveToken(token.$type.slice(1, -1), tokens);
  if (!type || typeof type.$value !== "object" || type.$value === null) {
    throw new Error(
      `Token "${token.$path}": custom type ${token.$type} not found or not a typedef`,
    );
  }
  const typedefs = type.$value as Record<string, any>;

  // composite entries are built fresh so the caller's config is never mutated
  function resolveCompositeValue(composite: Record<string, any>) {
    const out: Record<string, any> = {};
    for (const [typekey, typedef] of Object.entries(typedefs)) {
      const value = composite[typekey];
      let result = { $value: value };
      // typedef entries are schema definitions — normalize legacy keys shallowly
      Object.assign(result, normalizeTokens(typedef as Record<string, any>));
      if (typeof value === "string" && value.startsWith("{") && value.endsWith("}")) {
        const alias = resolveToken(value.slice(1, -1), tokens);
        if (alias) {
          Object.assign(result, alias);
        }
      }
      out[typekey] = result;
    }
    return out;
  }
  if (Array.isArray(token.$value)) {
    token.$value = (token.$value as any).map((composite: Record<string, any>) =>
      resolveCompositeValue(composite),
    );
  } else {
    token.$value = resolveCompositeValue(token.$value as any) as any;
  }
  return token;
}

function deriveTokenScale(token: Token, tokens: Record<string, any>): Token {
  if (token.$scale) return token;
  if (token.$type && scales.has(token.$type)) {
    token.$scale = token.$type;
    return token;
  }
  let n = token.$path.split(".");
  if (scales.has(n[0])) {
    token.$scale = n[0];
    return token;
  }
  if (typeof token.$extensions === "object" && token.$extensions["com.breezecss.scale"]) {
    token.$scale = token.$extensions["com.breezecss.scale"];
    return token;
  }
  while (!token.$scale) {
    n = n.slice(0, -1);
    if (n.length === 0) break;
    token.$scale = dlv(tokens, `${n.join(".")}.$extensions`)?.["com.breezecss.scale"];
  }
  if (!token.$scale) {
    token.$scale = "unknown";
  }
  return token;
}

function deriveTokenExtensions(token: Token, tokens: Record<string, any>): Token {
  if (token.$extensions) return token;
  let n = token.$path.split(".");
  while (!token.$extensions) {
    n = n.slice(0, -1);
    if (n.length === 0) break;
    token.$extensions = dlv(tokens, `${n.join(".")}.$extensions`);
  }
  return token;
}

export function resolveToken(
  name: string,
  tokens: Record<string, any>,
  resolving: Set<string> = new Set(),
): Token | undefined {
  const found = dlv(tokens, name) as Token | undefined;
  if (!found) return;
  // Clone so normalization metadata ($path, $type, $scale, ...) never
  // mutates the shared config object across repeated lookups.
  const token = { ...found };
  if (!token.$path) {
    token.$path = name;
  }
  if (
    typeof token.$value === "string" &&
    token.$value.startsWith("{") &&
    token.$value.endsWith("}")
  ) {
    const aliasPath = token.$value.slice(1, -1);
    if (resolving.has(name)) {
      throw new Error(
        `Circular alias detected: ${[...resolving, name].join(" -> ")} -> ${aliasPath}`,
      );
    }
    resolving.add(name);
    const target = resolveToken(aliasPath, tokens, resolving);
    resolving.delete(name);
    if (!target) {
      throw new Error(`Token "${name}": alias "${token.$value}" does not resolve to a token`);
    }
    // Clone so the aliased token keeps its own $path.
    return { ...target, $alias: target.$path, $path: name };
  }
  deriveTokenExtensions(token, tokens);
  deriveTokenType(token, tokens);
  if (typeof token.$type === "string" && token.$type.startsWith("{") && token.$type.endsWith("}")) {
    deriveTokenValueFromCustomType(token, tokens);
  }
  deriveTokenScale(token, tokens);
  return token;
}
