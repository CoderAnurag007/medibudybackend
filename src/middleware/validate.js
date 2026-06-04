import { ApiError } from '../utils/ApiError.js';

export const validate = (schema) => (req, _res, next) => {
  const parsed = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!parsed.success) {
    return next(
      ApiError.badRequest('Validation failed', parsed.error.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      }))),
    );
  }

  if (parsed.data.body) req.body = parsed.data.body;
  if (parsed.data.query) req.query = { ...req.query, ...parsed.data.query };
  if (parsed.data.params) req.params = { ...req.params, ...parsed.data.params };
  return next();
};
