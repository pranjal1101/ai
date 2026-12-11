import { Router } from 'express';
import {
  createContactHandler,
  deleteContactHandler,
  getContactByIdHandler,
  listContactsHandler,
  updateContactHandler,
} from '../controllers/contactController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import {
  validateObjectId,
  validateRequest,
} from '../middleware/validateMiddleware.js';

const router = Router();

const contactBodyValidation = (isCreate) =>
  validateRequest({
    body: {
      firstName: {
        required: isCreate,
        type: 'string',
        minLength: 1,
        maxLength: 80,
      },
      lastName: {
        required: isCreate,
        type: 'string',
        minLength: 1,
        maxLength: 80,
      },
      email: {
        required: isCreate,
        type: 'email',
        maxLength: 254,
      },
      phone: { required: false, type: 'string', maxLength: 40 },
      designation: { required: false, type: 'string', maxLength: 100 },
      companyId: {
        required: isCreate,
        type: 'objectId',
        message: 'companyId must be a valid ObjectId',
      },
    },
  });

router.use(authenticate);

router.get(
  '/',
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  ),
  listContactsHandler
);

router.post(
  '/',
  authorizeRoles('Admin', 'Sales Representative'),
  contactBodyValidation(true),
  createContactHandler
);

router.get(
  '/:id',
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  ),
  validateObjectId('id'),
  getContactByIdHandler
);

router.put(
  '/:id',
  authorizeRoles('Admin', 'Sales Representative'),
  validateObjectId('id'),
  contactBodyValidation(false),
  updateContactHandler
);

router.delete(
  '/:id',
  authorizeRoles('Admin', 'Sales Representative'),
  validateObjectId('id'),
  deleteContactHandler
);

export default router;
