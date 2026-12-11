import mongoose from 'mongoose';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import { ApiError } from '../utils/ApiError.js';
import {
  canAccessCompany,
  canAccessContact,
  getAssignedCompanyIds,
} from '../utils/authorizationPolicies.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
  parseSort,
} from '../utils/queryOptions.js';

const ALLOWED_SORT_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'designation',
  'createdAt',
  'updatedAt',
];

const EDITABLE_CONTACT_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'designation',
  'companyId',
];

const PROTECTED_CONTACT_FIELDS = ['_id', 'id', 'createdAt', 'updatedAt'];

function pickEditableContactFields(payload) {
  for (const field of PROTECTED_CONTACT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      throw new ApiError(
        400,
        `Field "${field}" cannot be modified directly`,
        'VALIDATION_ERROR'
      );
    }
  }

  const data = {};
  for (const field of EDITABLE_CONTACT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      data[field] = payload[field];
    }
  }
  return data;
}

async function resolvePermittedCompany(user, companyId) {
  const company = await Company.findById(companyId);
  if (!company) {
    throw new ApiError(404, 'Referenced company not found', 'NOT_FOUND');
  }
  if (company.status === 'Inactive') {
    throw new ApiError(
      400,
      'Cannot associate contacts with an inactive company',
      'VALIDATION_ERROR'
    );
  }

  const allowed = await canAccessCompany(user, company);
  if (!allowed) {
    throw new ApiError(
      403,
      'You do not have permission to associate contacts with this company',
      'FORBIDDEN'
    );
  }

  return company;
}

export async function createContact(user, payload) {
  const data = pickEditableContactFields(payload);
  await resolvePermittedCompany(user, data.companyId);

  const contact = await Contact.create(data);
  await contact.populate('companyId', 'name industry location status');
  return contact;
}

export async function listContacts(user, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query, ALLOWED_SORT_FIELDS, { createdAt: -1 });

  const filter = {};
  if (typeof query.search === 'string' && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ firstName: regex }, { lastName: regex }, { email: regex }];
  }

  let requestedCompanyId = null;
  if (typeof query.companyId === 'string' && query.companyId.trim()) {
    requestedCompanyId = query.companyId.trim();
    if (
      !/^[a-fA-F0-9]{24}$/.test(requestedCompanyId) ||
      !mongoose.isValidObjectId(requestedCompanyId)
    ) {
      throw new ApiError(
        400,
        'companyId must be a valid ObjectId',
        'VALIDATION_ERROR'
      );
    }
    filter.companyId = requestedCompanyId;
  }

  if (user.role === 'Sales Representative') {
    const assignedCompanyIds = await getAssignedCompanyIds(user.id);
    const assignedSet = new Set(assignedCompanyIds.map((id) => String(id)));

    if (requestedCompanyId) {
      if (!assignedSet.has(requestedCompanyId)) {
        return {
          items: [],
          pagination: buildPaginationMeta({ page, limit, total: 0 }),
        };
      }
    } else {
      filter.companyId = { $in: assignedCompanyIds };
    }
  } else if (user.role !== 'Admin') {
    return {
      items: [],
      pagination: buildPaginationMeta({ page, limit, total: 0 }),
    };
  }

  const [items, total] = await Promise.all([
    Contact.find(filter)
      .populate('companyId', 'name industry location status')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Contact.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getContactById(user, contactId) {
  const contact = await Contact.findById(contactId).populate(
    'companyId',
    'name industry location status'
  );
  if (!contact) {
    throw new ApiError(404, 'Contact not found', 'NOT_FOUND');
  }

  const allowed = await canAccessContact(user, contact);
  if (!allowed) {
    throw new ApiError(
      403,
      'You do not have permission to access this contact',
      'FORBIDDEN'
    );
  }

  return contact;
}

export async function updateContact(user, contactId, payload) {
  const contact = await Contact.findById(contactId);
  if (!contact) {
    throw new ApiError(404, 'Contact not found', 'NOT_FOUND');
  }

  const allowed = await canAccessContact(user, contact);
  if (!allowed) {
    throw new ApiError(
      403,
      'You do not have permission to update this contact',
      'FORBIDDEN'
    );
  }

  const updates = pickEditableContactFields(payload);
  const nextCompanyId =
    updates.companyId !== undefined
      ? String(updates.companyId).trim()
      : undefined;

  if (
    nextCompanyId !== undefined &&
    nextCompanyId.toLowerCase() !== String(contact.companyId).toLowerCase()
  ) {
    await resolvePermittedCompany(user, nextCompanyId);

    const linkedLead = await Lead.exists({ contactId: contact._id });
    if (linkedLead) {
      throw new ApiError(
        409,
        'Cannot change contact company while leads reference this contact',
        'CONFLICT'
      );
    }

    updates.companyId = nextCompanyId;
  } else if (nextCompanyId !== undefined) {
    updates.companyId = String(contact.companyId);
  }

  Object.assign(contact, updates);
  await contact.save();
  await contact.populate('companyId', 'name industry location status');
  return contact;
}

export async function deleteContact(user, contactId) {
  const contact = await Contact.findById(contactId);
  if (!contact) {
    throw new ApiError(404, 'Contact not found', 'NOT_FOUND');
  }

  const allowed = await canAccessContact(user, contact);
  if (!allowed) {
    throw new ApiError(
      403,
      'You do not have permission to delete this contact',
      'FORBIDDEN'
    );
  }

  const linkedLead = await Lead.exists({ contactId: contact._id });
  if (linkedLead) {
    throw new ApiError(
      409,
      'Cannot delete contact while leads reference this contact',
      'CONFLICT'
    );
  }

  await Contact.deleteOne({ _id: contact._id });
  return { deletedId: String(contact._id) };
}
