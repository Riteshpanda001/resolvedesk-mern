const express = require('express');
const roles = require('../constants/roles');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const validateRequest = require('../middleware/validateRequest');
const controller = require('../controllers/ticketController');
const validators = require('../validators/ticketValidators');

const router = express.Router();

router.use(authenticate);
router.get(
  '/',
  validators.allowQueryFields(validators.ticketListFields),
  validators.ticketListValidators,
  validateRequest,
  controller.list,
);
router.post(
  '/',
  requireRole(roles.EMPLOYEE, roles.ADMIN),
  validators.fieldKeys(validators.ticketCreateFields),
  validators.ticketCreateValidators,
  validateRequest,
  controller.create,
);
router.get(
  '/:id/comments',
  validators.idValidator,
  validators.allowQueryFields(validators.paginationQueryKeys),
  validators.paginationValidators,
  validateRequest,
  controller.listComments,
);
router.post(
  '/:id/comments',
  validators.idValidator,
  validators.fieldKeys(['body']),
  validators.commentValidators,
  validateRequest,
  controller.addComment,
);
router.get(
  '/:id/activity',
  validators.idValidator,
  validators.allowQueryFields(validators.paginationQueryKeys),
  validators.paginationValidators,
  validateRequest,
  controller.listActivity,
);
router.post(
  '/:id/assign',
  requireRole(roles.ADMIN),
  validators.idValidator,
  validators.fieldKeys(validators.assignmentFields),
  validators.assignmentValidators,
  validateRequest,
  controller.assign,
);
router.patch(
  '/:id/status',
  validators.idValidator,
  validators.fieldKeys(['status', 'resolutionNotes']),
  validators.statusValidators,
  validateRequest,
  controller.changeStatus,
);
router.post('/:id/close', validators.idValidator, validators.emptyBody, validateRequest, controller.close);
router.post('/:id/reopen', validators.idValidator, validators.emptyBody, validateRequest, controller.reopen);
router.patch(
  '/:id',
  validators.idValidator,
  validators.fieldKeys(validators.ticketUpdateFields),
  validators.ticketUpdateValidators,
  validateRequest,
  controller.update,
);
router.get('/:id', validators.idValidator, validateRequest, controller.get);

module.exports = router;
