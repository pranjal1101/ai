import mongoose from 'mongoose';

const leadStatusHistorySchema = new mongoose.Schema(
  {
    previousStatus: {
      type: String,
      required: true,
      trim: true,
    },
    newStatus: {
      type: String,
      required: true,
      trim: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedByName: {
      type: String,
      trim: true,
    },
    changedByRole: {
      type: String,
      trim: true,
    },
    reason: {
      type: String,
      trim: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    _id: false,
  }
);

const leadSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Lead title is required'],
      trim: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company reference is required'],
    },
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contact',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      trim: true,
    },
    estimatedValue: {
      type: Number,
      min: [0, 'Estimated value cannot be negative'],
    },
    notes: {
      type: String,
      trim: true,
    },
    statusHistory: {
      type: [leadStatusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

leadSchema.index({ companyId: 1 });
leadSchema.index({ assignedTo: 1 });
leadSchema.index({ status: 1 });

const Lead = mongoose.model('Lead', leadSchema);

export default Lead;
