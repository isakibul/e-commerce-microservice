"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUEUE_MAX_RETRIES = exports.QUEUE_RETRY_DELAY_MS = exports.ORDER_DLX = exports.ORDER_RETRY_EXCHANGE = exports.ORDER_EXCHANGE = exports.EMAIL_EXCHANGE = exports.QUEUE_URL = exports.INTERNAL_GATEWAY_SECRET = exports.DEFAULT_EMAIL_SENDER = exports.SMTP_PORT = exports.SMTP_HOST = exports.REDIS_HOST = exports.REDIS_PORT = exports.SERVICE_NAME = exports.PORT = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const shared_1 = require("../shared");
dotenv_1.default.config({ path: ".env" });
exports.PORT = (0, shared_1.parseInteger)(process.env.PORT, 4005);
exports.SERVICE_NAME = process.env.SERVICE_NAME || "Email-Service";
(0, shared_1.assertRequiredEnv)(exports.SERVICE_NAME, ["DATABASE_URL"]);
(0, shared_1.assertProductionSecrets)(exports.SERVICE_NAME, ["INTERNAL_GATEWAY_SECRET"]);
exports.REDIS_PORT = (0, shared_1.parseInteger)(process.env.REDIS_PORT, 6379);
exports.REDIS_HOST = process.env.REDIS_HOST || "localhost";
exports.SMTP_HOST = process.env.SMTP_HOST || "smtp.example.io";
exports.SMTP_PORT = (0, shared_1.parseInteger)(process.env.SMTP_PORT, 2525);
exports.DEFAULT_EMAIL_SENDER = process.env.DEFAULT_EMAIL_SENDER || "admin@example.com";
exports.INTERNAL_GATEWAY_SECRET = process.env.INTERNAL_GATEWAY_SECRET || "local_internal_gateway_secret";
exports.QUEUE_URL = process.env.QUEUE_URL || "amqp://localhost";
exports.EMAIL_EXCHANGE = process.env.EMAIL_EXCHANGE || "email.events";
exports.ORDER_EXCHANGE = process.env.ORDER_EXCHANGE || "order.events";
exports.ORDER_RETRY_EXCHANGE = process.env.ORDER_RETRY_EXCHANGE || "order.events.retry";
exports.ORDER_DLX = process.env.ORDER_DLX || "order.events.dlx";
exports.QUEUE_RETRY_DELAY_MS = (0, shared_1.parseInteger)(process.env.QUEUE_RETRY_DELAY_MS, 5000);
exports.QUEUE_MAX_RETRIES = (0, shared_1.parseInteger)(process.env.QUEUE_MAX_RETRIES, 3);
//# sourceMappingURL=index.js.map