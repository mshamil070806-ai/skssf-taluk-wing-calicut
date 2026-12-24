import mongoose from 'mongoose';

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

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    areaId: this.areaId,
    phone: this.phone,
    designation: this.designation,
    isActive: this.isActive,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
