// nestjs
import { Injectable, NotFoundException } from "@nestjs/common"
import { JwtService } from "@nestjs/jwt"
import { ConfigService } from "@nestjs/config"

// 3rd party
import ms from "ms"
import type { StringValue } from "ms"

// local
import { UserService } from "./user.service"
import { JwtPayloadInterface, JwtRefreshPayloadInterface } from "../auth/interfaces/jwt-payload.interface"
import { LoginSuccessResponseInterface } from "../auth/interfaces/login-success-response.interface"


@Injectable()
export class LoginSuccessService {
    constructor(
        private readonly userService: UserService,
        private readonly jwtService: JwtService,
        private readonly config: ConfigService,
    ) { }

    /**
     * Loads the user with roles, issues a fresh access+refresh token pair, and
     * returns the unified login-success payload used by all authenticated success paths:
     * login, activate-account, and token refresh.
     */
    async buildResponse(userId: string): Promise<LoginSuccessResponseInterface> {
        const user = await this.userService.findByIdWithRoles(userId)
        if (!user) {
            throw new NotFoundException("User not found.")
        }

        const payload: JwtPayloadInterface = { sub: user.id, email: user.email }

        const accessExpiresIn = this.config.getOrThrow<string>("JWT_ACCESS_EXPIRES_IN")
        const refreshExpiresIn = this.config.getOrThrow<string>("JWT_REFRESH_EXPIRES_IN")

        const accessToken = this.jwtService.sign(payload, {
            secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
            expiresIn: accessExpiresIn as StringValue,
        })

        const refreshPayload: JwtRefreshPayloadInterface = { ...payload, refresh: true }
        const refreshToken = this.jwtService.sign(refreshPayload, {
            secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
            expiresIn: refreshExpiresIn as StringValue,
        })

        return {
            accessToken,
            accessTokenExpiresIn: ms(accessExpiresIn as StringValue) / 1000,
            refreshToken,
            refreshTokenExpiresIn: ms(refreshExpiresIn as StringValue) / 1000,
            userInfo: {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                emailVerified: user.emailVerified,
                roles: user.roleValues,
                status: user.status,
                lastLogin: user.lastLogin,
                joinedAt: user.joinedAt,
            },
        }
    }
}
