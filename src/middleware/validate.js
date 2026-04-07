'use strict';

const { validationResult } = require('express-validator');

/**
 * Runs after express-validator checks. If there are errors, responds 400.
 */
function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

module.exports = { handleValidation };
