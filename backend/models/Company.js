import mongoose from 'mongoose';
import { INTENT_CLASSIFICATIONS } from '../utils/crmConstants.js';

export { INTENT_CLASSIFICATIONS };

const companySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
    },
    website: {
      type: String,
      trim: true,
    },
    industry: {
      type: String,
      trim: true,
    },
    location: {
      type: String,
      trim: true,
    },
    employeeCount: {
      type: Number,
      min: [0, 'Employee count cannot be negative'],
    },
    annualRevenue: {
      type: Number,
      min: [0, 'Annual revenue cannot be negative'],
    },
    companySize: {
      type: String,
      trim: true,
    },
    demoKey: {
      type: String,
      trim: true,
      lowercase: true,
      set: (value) =>
        value === null || (typeof value === 'string' && value.trim() === '')
          ? undefined
          : value,
    },
    status: {
      type: String,
      trim: true,
    },
    intentScore: {
      type: Number,
      default: 0,
      min: [0, 'Intent score cannot be less than 0'],
      max: [100, 'Intent score cannot exceed 100'],
    },
    intentClassification: {
      type: String,
      trim: true,
      enum: {
        values: INTENT_CLASSIFICATIONS,
        message: '{VALUE} is not a valid intent classification',
      },
      default: 'Low Intent',
    },
  },
  {
    timestamps: true,
  }
);

companySchema.index({ name: 1 });
companySchema.index({ industry: 1 });
companySchema.index({ location: 1 });
companySchema.index({ intentScore: 1 });
companySchema.index({ status: 1 });
companySchema.index(
  { demoKey: 1 },
  {
    unique: true,
    partialFilterExpression: { demoKey: { $type: 'string' } },
  }
);

const Company = mongoose.model('Company', companySchema);

export default Company;
