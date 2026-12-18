import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import * as controller from './leaves.controller.js';

const router = Router();

router.use(authenticate);

router.post('/', controller.create);
router.get('/', controller.list);

// Must be declared before '/:id'. Express matches routes in order, and
// '/:id' would otherwise capture "summary" as an id and fail with a 400.
router.get('/summary', controller.summary);

router.get('/:id', controller.getOne);
router.patch('/:id', controller.update);      // edit own pending request
router.delete('/:id', controller.withdraw);   // withdraw own pending request

// Deciding is kept apart from editing. PATCH /:id is the owner changing
// their own pending request; PATCH /:id/status is a manager's decision.
// Different people with different rules get different routes, so neither
// endpoint can be used to do the other's job.
router.patch('/:id/status', authorize('MANAGER'), controller.review);

export default router;
