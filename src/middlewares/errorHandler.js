const { appError } = require("../utils/responses");

const errorHandler = (error, req, res, next) => {
  let status = 500;
  let message = "Internal Server Error";

  if (error instanceof appError) {
    status = error.status;
    message = error.message;
  } else if (["JsonWebTokenError", "TokenExpiredError"].includes(error.name)) {
    status = 400;
    message = "Invalid or expired token";
  } else if (error.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON body";
  }

  if (status >= 500) {
    console.error(req.method, req.baseUrl + (req.route?.path ?? ""));
    console.error(error.stack);
    if (error.isAxiosError) {
      console.error(
        "External API:",
        error.response?.status,
        error.response?.data,
      );
    }
  }

  res.status(status).json({ success: false, message });
};

module.exports = errorHandler;
