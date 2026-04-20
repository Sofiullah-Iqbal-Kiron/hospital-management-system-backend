import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { UserEntity } from "../entities/user.entity"
import { UserRoleEnum } from "../enums/user-role.enum"
import { ROLES_KEY } from "../decorators/roles.decorator"


/**
 * Checks that req.user holds at least one of the roles required by @Roles().
 * Must run after JwtAuthGuard (which populates req.user with the full UserEntity).
 * Returns false (→ 403) when the user lacks the required role.
 */
@Injectable()
export class RolesGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) {}

    canActivate(context: ExecutionContext): boolean {
        const requiredRoles = this.reflector.getAllAndOverride<UserRoleEnum[]>(ROLES_KEY, [
            context.getHandler(),
            context.getClass(),
        ])

        if (!requiredRoles || requiredRoles.length === 0) {
            return true
        }

        const request = context.switchToHttp().getRequest<{ user: UserEntity }>()
        return requiredRoles.some((role) => request.user.roleValues.includes(role))
    }
}
