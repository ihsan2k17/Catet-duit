/** Tipe data halaman Kelola User. Bentuknya ngikut src/modules/user/user.service.js */

/** ManageUsers(token) → 1 user */
export interface UserAdmin {
  email: string;
  role: string;
  isActive: boolean;
}

/** Yang dikirim ke ChangeUser(token, email, perubahan) */
export interface PerubahanUser {
  role?: string;
  isActive?: boolean;
}
