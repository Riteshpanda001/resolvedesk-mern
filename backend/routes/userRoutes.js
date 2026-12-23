const express = require('express');
const roles = require('../constants/roles');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const validateRequest = require('../middleware/validateRequest');
const controller = require('../controllers/userController');
const validators = require('../validators/ticketValidators');

const router = express.Router();

router.use(authenticate, requireRole(roles.ADMIN));
router.get(
  '/',
  validators.allowQueryFields(validators.userListKeys),
  validators.userListValidators,
  validateRequest,
  controller.list,
);
router.post(
  '/',
  validators.fieldKeys(validators.userCreateFields),
  validators.userCreateValidators,
  validateRequest,
  controller.create,
);
router.patch(
  '/:id',
  validators.idValidator,
  validators.fieldKeys(validators.userUpdateFields),
  validators.userUpdateValidators,
  validateRequest,
  controller.update,
);
router.get('/:id', validators.idValidator, validateRequest, controller.get);

module.exports = router;
