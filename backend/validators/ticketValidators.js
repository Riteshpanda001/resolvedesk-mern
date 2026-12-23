const { body, param, query } = require('express-validator');
const roles = require('../constants/roles');
const values = require('../constants/tickets');
const passwordValidationError = require('../utils/passwordValidation');
const AppError = require('../utils/appError');

const fieldKeys = (allowed) => (req, _res, next) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return next(new AppError('Request body must be a JSON object.', 400));
  }
  const unexpected = Object.keys(req.body).filter((key) => !allowed.includes(key));
  if (unexpected.length > 0) {
    return next(new AppError('Request contains unsupported fields.', 400, {
      fields: unexpected,
    }));
  }
  return next();
};

const emptyBody = (req, _res, next) => {
  if (req.body === undefined) return next();
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)
    || Object.keys(req.body).length > 0) {
    return next(new AppError('This endpoint does not accept a request body.', 400));
  }
  return next();
};

const idValidator = [
  param('id').isMongoId().withMessage('A valid resource id is required.'),
];

const ticketCreateFields = [
  'title', 'description', 'type', 'category', 'priority', 'severity', 'affectedService',
];
const ticketUpdateFields = ['title', 'description', 'priority', 'severity', 'affectedService'];

const ticketCreateValidators = [
  body('title').isString().withMessage('Title is required.').bail()
    .trim().isLength({ min: 5, max: 200 }).withMessage('Title must be 5 to 200 characters.'),
  body('description').isString().withMessage('Description is required.').bail()
    .trim().isLength({ min: 10, max: 10000 }).withMessage('Description must be 10 to 10000 characters.'),
  body('type').isIn(values.TYPES).withMessage('Ticket type is invalid.'),
  body('category').isIn(values.CATEGORIES).withMessage('Ticket category is invalid.'),
  body('priority').optional().isIn(values.PRIORITIES).withMessage('Priority is invalid.'),
  body('severity').optional().isIn(values.SEVERITIES).withMessage('Severity is invalid.'),
  body('affectedService').optional({ nullable: true }).isString().bail()
    .trim().isLength({ min: 1, max: 120 }).withMessage('Affected service must be 1 to 120 characters.'),
];

const ticketUpdateValidators = [
  body().custom((value) => {
    if (!value || Object.keys(value).length === 0) throw new Error('At least one ticket field is required.');
    return true;
  }),
  body('title').optional().isString().bail()
    .trim().isLength({ min: 5, max: 200 }).withMessage('Title must be 5 to 200 characters.'),
  body('description').optional().isString().bail()
    .trim().isLength({ min: 10, max: 10000 }).withMessage('Description must be 10 to 10000 characters.'),
  body('priority').optional().isIn(values.PRIORITIES).withMessage('Priority is invalid.'),
  body('severity').optional().isIn(values.SEVERITIES).withMessage('Severity is invalid.'),
  body('affectedService').optional({ nullable: true }).isString().bail()
    .trim().isLength({ min: 1, max: 120 }).withMessage('Affected service must be 1 to 120 characters.'),
];

const ticketListFields = [
  'page', 'limit', 'sortBy', 'sortOrder', 'q', 'status', 'type', 'priority', 'severity', 'category',
];

function allowQueryFields(allowed) {
  return (req, _res, next) => {
    const unexpected = Object.keys(req.query).filter((key) => !allowed.includes(key));
    if (unexpected.length > 0) {
      return next(new AppError('Request contains unsupported query fields.', 400, {
        fields: unexpected,
      }));
    }
    return next();
  };
}

