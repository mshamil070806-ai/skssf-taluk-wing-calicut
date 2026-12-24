import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    phone: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const areaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    nameMl: { type: String, default: '', trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    committeeType: { type: String, default: 'Area Committee', trim: true },
    tagline: { type: String, default: '', trim: true },
    motto: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    headquarters: { type: String, default: '', trim: true },
    logoColor: { type: String, default: '#0E2436' },
    logoAccent: { type: String, default: '#0D9488' },
    logoUrl: { type: String, default: '' },
    coverImageUrl: { type: String, default: '' },
    coordinatorName: { type: String, required: true, trim: true },
    coordinatorEmail: { type: String, required: true, trim: true, lowercase: true },
    coordinatorPhone: { type: String, default: '', trim: true },
    members: { type: [memberSchema], default: [] },
    annualTargets: {
      activities: { type: Number, default: 24, min: 1 },
      participants: { type: Number, default: 1800, min: 1 },
      targetScore: { type: Number, default: 85, min: 1, max: 100 },
    },
    isActive: { type: Boolean, default: true },
    manualRank: { type: Number, default: null, min: 1 },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Every entry point (registration, committees and accounts) uses the same
// naming rules. Retain stable profile URLs when an existing committee is edited.
areaSchema.statics.checkIdentity = async function checkIdentity({ name, code }, exceptId) {
  const filter = exceptId ? { _id: { $ne: exceptId } } : {};
  if (name && await this.exists({ ...filter, name }).collation({ locale: 'en', strength: 2 })) {
    throw Object.assign(new Error('This committee already exists. Contact the admin to request access.'), { status: 409 });
  }
  if (code && await this.exists({ ...filter, code: code.toUpperCase() })) {
    throw Object.assign(new Error('This committee code is already in use. Choose another code.'), { status: 409 });
  }
};

areaSchema.statics.createCommittee = async function createCommittee(fields) {
  await this.checkIdentity(fields);
  const base = fields.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `committee-${Date.now()}`;
  let slug = base;
  for (let i = 1; await this.exists({ slug }); i++) slug = `${base}-${i}`;
  let code = fields.code?.toUpperCase();
  if (!code) {
    const letters = fields.name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase();
    const prefix = letters.length >= 2 ? letters : 'COM';
    code = prefix;
    for (let i = 1; await this.exists({ code }); i++) code = `${prefix}${i}`;
  }
  return this.create({
    ...fields, slug, code, sortOrder: (await this.countDocuments()) + 1,
  });
};

export const Area = mongoose.model('Area', areaSchema);
