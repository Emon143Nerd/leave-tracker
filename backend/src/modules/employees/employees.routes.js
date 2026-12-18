import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import * as controller from './employees.controller.js';

const router = Router();

// Applies to every route below. Declaring it once beats repeating it
// per route, where one omission is a silently public endpoint.
router.use(authenticate);

router.get('/', controller.list);
router.post('/', authorize('MANAGER'), controller.create);
router.patch('/:id', authorize('MANAGER'), controller.update);
router.delete('/:id', authorize('MANAGER'), controller.remove);

export default router;
