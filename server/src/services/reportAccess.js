import { User } from '../models/User.js';

// An administrator can file a report for a committee. Older reports did not
// record the author's role, so resolve those from the original account.
export async function visibleReports(user) {
  const own = { submittedBy: user._id };
  if (user.role === 'admin') return {};
  if (!user.areaId) return { ...own, areaId: null };
  const admins = await User.distinct('_id', { role: 'admin' });
  return {
    $or: [
      { ...own, areaId: { $in: [null, user.areaId] } },
      { areaId: user.areaId, submittedByAdmin: true },
      { areaId: user.areaId, submittedByAdmin: { $exists: false }, submittedBy: { $in: admins } },
    ],
  };
}

export function ownReports(user) {
  return {
    submittedBy: user._id,
    submittedByAdmin: { $ne: true },
    areaId: user.areaId ? { $in: [null, user.areaId] } : null,
  };
}
