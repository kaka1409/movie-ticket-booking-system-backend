/**
 * Shape attached to `request.user` by the JWT strategies. Every field is
 * present on an authenticated request.
 */
export interface AuthenticatedUser {
  id: string;
  role: string;
  fullname: string;
  email: string;
}
