import {
  createContact,
  deleteContact,
  getContactById,
  listContacts,
  updateContact,
} from '../services/contactService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createContactHandler = asyncHandler(async (req, res) => {
  const contact = await createContact(req.user, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Contact created successfully',
    data: { contact },
  });
});

export const listContactsHandler = asyncHandler(async (req, res) => {
  const result = await listContacts(req.user, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contacts retrieved successfully',
    data: result,
  });
});

export const getContactByIdHandler = asyncHandler(async (req, res) => {
  const contact = await getContactById(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contact retrieved successfully',
    data: { contact },
  });
});

export const updateContactHandler = asyncHandler(async (req, res) => {
  const contact = await updateContact(req.user, req.params.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contact updated successfully',
    data: { contact },
  });
});

export const deleteContactHandler = asyncHandler(async (req, res) => {
  const result = await deleteContact(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contact deleted successfully',
    data: result,
  });
});
