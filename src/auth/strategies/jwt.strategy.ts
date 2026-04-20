import { Injectable, UnauthorizedException } from "@nestjs/common"
import { PassportStrategy } from "@nestjs/passport"
import { ExtractJwt, Strategy } from "passport-jwt"
import { ConfigService } from "@nestjs/config"
import { UserService } from "../../user/user.service"
import { UserStatusEnum } from "../../user/enums/user-status.enum"
import { UserEntity } from "../../user/entities/user.entity"
import { JwtPayloadInterface } from "../interfaces/jwt-payload.interface"


/**
 * Guards routes that require a valid, non-expired access token.
 * Extracts the Bearer token from the Authorization header.
 * Performs a DB check to ensure the user still exists and is ACTIVE —
 * this blocks banned/deactivated users even if their token has not yet expired.
 * Returns the full UserEntity (with roles) so req.user is ready for RolesGuard
 * and @CurrentUser() without an additional DB round-trip.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
    constructor(
        config: ConfigService,
        private readonly userService: UserService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        })
    }

    async validate(payload: JwtPayloadInterface): Promise<UserEntity> {
        const user = await this.userService.findByIdWithRoles(payload.sub)
        if (!user || user.status !== UserStatusEnum.ACTIVE) {
            throw new UnauthorizedException("User not found or account is not active")
        }
        return user
    }
}
