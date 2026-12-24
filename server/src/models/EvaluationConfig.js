import mongoose from 'mongoose';
import { DEFAULT_EVALUATION_CRITERIA, getMonthKey } from '../config/constants.js';

const criterionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    labelMl: { type: String, default: '' },
    maxPoints: { type: Number, required: true, min: 1, max: 100 },
    description: { type: String, default: '' },
  },
  { _id: false }
);

const evaluationConfigSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, unique: true, default: 'primary' },
    districtName: { type: String, default: 'SKSSF TALUK WING CALICUT' },
    districtNameMl: { type: String, default: 'SKSSF താലൂക്ക് വിംഗ് കാലിക്കറ്റ്' },
    siteLogoUrl: { type: String, default: '/images/logo.jpg' },
    currentCycleMonth: { type: String, default: () => getMonthKey(new Date()) },
    annualCalcMode: {
      type: String,
      enum: ['monthly_average', 'weighted_quarterly'],
      default: 'monthly_average',
    },
    quarterlyWeights: {
      type: [Number],
      default: [20, 25, 25, 30], // Sums to 100%
    },
    submissionDeadlineDay: { type: Number, default: 28, min: 1, max: 31 },
    criteria: { type: [criterionSchema], default: DEFAULT_EVALUATION_CRITERIA },
    excellenceAward: {
      areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Area', default: null },
      title: { type: String, default: 'Area Excellence Award' },
      period: { type: String, default: () => `${new Date().getUTCFullYear()} Cycle` },
      citation: { type: String, default: '' },
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const EvaluationConfig = mongoose.model('EvaluationConfig', evaluationConfigSchema);
