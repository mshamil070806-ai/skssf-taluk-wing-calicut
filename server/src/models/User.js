import mongoose from 'mongoose';
import { z } from 'zod';

// Reuse these rules when checking legacy accounts as well as accepting edits.
export const profileSchema = z.object({
  name: z.string({ error: 'Enter your full name.' }).trim().min(2, 'Enter your full name.').max(120)
    .regex(/\p{L}/u, 'Enter a name containing letters.'),
  phone: z.string({ error: 'Enter your phone number.' }).trim().max(30)
    .refine((phone) => {
      const digits = phone.replace(/\D/g, '');
      return /^\+?[\d ().-]+$/.test(phone) && digits.length >= 7 && digits.length <= 15 && /[1-9]/.test(digits);
    }, 'Enter a phone number with 7 to 15 digits.'),
  designation: z.string().trim().max(120).optional(),
});

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'area', 'member'], required: true, index: true },
    areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Area', default: null, index: true },
    phone: { type: String, default: '', trim: true },
    designation: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
    resetTokenHash: { type: String, default: null },
    resetTokenExpires: { type: Date, default: null },
  },
  { timestamps: true }
);

// Existing sessions should never inherit reassigned access or survive a reset.
userSchema.pre('save', function invalidateChangedAccess() {
  if (this.isNew || !this.isModified(['passwordHash', 'role', 'email', 'areaId', 'isActive'])) return;
  this.sessionVersion = (this.sessionVersion || 0) + 1;
  this.resetTokenHash = null;
  this.resetTokenExpires = null;
});

userSchema.virtual('needsProfile').get(function needsProfile() {
  return this.role !== 'admin' && !profileSchema.safeParse(this).success;
});

userSchema.virtual('requiresArea').get(function requiresArea() {
  return this.role === 'area' || (this.role === 'member' && Boolean(this.areaId));
});

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    areaId: this.areaId,
    phone: this.phone,
    designation: this.designation,
    needsProfile: this.needsProfile,
    isActive: this.isActive,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
