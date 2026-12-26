import { ApiError } from '../utils/ApiError.js';

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(`Access restricted to ${allowedRoles.join(' or ')} accounts.`)
      );
    }
    return next();
  };
}
