import { Injectable } from "@nestjs/common"
import { AuthGuard } from "@nestjs/passport"


/**
 * Thin wrapper around passport's "jwt" strategy.
 * Use this on any route that requires an authenticated user.
 * The validated UserEntity is attached to req.user by JwtStrategy.validate().
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}
