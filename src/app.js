const express = require("express");
const app = express();

const cookieParser = require("cookie-parser");

const errorHandler = require("./middlewares/errorHandler");
const userRouter = require("./routers/user.route");
const projectRouter = require("./routers/project.route");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./configs/swaggerConfig");
const cors = require("cors");

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.set("trust proxy", 1); // Render pe rate limit ko real IP mile
app.get("/api-docs.json", (req, res) => res.json(swaggerSpec));

// Middleware
app.use(express.json());
app.use(cookieParser());
// Routes
app.use("/user", userRouter);
app.use("/project", projectRouter);

// Error Handler (must be last)
app.use(errorHandler);

module.exports = app;
