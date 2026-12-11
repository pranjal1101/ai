import {
  assignTask,
  createTask,
  getTaskById,
  listEligibleTaskAssignees,
  listTasks,
  updateTask,
  updateTaskStatus,
} from '../services/taskService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createTaskHandler = asyncHandler(async (req, res) => {
  const task = await createTask(req.user, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task created successfully',
    data: { task },
  });
});

export const listTasksHandler = asyncHandler(async (req, res) => {
  const result = await listTasks(req.user, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Tasks retrieved successfully',
    data: result,
  });
});

export const getTaskByIdHandler = asyncHandler(async (req, res) => {
  const task = await getTaskById(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task retrieved successfully',
    data: { task },
  });
});

export const updateTaskHandler = asyncHandler(async (req, res) => {
  const task = await updateTask(req.user, req.params.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task updated successfully',
    data: { task },
  });
});

export const assignTaskHandler = asyncHandler(async (req, res) => {
  const task = await assignTask(req.user, req.params.id, req.body.assignedTo);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task assigned successfully',
    data: { task },
  });
});

export const updateTaskStatusHandler = asyncHandler(async (req, res) => {
  const task = await updateTaskStatus(req.user, req.params.id, req.body.status);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task status updated successfully',
    data: { task },
  });
});

export const listEligibleTaskAssigneesHandler = asyncHandler(async (req, res) => {
  const assignees = await listEligibleTaskAssignees(req.user);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Eligible task assignees retrieved successfully',
    data: { assignees },
  });
});
