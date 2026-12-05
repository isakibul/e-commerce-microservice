"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const schemas_1 = require("../schemas");
const services_1 = require("../services");
const createUser = async (req, res, next) => {
    try {
        /**
         * Validate the request body
         */
        const parsedBody = schemas_1.UserCreateSchema.safeParse(req.body);
        if (!parsedBody.success) {
            return res.status(400).json({ message: parsedBody.error.message });
        }
        const result = await (0, services_1.createUserRecord)(parsedBody.data);
        if (result.status === "conflict") {
            return res.status(409).json({ message: result.message });
        }
        return res.status(result.status === "created" ? 201 : 200).json(result.user);
    }
    catch (error) {
        next(error);
    }
};
exports.default = createUser;
//# sourceMappingURL=createUser.js.map