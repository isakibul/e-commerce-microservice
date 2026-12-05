"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pingRedis = exports.redis = void 0;
const config_1 = require("../config");
const ioredis_1 = require("ioredis");
exports.redis = new ioredis_1.Redis({
    host: config_1.REDIS_HOST,
    port: config_1.REDIS_PORT,
});
const pingRedis = async () => {
    await exports.redis.ping();
};
exports.pingRedis = pingRedis;
exports.default = exports.redis;
//# sourceMappingURL=redis.js.map