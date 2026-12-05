"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.INTERNAL_GATEWAY_SECRET = exports.REQUEST_TIMEOUT_MS = exports.AUTH_SERVICE_URL = exports.resolveServiceUrl = void 0;
const getEnvUrl = (name) => {
    const key = `${name.toUpperCase()}_SERVICE_URL`;
    return process.env[key];
};
const resolveServiceUrl = (name, fallback) => {
    return getEnvUrl(name) || fallback;
};
exports.resolveServiceUrl = resolveServiceUrl;
exports.AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || "http://localhost:4003";
exports.REQUEST_TIMEOUT_MS = process.env.REQUEST_TIMEOUT_MS
    ? Number(process.env.REQUEST_TIMEOUT_MS)
    : 5000;
exports.INTERNAL_GATEWAY_SECRET = process.env.INTERNAL_GATEWAY_SECRET || "local_internal_gateway_secret";
//# sourceMappingURL=env.js.map