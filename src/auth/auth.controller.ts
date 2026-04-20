// nestjs
import { Controller, Body, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common"
import { AuthGuard } from "@nestjs/passport"
import { Throttle } from "@nestjs/throttler"

// local
import { AuthService } from "./auth.service"
import { RegisterDto } from "./dto/register.dto"
import { ActivateAccountDto } from "./dto/activate-account.dto"
import { ResendVerificationCodeDto } from "./dto/resend-verification-code.dto"
import { ForgotPasswordDto } from "./dto/forgot-password.dto"
import { ResetPasswordDto } from "./dto/reset-password.dto"
import { RegisterResponseInterface } from "./interfaces/register-response.interface"
import { LoginSuccessResponseInterface } from "./interfaces/login-success-response.interface"
import type { JwtRefreshPayloadInterface } from "./interfaces/jwt-payload.interface"
import { LocalAuthGuard } from "./guards/local-auth.guard"
import { CurrentUser } from "./decorators/current-user.decorator"
import { UserEntity } from "../user/entities/user.entity"


// Stricter limits for auth endpoints: 5 attempts per minute
@Throttle({ default: { ttl: 60000, limit: 5 } })
@Controller("auth")
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @Post("register")
    register(@Body() dto: RegisterDto): Promise<RegisterResponseInterface> {
        return this.authService.register(dto)
    }

    @UseGuards(LocalAuthGuard)
    @Post("login")
    @HttpCode(HttpStatus.OK)
    login(@CurrentUser() user: UserEntity): Promise<LoginSuccessResponseInterface> {
        return this.authService.login(user)
    }

    /**
     * POST /auth/refresh
     * Authorization: Bearer <refreshToken>
     * Returns: { accessToken, refreshToken, userInfo } (rotated pair with up-to-date userInfo)
     *
     * JwtRefreshStrategy validates the refresh token and attaches payload to req.user.
     */
    @UseGuards(AuthGuard("jwt-refresh"))
    @Post("refresh")
    @HttpCode(HttpStatus.OK)
    refresh(@CurrentUser() payload: JwtRefreshPayloadInterface): Promise<LoginSuccessResponseInterface> {
        return this.authService.refresh(payload)
    }

    @Post("activate-account")
    @HttpCode(HttpStatus.OK)
    activateAccount(@Body() dto: ActivateAccountDto): Promise<LoginSuccessResponseInterface> {
        return this.authService.activateAccount(dto)
    }

    /**
     * POST /auth/verification-code/resend
     * Body: { email, type }
     * Deletes the previous code for that user+type and issues a fresh one.
     */
    @Post("verification-code/resend")
    @HttpCode(HttpStatus.OK)
    resendVerificationCode(@Body() dto: ResendVerificationCodeDto): Promise<void> {
        return this.authService.resendVerificationCode(dto)
    }

    /**
     * POST /auth/forgot-password
     * Body: { email }
     * Always returns 204 — does not reveal whether the email is registered.
     */
    @Post("forgot-password")
    @HttpCode(HttpStatus.NO_CONTENT)
    forgotPassword(@Body() dto: ForgotPasswordDto): Promise<void> {
        return this.authService.forgotPassword(dto)
    }

    /**
     * POST /auth/reset-password
     * Body: { email, code, newPassword }
     * Returns 204 — user must log in manually after a successful password reset.
     */
    @Post("reset-password")
    @HttpCode(HttpStatus.NO_CONTENT)
    resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
        return this.authService.resetPassword(dto)
    }
}
