import {
  archiveCompany,
  createCompany,
  getCompanyById,
  listCompanies,
  updateCompany,
} from '../services/companyService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createCompanyHandler = asyncHandler(async (req, res) => {
  const company = await createCompany(req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Company created successfully',
    data: { company },
  });
});

export const listCompaniesHandler = asyncHandler(async (req, res) => {
  const result = await listCompanies(req.user, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Companies retrieved successfully',
    data: result,
  });
});

export const getCompanyByIdHandler = asyncHandler(async (req, res) => {
  const company = await getCompanyById(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Company retrieved successfully',
    data: { company },
  });
});

export const updateCompanyHandler = asyncHandler(async (req, res) => {
  const company = await updateCompany(req.user, req.params.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Company updated successfully',
    data: { company },
  });
});

export const archiveCompanyHandler = asyncHandler(async (req, res) => {
  const company = await archiveCompany(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Company archived successfully',
    data: { company },
  });
});
