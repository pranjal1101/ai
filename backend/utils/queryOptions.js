import { ApiError } from './ApiError.js';

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parsePagination(
  query = {},
  { defaultLimit = 10, maxLimit = 100 } = {}
) {
  const rawPage = query.page;
  const rawLimit = query.limit;

  let page = 1;
  if (rawPage !== undefined && rawPage !== '') {
    const parsedPage = Number(rawPage);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      throw new ApiError(
        400,
        'page must be a positive integer',
        'VALIDATION_ERROR'
      );
    }
    page = parsedPage;
  }

  let limit = defaultLimit;
  if (rawLimit !== undefined && rawLimit !== '') {
    const parsedLimit = Number(rawLimit);
    if (
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > maxLimit
    ) {
      throw new ApiError(
        400,
        `limit must be an integer between 1 and ${maxLimit}`,
        'VALIDATION_ERROR'
      );
    }
    limit = parsedLimit;
  }

  return { page, limit, skip: (page - 1) * limit };
}

export function parseSort(
  query = {},
  allowedFields = [],
  defaultSort = { createdAt: -1 }
) {
  const sortBy = typeof query.sortBy === 'string' ? query.sortBy.trim() : '';
  const sortOrderRaw =
    typeof query.sortOrder === 'string' ? query.sortOrder.trim().toLowerCase() : '';

  if (!sortBy) {
    if (sortOrderRaw && sortOrderRaw !== 'asc' && sortOrderRaw !== 'desc') {
      throw new ApiError(
        400,
        'sortOrder must be asc or desc',
        'VALIDATION_ERROR'
      );
    }
    return defaultSort;
  }

  if (!allowedFields.includes(sortBy)) {
    throw new ApiError(
      400,
      `sortBy must be one of: ${allowedFields.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  if (sortOrderRaw && sortOrderRaw !== 'asc' && sortOrderRaw !== 'desc') {
    throw new ApiError(
      400,
      'sortOrder must be asc or desc',
      'VALIDATION_ERROR'
    );
  }

  return { [sortBy]: sortOrderRaw === 'asc' ? 1 : -1 };
}

export function buildPaginationMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}
