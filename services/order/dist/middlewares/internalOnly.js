"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.internalOnly = void 0;
const shared_1 = require("../shared");
const config_1 = require("../config");
exports.internalOnly = (0, shared_1.createInternalOnlyMiddleware)({
    secret: config_1.INTERNAL_GATEWAY_SECRET,
});
//# sourceMappingURL=internalOnly.js.map