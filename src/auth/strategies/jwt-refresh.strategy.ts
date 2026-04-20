import { Injectable, UnauthorizedException } from "@nestjs/common"
import { PassportStrategy } from "@nestjs/passport"
import { ExtractJwt, Strategy } from "passport-jwt"
import { ConfigService } from "@nestjs/config"
import { JwtRefreshPayloadInterface } from "../interfaces/jwt-payload.interface"
import { UserService } from "../../user/user.service"
import { UserStatusEnum } from "../../user/enums/user-status.enum"


/**
 * Guards the /auth/refresh endpoint.
 * Validates the refresh token (signed with a separate secret) and
 * checks that the user still exists and is active before issuing new tokens.
 * The token is expected as a Bearer token in the Authorization header.
 */
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, "jwt-refresh") {
    constructor(
        config: ConfigService,
        private userService: UserService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: config.getOrThrow<string>("JWT_REFRESH_SECRET"),
        })
    }

    async validate(payload: JwtRefreshPayloadInterface): Promise<JwtRefreshPayloadInterface> {
        // Ensure the token is actually a refresh token and not a reused access token
        if (!payload.refresh) {
            throw new UnauthorizedException("Not a refresh token")
        }
        // Ensure the user still exists and is still allowed to authenticate
        const user = await this.userService.findById(payload.sub)
        if (!user || user.status !== UserStatusEnum.ACTIVE) {
            throw new UnauthorizedException("User not found or account is not active")
        }
        return payload
    }
}