const ticketListValidators = [
  query('page').optional().isInt({ min: 1, max: 1000000 }).withMessage('Page must be a positive integer.').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be from 1 to 100.').toInt(),
  query('sortBy').optional().isIn(['createdAt', 'updatedAt', 'priority', 'status', 'ticketNumber'])
    .withMessage('Sort field is invalid.'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Sort order must be asc or desc.'),
  query('q').optional().isString().bail().trim().isLength({ max: 150 })
    .withMessage('Search text must not exceed 150 characters.'),
  query('status').optional().isIn(values.STATUSES).withMessage('Ticket status is invalid.'),
  query('type').optional().isIn(values.TYPES).withMessage('Ticket type is invalid.'),
  query('priority').optional().isIn(values.PRIORITIES).withMessage('Priority is invalid.'),
  query('severity').optional().isIn(values.SEVERITIES).withMessage('Severity is invalid.'),
  query('category').optional().isIn(values.CATEGORIES).withMessage('Ticket category is invalid.'),
];

const statusValidators = [
  body('status').isIn(values.STATUSES).withMessage('Ticket status is invalid.'),
  body('resolutionNotes').optional().isString().bail().trim().isLength({ min: 1, max: 5000 })
    .withMessage('Resolution notes must be 1 to 5000 characters.'),
];

const assignmentFields = ['engineerId'];
const assignmentValidators = [
  body('engineerId').isMongoId().withMessage('A valid engineer id is required.'),
];

const commentValidators = [
  body('body').isString().withMessage('Comment text is required.').bail()
    .trim().isLength({ min: 1, max: 5000 }).withMessage('Comment must be 1 to 5000 characters.'),
];

const paginationQueryKeys = ['page', 'limit'];
const paginationValidators = [
  query('page').optional().isInt({ min: 1, max: 1000000 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
];

const userCreateFields = ['name', 'email', 'password', 'department', 'role'];
const userCreateValidators = [
  body('name').isString().bail().trim().notEmpty().isLength({ max: 100 })
    .withMessage('Name is required and must not exceed 100 characters.'),
  body('email').trim().isEmail().withMessage('A valid email is required.')
    .bail().isLength({ max: 254 }).withMessage('Email must not exceed 254 characters.'),
  body('password').custom((password) => {
    const error = passwordValidationError(password);
    if (error) throw new Error(error);
    return true;
  }),
  body('department').isString().bail().trim().notEmpty().isLength({ max: 80 })
    .withMessage('Department is required and must not exceed 80 characters.'),
  body('role').isIn([roles.ENGINEER, roles.ADMIN]).withMessage('Role must be support_engineer or administrator.'),
];

const userUpdateFields = ['role', 'isActive'];
const userUpdateValidators = [
  body().custom((value) => {
    if (!value || Object.keys(value).length === 0) throw new Error('At least one user field is required.');
    return true;
  }),
  body('role').optional().isIn(Object.values(roles)).withMessage('User role is invalid.'),
  body('isActive').optional().custom((value) => {
    if (typeof value !== 'boolean') throw new Error('isActive must be a boolean.');
    return true;
  }),
];

const userListKeys = ['page', 'limit', 'sortBy', 'sortOrder', 'role', 'isActive', 'q'];
const userListValidators = [
  query('page').optional().isInt({ min: 1, max: 1000000 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('sortBy').optional().isIn(['name', 'email', 'department', 'role', 'createdAt', 'updatedAt'])
    .withMessage('Sort field is invalid.'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Sort order must be asc or desc.'),
  query('role').optional().isIn(Object.values(roles)).withMessage('User role is invalid.'),
  query('isActive').optional().isIn(['true', 'false']).withMessage('isActive must be true or false.'),
  query('q').optional().isString().bail().trim().isLength({ max: 150 }),
];

module.exports = {
  fieldKeys,
  emptyBody,
  idValidator,
  ticketCreateFields,
  ticketUpdateFields,
  ticketCreateValidators,
  ticketUpdateValidators,
  ticketListFields,
  allowQueryFields,
  ticketListValidators,
  statusValidators,
  assignmentFields,
  assignmentValidators,
  commentValidators,
  paginationQueryKeys,
  paginationValidators,
  userCreateFields,
  userCreateValidators,
  userUpdateFields,
  userUpdateValidators,
  userListKeys,
  userListValidators,
};
