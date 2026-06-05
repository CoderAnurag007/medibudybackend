import { User } from '../models/User.js';
import { UserRole } from '../constants/enums.js';

export async function listDistributors({ search } = {}) {
  const filter = { role: UserRole.DISTRIBUTOR, isActive: true };
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const users = await User.find(filter).sort({ name: 1 }).select('name email').lean();
  return users.map((u) => ({
    id: u._id,
    name: u.name,
    email: u.email,
  }));
}
