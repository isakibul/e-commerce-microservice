"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.INTERNAL_GATEWAY_SECRET = exports.INVENTORY_URL = exports.SERVICE_NAME = exports.PORT = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const shared_1 = require("../shared");
dotenv_1.default.config({ path: ".env" });
exports.PORT = (0, shared_1.parseInteger)(process.env.PORT, 4001);
exports.SERVICE_NAME = process.env.SERVICE_NAME || "Product-Service";
(0, shared_1.assertRequiredEnv)(exports.SERVICE_NAME, ["DATABASE_URL"]);
(0, shared_1.assertProductionSecrets)(exports.SERVICE_NAME, ["INTERNAL_GATEWAY_SECRET"]);
exports.INVENTORY_URL = process.env.INVENTORY_SERVICE_URL || "http://localhost:4002";
exports.INTERNAL_GATEWAY_SECRET = process.env.INTERNAL_GATEWAY_SECRET || "local_internal_gateway_secret";
//# sourceMappingURL=index.js.map