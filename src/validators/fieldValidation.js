const { appError } = require("../utils/responses");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const validateId = (id, message) => {
  if (!id || !UUID_REGEX.test(id)) {
    throw new appError(400, message);
  }
};

const validateField = (field, message) => {
  if (!field || field.length === 0) {
    throw new appError(400, message);
  }
};

module.exports = { validateId, validateField };
