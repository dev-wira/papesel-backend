const { redis } = require("../configs/upstashRedis");
const { appError } = require("../utils/responses");

const rateLimiter = (prefix, window, limit, keyGenerator = (req) => req.ip) => {
  return async (req, res, next) => {
    try {
      if (process.env.RATE_LIMITING === "no") {
        return next();
      }
      const identifier = keyGenerator(req);
      const key = `rl:${prefix}:${identifier}`;

      const count = await redis.incr(key);

      if (count === 1) {
        await redis.expire(key, window);
      }

      if (count > limit) {
        throw new appError(
          429,
          `Too many requests. Please try again in ${window} seconds.`,
        );
      }

      next();
    } catch (err) {
      next(err);
    }
  };
};

module.exports = { rateLimiter };
