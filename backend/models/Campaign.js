import mongoose from 'mongoose';

const campaignSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Campaign name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    targetIndustry: {
      type: String,
      trim: true,
    },
    targetLocation: {
      type: String,
      trim: true,
    },
    targetCompanySize: {
      type: String,
      trim: true,
    },
    minimumIntentScore: {
      type: Number,
      min: [0, 'Minimum intent score cannot be less than 0'],
      max: [100, 'Minimum intent score cannot exceed 100'],
    },
    startDate: {
      type: Date,
    },
    endDate: {
      type: Date,
    },
    status: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator user reference is required'],
    },
  },
  {
    timestamps: true,
  }
);

campaignSchema.index({ status: 1 });
campaignSchema.index({ createdBy: 1 });

const Campaign = mongoose.model('Campaign', campaignSchema);

export default Campaign;
