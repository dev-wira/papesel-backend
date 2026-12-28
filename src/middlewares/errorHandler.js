const errorHandler = (error, req, res, next) => {
  const status = error.status || 500;

  if (status >= 500) {
    console.log(req.method, req.originalUrl, req.body);
    console.log(error.stack);
  }

  res.status(status).json({
    message: status >= 500 ? "Internal Server Error" : error.message,
  });
};

module.exports = errorHandler;
