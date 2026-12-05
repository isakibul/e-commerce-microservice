"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const shared_1 = require("./shared");
const app_1 = require("./app");
const config_1 = require("./config");
require("./events/onKeyExpires");
require("./receiver");
const app = (0, app_1.createApp)();
const logger = (0, shared_1.createLogger)(config_1.SERVICE_NAME);
app.listen(config_1.PORT, () => {
    logger.info("service_started", { port: config_1.PORT });
});
//# sourceMappingURL=index.js.map