/**
 * Shape attached to `request.user` by the JWT strategies. Every field is
 * present on an authenticated request; optional-looking usages in older code
 * were narrower local copies of this same object.
 */
export interface AuthenticatedUser {
  id: string;
  role: string;
  fullname: string;
  email: string;
}
