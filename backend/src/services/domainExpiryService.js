const whoiser = require("whoiser");
const AppError = require("../utils/AppError");

const LOOKUP_TIMEOUT_MS = 5000;
const EXPIRY_DATE_FIELD_PATTERNS = [
  "registry expiry date",
  "registrar registration expiration date",
  "expiration date",
  "expiry date",
  "expires on",
  "expires",
  "expiration",
  "expiry",
  "renewal date",
  "paid-till",
];

const normalizeWhoisDateValue = (value) => {
  if (value instanceof Date) {
    return value;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  if (/^\d{8}$/.test(trimmedValue)) {
    const year = Number(trimmedValue.slice(0, 4));
    const month = Number(trimmedValue.slice(4, 6));
    const day = Number(trimmedValue.slice(6, 8));
    return new Date(Date.UTC(year, month - 1, day));
  }

  const normalizedValue = trimmedValue
    .replace(/\.\s+/g, "-")
    .replace(/\./g, "-")
    .replace(/\s+utc$/i, "Z")
    .replace(/\s+/g, " ");
  const parsedDate = new Date(normalizedValue);

  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
};

const flattenWhoisEntries = (input, path = []) => {
  if (Array.isArray(input)) {
    return input.flatMap((value, index) => flattenWhoisEntries(value, [...path, String(index)]));
  }

  if (input && typeof input === "object") {
    return Object.entries(input).flatMap(([key, value]) => flattenWhoisEntries(value, [...path, key]));
  }

  return [{ path, value: input }];
};

const getPathPriority = (path) => {
  const normalizedPath = path.join(" ").toLowerCase();

  if (normalizedPath.includes("registrar")) {
    return 3;
  }

  if (normalizedPath.includes("registry")) {
    return 2;
  }

  return 1;
};

const CREATION_DATE_PATTERNS = [
  "creation date",
  "created date",
  "registration date",
  "registered on",
  "domain registration date",
];

const UPDATED_DATE_PATTERNS = [
  "updated date",
  "last modified",
  "last updated on",
  "last update",
  "changed",
];

const extractExpirationDate = (whoisResponse) => {
  const candidates = flattenWhoisEntries(whoisResponse)
    .map((entry) => {
      const normalizedPath = entry.path.join(" ").toLowerCase();
      const matchingPattern = EXPIRY_DATE_FIELD_PATTERNS.find((pattern) =>
        normalizedPath.includes(pattern),
      );

      if (!matchingPattern) {
        return null;
      }

      const parsedDate = normalizeWhoisDateValue(entry.value);

      if (!parsedDate) {
        return null;
      }

      return {
        parsedDate,
        priority: getPathPriority(entry.path),
      };
    })
    .filter(Boolean)
    .sort((left, right) => right.priority - left.priority || right.parsedDate - left.parsedDate);

  return candidates[0]?.parsedDate ?? null;
};

const extractRegistrar = (whoisResponse) => {
  for (const { path, value } of flattenWhoisEntries(whoisResponse)) {
    // Match exactly "Registrar" as the final path segment — not sub-fields like "Registrar IANA ID"
    if (
      path[path.length - 1]?.toLowerCase() === "registrar" &&
      typeof value === "string" &&
      value.trim()
    ) {
      return value.trim();
    }
  }
  return null;
};

const extractDateField = (whoisResponse, patterns, sortAscending) => {
  const candidates = flattenWhoisEntries(whoisResponse)
    .map(({ path, value }) => {
      const normalizedPath = path.join(" ").toLowerCase();
      const matches = patterns.some((p) => normalizedPath.includes(p));
      if (!matches) return null;
      const parsedDate = normalizeWhoisDateValue(value);
      if (!parsedDate) return null;
      return { parsedDate, priority: getPathPriority(path) };
    })
    .filter(Boolean)
    .sort((a, b) =>
      b.priority - a.priority ||
      (sortAscending ? a.parsedDate - b.parsedDate : b.parsedDate - a.parsedDate),
    );
  return candidates[0]?.parsedDate ?? null;
};

const extractNameServers = (whoisResponse) => {
  const seen = new Set();
  for (const { path, value } of flattenWhoisEntries(whoisResponse)) {
    const normalizedPath = path.join(" ").toLowerCase();
    if (normalizedPath.includes("name server") && typeof value === "string" && value.trim()) {
      seen.add(value.trim().toLowerCase());
    }
  }
  return seen.size > 0 ? [...seen] : null;
};

const extractRegistrant = (whoisResponse) => {
  let fallbackName = null;
  for (const { path, value } of flattenWhoisEntries(whoisResponse)) {
    const normalizedPath = path.join(" ").toLowerCase();
    if (!normalizedPath.includes("registrant")) continue;
    if (typeof value !== "string" || !value.trim()) continue;
    // Prefer registrant organization; accept registrant name as fallback
    if (normalizedPath.includes("registrant organization")) return value.trim();
    if (normalizedPath.includes("registrant name") && !fallbackName) {
      fallbackName = value.trim();
    }
  }
  return fallbackName;
};

const getDaysRemaining = (expirationDate, now = new Date()) => {
  if (!expirationDate) {
    return null;
  }

  return Math.ceil((expirationDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
};

const getDomainExpiryStatus = ({ alertBeforeDays, daysRemaining, hasLookupFailure }) => {
  if (hasLookupFailure || daysRemaining === null) {
    return "WARNING";
  }

  if (daysRemaining < 0) {
    return "DOWN";
  }

  if (daysRemaining <= alertBeforeDays) {
    return "WARNING";
  }

  return "HEALTHY";
};

const lookupDomainExpiry = async (domainName) => {
  const nullWhoisFields = {
    whoisRegistrar: null,
    whoisCreatedDate: null,
    whoisUpdatedDate: null,
    whoisNameServers: null,
    whoisRegistrant: null,
  };

  try {
    const whoisResponse = await whoiser.domain(domainName, {
      follow: 2,
      timeout: LOOKUP_TIMEOUT_MS,
    });
    const expirationDate = extractExpirationDate(whoisResponse);

    if (!expirationDate) {
      throw new Error("Expiration date not found in WHOIS response.");
    }

    return {
      expirationDate,
      daysRemaining: getDaysRemaining(expirationDate),
      warningMessage: null,
      whoisRegistrar: extractRegistrar(whoisResponse),
      whoisCreatedDate: extractDateField(whoisResponse, CREATION_DATE_PATTERNS, true),
      whoisUpdatedDate: extractDateField(whoisResponse, UPDATED_DATE_PATTERNS, false),
      whoisNameServers: extractNameServers(whoisResponse),
      whoisRegistrant: extractRegistrant(whoisResponse),
    };
  } catch (error) {
    return {
      expirationDate: null,
      daysRemaining: null,
      warningMessage: "Could not retrieve domain expiry information",
      error,
      ...nullWhoisFields,
    };
  }
};

const getDomainAlertStage = (monitor) => {
  if (
    monitor.monitorType !== "DOMAIN_EXPIRY" ||
    monitor.currentStatus !== "WARNING" ||
    typeof monitor.alertBeforeDays !== "number" ||
    typeof monitor.daysRemaining !== "number"
  ) {
    return null;
  }

  const eligibleThresholds = [30, 14, 7, 3, 1].filter(
    (threshold) => threshold <= monitor.alertBeforeDays,
  );
  const matchingThreshold = eligibleThresholds
    .filter((threshold) => monitor.daysRemaining <= threshold)
    .pop();

  return matchingThreshold ? `DOMAIN_EXPIRY_${matchingThreshold}_DAYS` : null;
};

const assertDomainMonitor = (monitor) => {
  if (!monitor.domainName) {
    throw new AppError("Domain expiry monitor is missing a domain name.", 500);
  }
};

module.exports = {
  assertDomainMonitor,
  getDaysRemaining,
  getDomainAlertStage,
  getDomainExpiryStatus,
  lookupDomainExpiry,
};
