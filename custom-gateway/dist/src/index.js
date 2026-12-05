"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const express_1 = __importDefault(require("express"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const utils_1 = require("./utils");
dotenv_1.default.config();
const app = (0, express_1.default)();
/**
 * Security middleware
 */
app.use((0, helmet_1.default)());
/**
 * Rate limiting middleware
 */
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 50,
    handler: (_req, res) => {
        res
            .status(429)
            .json({ message: "Too many requests, please try again later." });
    },
});
app.use("/api", limiter);
app.use((0, morgan_1.default)("dev"));
app.use(express_1.default.json());
/**
 * Routes
 */
(0, utils_1.configureRoutes)(app);
/**
 * Health check endpoint
 */
app.get("/health", (_req, res) => {
    res.json({ message: "API Gateway is running" });
});
/**
 * 404 handler
 */
app.use((_req, res) => {
    res.status(404).json({ message: "Not Found" });
});
/**
 * Error handler
 */
app.use((err, _req, res, _next) => {
    console.error(err.stack);
    res.status(500).json({ message: "Internal Server Error" });
});
const PORT = process.env.PORT || 8081;
app.listen(PORT, () => {
    console.log(`API Gateway is running on port ${PORT}`);
});
//# sourceMappingURL=index.js.map