const { body } = require('express-validator');
const passwordValidationError = require('../utils/passwordValidation');

const registerValidators = [
  body('name')
    .isString().withMessage('Name is required.')
    .bail()
    .trim()
    .notEmpty().withMessage('Name is required.')
    .isLength({ max: 100 }).withMessage('Name must not exceed 100 characters.'),
  body('email')
    .trim()
    .isEmail().withMessage('A valid email is required.')
    .bail()
    .isLength({ max: 254 }).withMessage('Email must not exceed 254 characters.'),
  body('password')
    .custom((password) => {
      const error = passwordValidationError(password);
      if (error) throw new Error(error);
      return true;
    }),
  body('department')
    .isString().withMessage('Department is required.')
    .bail()
    .trim()
    .notEmpty().withMessage('Department is required.')
    .isLength({ max: 80 }).withMessage('Department must not exceed 80 characters.'),
];

const loginValidators = [
  body('email')
    .trim()
    .isEmail().withMessage('A valid email is required.')
    .bail(),
  body('password')
    .isString().withMessage('Password is required.')
    .bail()
    .notEmpty().withMessage('Password is required.')
    .bail()
    .custom((password) => {
      if (Buffer.byteLength(password, 'utf8') > 72) {
        throw new Error('Password must not exceed 72 UTF-8 bytes.');
      }
      return true;
    }),
];

module.exports = { registerValidators, loginValidators };
