// nestjs
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common"

// 3rd party
import * as bcrypt from "bcrypt"
import { QueryFailedError } from "typeorm"

// local
import { UserService } from "../user/user.service"
import { LoginSuccessService } from "../user/login-success.service"
import { UserStatusEnum } from "../user/enums/user-status.enum"
import { UserRoleEnum } from "../user/enums/user-role.enum"
import { JwtRefreshPayloadInterface } from "./interfaces/jwt-payload.interface"
import { LoginSuccessResponseInterface } from "./interfaces/login-success-response.interface"
import { RegisterResponseInterface } from "./interfaces/register-response.interface"
import { UserEntity } from "../user/entities/user.entity"
import { RegisterDto } from "./dto/register.dto"
import { ActivateAccountDto } from "./dto/activate-account.dto"
import { ResendVerificationCodeDto } from "./dto/resend-verification-code.dto"
import { ForgotPasswordDto } from "./dto/forgot-password.dto"
import { ResetPasswordDto } from "./dto/reset-password.dto"
import { VerificationCodeService } from "./verification-code.service"
import { NotificationService } from "./notification.service"
import { VerificationCodeTypeEnum } from "./enums/verification-code-type.enum"


@Injectable()
export class AuthService {
    constructor(
        private readonly userService: UserService,
        private readonly loginSuccessService: LoginSuccessService,
        private readonly verificationCodeService: VerificationCodeService,
        private readonly notificationService: NotificationService,
    ) { }

    async validateUser(email: string, password: string): Promise<UserEntity> {
        const user = await this.userService.findByEmail(email)

        if (!user) {
            throw new UnauthorizedException("Invalid credentials.")
        }

        if (user.passwordHash === null) {
            throw new ForbiddenException("Password-based authentication is not available for this account.")
        }

        switch (user.status) {
            case UserStatusEnum.ACTIVE:
                break
            case UserStatusEnum.PENDING:
                throw new ForbiddenException("Account activation pending. Please activate your account via email before signing in.")
            case UserStatusEnum.INACTIVE:
                throw new ForbiddenException("This account has been deactivated. Please contact support.")
            case UserStatusEnum.BANNED:
                throw new ForbiddenException("This account has been banned. Please contact support.")
            default:
                throw new ForbiddenException("This account is not authorized to sign in.")
        }

        if (!await bcrypt.compare(password, user.passwordHash)) {
            throw new UnauthorizedException("Invalid credentials.")
        }

        // Strip the hash before the entity reaches the controller layer.
        user.passwordHash = null

        return user
    }

    login(user: UserEntity): Promise<LoginSuccessResponseInterface> {
        // Update lastLogin asynchronously — fire and forget, does not block the response.
        void this.userService.updateLastLogin(user.id)
        return this.loginSuccessService.buildResponse(user.id)
    }

    refresh(payload: JwtRefreshPayloadInterface): Promise<LoginSuccessResponseInterface> {
        // Loads latest user+roles and issues a fresh token pair
        return this.loginSuccessService.buildResponse(payload.sub)
    }

