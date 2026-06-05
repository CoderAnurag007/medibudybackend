import * as userService from '../services/user.service.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listDistributors = asyncHandler(async (req, res) => {
  const items = await userService.listDistributors({ search: req.query.search });
  sendSuccess(res, items);
});
