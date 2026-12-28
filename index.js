require("dotenv").config();
const app = require("./src/app");

const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");

(async () => {
  try {
    app.listen(3000, () => {
      console.log("application running...");
    });
  } catch (err) {
    console.error("Failed to start application:", err);
    process.exit(1);
  }
})();
