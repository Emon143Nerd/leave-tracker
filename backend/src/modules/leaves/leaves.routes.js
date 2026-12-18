import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import * as controller from './leaves.controller.js';

const router = Router();

router.use(authenticate);

router.post('/', controller.create);
router.get('/', controller.list);
router.get('/:id', controller.getOne);

// The status is a sub-resource of the request, which is why the route
// is /:id/status and the verb is PATCH: one field changes, not the whole
// record. A plain PATCH /:id would imply the body can edit anything.
router.patch('/:id/status', authorize('MANAGER'), controller.review);

export default router;
