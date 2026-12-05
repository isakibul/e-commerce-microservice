"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const amqplib_1 = __importDefault(require("amqplib"));
const config_1 = require("./config");
const services_1 = require("./services");
const zod_1 = require("zod");
const ClearCartEventSchema = zod_1.z.object({
    eventId: zod_1.z.string().min(1),
    orderId: zod_1.z.string().min(1),
    cartSessionId: zod_1.z.string().min(1),
    finalized: zod_1.z.boolean().default(true),
});
const retryHeader = "x-retry-count";
const setupQueue = async (channel, queue, routingKey) => {
    await channel.assertExchange(config_1.ORDER_EXCHANGE, "direct", { durable: true });
    await channel.assertExchange(config_1.ORDER_RETRY_EXCHANGE, "direct", {
        durable: true,
    });
    await channel.assertExchange(config_1.ORDER_DLX, "direct", { durable: true });
    await channel.assertQueue(queue, { durable: true });
    await channel.bindQueue(queue, config_1.ORDER_EXCHANGE, routingKey);
    await channel.assertQueue(`${queue}.retry`, {
        durable: true,
        arguments: {
            "x-message-ttl": config_1.QUEUE_RETRY_DELAY_MS,
            "x-dead-letter-exchange": config_1.ORDER_EXCHANGE,
            "x-dead-letter-routing-key": routingKey,
        },
    });
    await channel.bindQueue(`${queue}.retry`, config_1.ORDER_RETRY_EXCHANGE, routingKey);
    await channel.assertQueue(`${queue}.dlq`, { durable: true });
    await channel.bindQueue(`${queue}.dlq`, config_1.ORDER_DLX, routingKey);
};
const sendToRetryOrDlq = async (channel, msg, routingKey) => {
    const retryCount = Number(msg.properties.headers?.[retryHeader] || 0);
    const headers = {
        ...msg.properties.headers,
        [retryHeader]: retryCount + 1,
    };
    if (retryCount >= config_1.QUEUE_MAX_RETRIES) {
        channel.publish(config_1.ORDER_DLX, routingKey, msg.content, {
            contentType: msg.properties.contentType,
            deliveryMode: 2,
            headers,
            messageId: msg.properties.messageId,
            timestamp: Math.floor(Date.now() / 1000),
        });
        await channel.waitForConfirms();
        return;
    }
    channel.publish(config_1.ORDER_RETRY_EXCHANGE, routingKey, msg.content, {
        contentType: msg.properties.contentType,
        deliveryMode: 2,
        headers,
        messageId: msg.properties.messageId,
        timestamp: Math.floor(Date.now() / 1000),
    });
    await channel.waitForConfirms();
};
const receiveFromQueue = async (queue, routingKey, callback) => {
    const connection = await amqplib_1.default.connect(config_1.QUEUE_URL);
    const channel = await connection.createConfirmChannel();
    connection.on("error", (error) => {
        console.error("RabbitMQ connection error", error);
    });
    connection.on("close", () => {
        console.error("RabbitMQ connection closed");
    });
    await setupQueue(channel, queue, routingKey);
    channel.prefetch(10);
    await channel.consume(queue, async (msg) => {
        if (!msg) {
            return;
        }
        try {
            await callback(msg.content.toString());
            channel.ack(msg);
        }
        catch (error) {
            console.error(`Failed to process RabbitMQ message: ${routingKey}`, error);
            try {
                await sendToRetryOrDlq(channel, msg, routingKey);
                channel.ack(msg);
            }
            catch (retryError) {
                console.error("Failed to publish retry/DLQ message", retryError);
                channel.nack(msg, false, true);
            }
        }
    });
};
receiveFromQueue("cart.clear.requested", "cart.clear.requested", async (msg) => {
    const parsedMessage = ClearCartEventSchema.parse(JSON.parse(msg));
    await (0, services_1.clearCart)(parsedMessage.cartSessionId, {
        releaseInventory: !parsedMessage.finalized,
    });
    console.log(`Cart cleared for order ${parsedMessage.orderId}`);
}).catch((error) => {
    console.error("Failed to start cart RabbitMQ consumer", error);
});
//# sourceMappingURL=receiver.js.map