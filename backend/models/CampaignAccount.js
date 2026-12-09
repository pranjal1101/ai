import mongoose from 'mongoose';

const campaignAccountSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: [true, 'Campaign reference is required'],
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company reference is required'],
    },
  },
  {
    timestamps: true,
  }
);

campaignAccountSchema.index({ campaignId: 1, companyId: 1 }, { unique: true });

const CampaignAccount = mongoose.model('CampaignAccount', campaignAccountSchema);

export default CampaignAccount;
