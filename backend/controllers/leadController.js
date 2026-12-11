import {
  assignLead,
  createLead,
  getLeadById,
  listEligibleAssignees,
  listLeads,
  updateLead,
  updateLeadStatus,
} from '../services/leadService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createLeadHandler = asyncHandler(async (req, res) => {
  const lead = await createLead(req.user, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Lead created successfully',
    data: { lead },
  });
});

export const listLeadsHandler = asyncHandler(async (req, res) => {
  const result = await listLeads(req.user, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Leads retrieved successfully',
    data: result,
  });
});

export const getLeadByIdHandler = asyncHandler(async (req, res) => {
  const lead = await getLeadById(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lead retrieved successfully',
    data: { lead },
  });
});

export const updateLeadHandler = asyncHandler(async (req, res) => {
  const lead = await updateLead(req.user, req.params.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lead updated successfully',
    data: { lead },
  });
});

export const assignLeadHandler = asyncHandler(async (req, res) => {
  const lead = await assignLead(req.user, req.params.id, req.body.assignedTo);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lead assigned successfully',
    data: { lead },
  });
});

export const updateLeadStatusHandler = asyncHandler(async (req, res) => {
  const lead = await updateLeadStatus(req.user, req.params.id, {
    status: req.body.status,
    reason: req.body.reason,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lead status updated successfully',
    data: { lead },
  });
});

export const listEligibleAssigneesHandler = asyncHandler(async (req, res) => {
  const assignees = await listEligibleAssignees(req.user);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Eligible sales representatives retrieved successfully',
    data: { assignees },
  });
});
