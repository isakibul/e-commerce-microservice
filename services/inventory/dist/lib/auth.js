"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTrustedInternalService = exports.isAdmin = exports.getAuthenticatedUser = void 0;
const shared_1 = require("../shared");
const getHeader = (req, name) => {
    const value = req.headers[name];
    return Array.isArray(value) ? value[0] : value;
};
const getKeycloakOptions = () => ({
    issuer: process.env.KEYCLOAK_ISSUER || "http://localhost:8080/realms/ecommerce",
    jwksUri: process.env.KEYCLOAK_JWKS_URI ||
        "http://localhost:8080/realms/ecommerce/protocol/openid-connect/certs",
    audience: process.env.KEYCLOAK_AUDIENCE || "ecommerce-api",
    clientId: process.env.KEYCLOAK_CLIENT_ID || "ecommerce-api",
});
const getAuthenticatedUser = (req) => {
    const token = (0, shared_1.extractBearerToken)(req.headers.authorization);
    if (token) {
        return (0, shared_1.verifyKeycloakToken)(token, getKeycloakOptions())
            .then((claims) => (0, shared_1.claimsToAuthenticatedUser)(claims, {
            clientId: process.env.KEYCLOAK_CLIENT_ID || "ecommerce-api",
        }))
            .catch(() => null);
    }
    const id = getHeader(req, "x-user-id");
    const email = getHeader(req, "x-user-email");
    const name = getHeader(req, "x-user-name");
    const role = getHeader(req, "x-user-role") || "USER";
    if (!id || !email || !name) {
        return Promise.resolve(null);
    }
    return Promise.resolve({ id, email, name, role });
};
exports.getAuthenticatedUser = getAuthenticatedUser;
const isAdmin = (user) => user.role === "ADMIN";
exports.isAdmin = isAdmin;
const getTrustedInternalService = (req) => {
    const serviceName = getHeader(req, "x-internal-service");
    return typeof serviceName === "string" ? serviceName : null;
};
exports.getTrustedInternalService = getTrustedInternalService;
//# sourceMappingURL=auth.js.map