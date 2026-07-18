import type { Rol } from '../../common/constants/roles.constant';

export interface AuthUser {
  id: string;
  email: string;
  rol: Rol;
}
