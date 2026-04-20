import { SetMetadata } from "@nestjs/common"
import { UserRoleEnum } from "../enums/user-role.enum"


export const ROLES_KEY = "roles"

/**
 * Marks a route as requiring one or more specific roles.
 * Must be used together with RolesGuard (which reads this metadata).
 *
 * Usage:
 *   @Roles(UserRoleEnum.ADMIN)
 *   @UseGuards(JwtAuthGuard, RolesGuard)
 */
export const Roles = (...roles: UserRoleEnum[]) => SetMetadata(ROLES_KEY, roles)
