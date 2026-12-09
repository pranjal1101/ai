import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company reference is required'],
    },
    visitorId: {
      type: String,
      required: [true, 'Visitor ID is required'],
      trim: true,
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      trim: true,
    },
    page: {
      type: String,
      trim: true,
    },
    sessionId: {
      type: String,
      trim: true,
    },
    eventMetadata: {
      type: mongoose.Schema.Types.Mixed,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      set: (value) =>
        typeof value === 'string' && value.trim() === '' ? undefined : value,
    },
  },
  {
    timestamps: true,
  }
);

activitySchema.index({ companyId: 1, timestamp: -1 });
activitySchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

const Activity = mongoose.model('Activity', activitySchema);

export default Activity;