    // Public registration — creates a PATIENT account with PENDING status.
    // Sends an account activation code to the user's email (placeholder: logs to terminal).
    async register(dto: RegisterDto): Promise<RegisterResponseInterface> {
        // Fast pre-check for the common case — avoids the expensive bcrypt.hash on
        // known duplicates. A concurrent request with the same email can still slip
        // through this check, so the insert is also guarded below.
        const existing = await this.userService.findByEmail(dto.email)
        if (existing) {
            throw new ConflictException("This email has already been registered.")
        }

        const passwordHash = await bcrypt.hash(dto.password, 12)

        // TOCTOU race condition:
        // Two simultaneous requests with the same email can both pass findByEmail above,
        // then race to insert. The loser hits MySQL's unique constraint and TypeORM throws
        // a QueryFailedError (ER_DUP_ENTRY) which, if uncaught, becomes a 500. We catch
        // it here and convert it to the correct 409 ConflictException.
        let user: UserEntity
        try {
            user = await this.userService.createWithRoles(
                {
                    email: dto.email,
                    passwordHash,
                    firstName: dto.firstName ?? null,
                    lastName: dto.lastName ?? null,
                },
                [UserRoleEnum.PATIENT],
            )
        } catch (err) {
            if (err instanceof QueryFailedError && (err as NodeJS.ErrnoException).code === "ER_DUP_ENTRY") {
                throw new ConflictException("This email has already been registered.")
            }
            throw err
        }

        // Orphaned user on code creation failure:
        // If createCode() fails after the user is already persisted, the account is
        // permanently stuck: status is PENDING (blocks login), no code exists (blocks
        // activation), and the email is taken (blocks re-registration). We clean up by
        // deleting the user so the registration can be retried cleanly.
        // TODO: replace with a proper database transaction wrapping both operations.
        try {
            const code = await this.verificationCodeService.createCode(user.id, VerificationCodeTypeEnum.ACCOUNT_ACTIVATION)
            // NOTE: sendVerificationCode is currently synchronous (console.log placeholder).
            // When real async email delivery is implemented, add `await` here.
            this.notificationService.sendVerificationCode(user.email, code, VerificationCodeTypeEnum.ACCOUNT_ACTIVATION)
        } catch (err) {
            await this.userService.deleteById(user.id)
            throw err
        }

        return { id: user.id, email: user.email, status: user.status }
    }

    /**
     * Verifies the 6-digit activation code and activates the account.
     * Returns full login-success payload (tokens + userInfo) so the client is
     * automatically authenticated immediately after activation.
     */
    async activateAccount(dto: ActivateAccountDto): Promise<LoginSuccessResponseInterface> {
        const user = await this.verificationCodeService.verifyCode(
            dto.email,
            dto.code,
            VerificationCodeTypeEnum.ACCOUNT_ACTIVATION,
        )

        if (user.status !== UserStatusEnum.PENDING) {
            throw new BadRequestException("Account is already active.")
        }

        await this.userService.activateUser(user.id)

        // Fire-and-forget — identical to login(); keeps lastLogin current.
        void this.userService.updateLastLogin(user.id)

        return this.loginSuccessService.buildResponse(user.id)
    }

    /**
     * Resends a verification code of the requested type to the user's email.
     * For ACCOUNT_ACTIVATION: user must still be PENDING.
     */
    async resendVerificationCode(dto: ResendVerificationCodeDto): Promise<void> {
        const user = await this.userService.findByEmail(dto.email)
        if (!user) {
            throw new NotFoundException("No user account found with the provided email.")
        }

        if (dto.type === VerificationCodeTypeEnum.ACCOUNT_ACTIVATION && user.status !== UserStatusEnum.PENDING) {
            throw new BadRequestException("Account is already active.")
        }

        const code = await this.verificationCodeService.createCode(user.id, dto.type)
        this.notificationService.sendVerificationCode(user.email, code, dto.type)
    }

    /**
     * Initiates a password reset flow.
     * Always returns void even for unknown emails — prevents email enumeration.
     */
    async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
        const user = await this.userService.findByEmail(dto.email)
        if (!user) {
            // Silently succeed — OWASP: do not reveal whether the email exists.
            return
        }

        const code = await this.verificationCodeService.createCode(user.id, VerificationCodeTypeEnum.PASSWORD_RESET)
        this.notificationService.sendVerificationCode(user.email, code, VerificationCodeTypeEnum.PASSWORD_RESET)
    }

    /**
     * Completes the password reset flow.
     * Returns void — the user must log in manually after resetting their password.
     */
    async resetPassword(dto: ResetPasswordDto): Promise<void> {
        const user = await this.verificationCodeService.verifyCode(
            dto.email,
            dto.code,
            VerificationCodeTypeEnum.PASSWORD_RESET,
        )

        const passwordHash = await bcrypt.hash(dto.newPassword, 12)
        await this.userService.updatePassword(user.id, passwordHash)
    }
}
