"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const services_1 = require("../services");
const ioredis_1 = require("ioredis");
const redis = new ioredis_1.Redis({
    host: config_1.REDIS_HOST,
    port: config_1.REDIS_PORT,
});
const CHANNEL_KEY = "__keyevent@0__:expired";
redis.config("SET", "notify-keyspace-events", "Ex");
redis.subscribe(CHANNEL_KEY);
redis.on("message", async (ch, message) => {
    if (ch === CHANNEL_KEY && message.startsWith("sessions:")) {
        const cartSessionId = message.replace("sessions:", "");
        try {
            const cleared = await (0, services_1.clearCart)(cartSessionId);
            if (cleared) {
                console.log(`Released cart inventory for session:${cartSessionId}`);
            }
        }
        catch (error) {
            console.error(`Failed to release cart inventory for session:${cartSessionId}`, error);
        }
    }
});
//# sourceMappingURL=onKeyExpires.js.map