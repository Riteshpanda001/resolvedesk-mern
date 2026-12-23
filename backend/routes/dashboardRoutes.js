const express = require('express');
const authenticate = require('../middleware/authenticate');
const controller = require('../controllers/dashboardController');

const router = express.Router();

router.use(authenticate);
router.get('/stats', controller.stats);

module.exports = router;
