// nestjs
import {
    Body,
    ConflictException,
    Controller,
    Delete,
    ForbiddenException,
    Get,
    HttpCode,
    HttpStatus,
    NotFoundException,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    UseGuards,
} from "@nestjs/common"

// 3rd party
import * as bcrypt from "bcrypt"

// local
import { UserService } from "./user.service"
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard"
import { RolesGuard } from "./guards/roles.guard"
import { Roles } from "./decorators/roles.decorator"
import { CurrentUser } from "../auth/decorators/current-user.decorator"
import { UserEntity } from "./entities/user.entity"
import { UserRoleEnum } from "./enums/user-role.enum"
import { UserStatusEnum } from "./enums/user-status.enum"
import { UpdateProfileDto } from "./dto/update-profile.dto"
import { AdminCreateUserDto } from "./dto/admin-create-user.dto"
import { AdminUpdateUserDto } from "./dto/admin-update-user.dto"
import type { UserInfoInterface } from "./interfaces/user-info.interface"


@UseGuards(JwtAuthGuard)
@Controller("users")
export class UserController {
    constructor(private readonly userService: UserService) {}

    private toUserInfo(user: UserEntity): UserInfoInterface {
        return {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            emailVerified: user.emailVerified,
            roles: user.roleValues,
            status: user.status,
            lastLogin: user.lastLogin,
            joinedAt: user.joinedAt,
        }
    }

    // ── Self-service ─────────────────────────────────────────────────────────

    /**
     * GET /users/me
     * Returns the authenticated user's profile.
     * JwtStrategy already loaded the entity with roles — no extra DB call.
     */
    @Get("me")
    getProfile(@CurrentUser() user: UserEntity): UserInfoInterface {
        return this.toUserInfo(user)
    }

    /**
     * PATCH /users/me
     * Body: { firstName?, lastName? }
     * Updates the authenticated user's own profile fields.
     */
    @Patch("me")
    async updateProfile(
        @CurrentUser() user: UserEntity,
        @Body() dto: UpdateProfileDto,
    ): Promise<UserInfoInterface> {
        await this.userService.updateProfile(user.id, dto)
        const updated = await this.userService.findByIdWithRoles(user.id)
        return this.toUserInfo(updated!)
    }

    /**
     * DELETE /users/me
     * Deactivates (does not delete) the authenticated user's own account.
     * Sets status to INACTIVE — the user can no longer log in.
     */
    @Delete("me")
    @HttpCode(HttpStatus.NO_CONTENT)
    async deactivateOwnAccount(@CurrentUser() user: UserEntity): Promise<void> {
        if (user.status !== UserStatusEnum.ACTIVE) {
            throw new ForbiddenException("Account is not active.")
        }
        await this.userService.deactivateById(user.id)
    }

    // ── Admin ─────────────────────────────────────────────────────────────────

    /**
     * GET /users
     * Returns all users with their roles.
     * Restricted to ADMIN role.
     * NOTE: no pagination yet — add when user volume warrants it.
     */
    @Get()
    @UseGuards(RolesGuard)
    @Roles(UserRoleEnum.ADMIN)
    async getAllUsers(): Promise<UserInfoInterface[]> {
        const users = await this.userService.findAllWithRoles()
        return users.map((u) => this.toUserInfo(u))
    }

    /**
     * GET /users/:id
     * Returns a single user by UUID.
     * Restricted to ADMIN role.
     */
    @Get(":id")
    @UseGuards(RolesGuard)
    @Roles(UserRoleEnum.ADMIN)
    async adminGetUser(@Param("id", ParseUUIDPipe) id: string): Promise<UserInfoInterface> {
        const user = await this.userService.findByIdWithRoles(id)
        if (!user) {
            throw new NotFoundException("User not found.")
        }
        return this.toUserInfo(user)
    }

    /**
     * POST /users
     * Body: { email, password, firstName?, lastName?, roles }
     * Admin creates a new user with the given roles. Account is immediately ACTIVE.
     */
    @Post()
    @UseGuards(RolesGuard)
    @Roles(UserRoleEnum.ADMIN)
    async adminCreateUser(@Body() dto: AdminCreateUserDto): Promise<UserInfoInterface> {
        const existing = await this.userService.findByEmail(dto.email)
        if (existing) {
            throw new ConflictException("This email has already been registered.")
        }

        const passwordHash = await bcrypt.hash(dto.password, 12)
        const user = await this.userService.createWithRoles(
            { email: dto.email, passwordHash, firstName: dto.firstName, lastName: dto.lastName },
            dto.roles,
        )

        // Admin-created accounts skip email verification — activate immediately.
        await this.userService.activateUser(user.id)

        const fresh = await this.userService.findByIdWithRoles(user.id)
        return this.toUserInfo(fresh!)
    }

    /**
     * PATCH /users/:id
     * Body: { firstName?, lastName?, status?, roles? }
     * Admin updates any user's profile, status, or roles.
     */
    @Patch(":id")
    @UseGuards(RolesGuard)
    @Roles(UserRoleEnum.ADMIN)
    async adminUpdateUser(
        @Param("id", ParseUUIDPipe) id: string,
        @Body() dto: AdminUpdateUserDto,
    ): Promise<UserInfoInterface> {
        const existing = await this.userService.findById(id)
        if (!existing) {
            throw new NotFoundException("User not found.")
        }

        const { roles, ...profileData } = dto
        await this.userService.adminUpdateUser(id, { ...profileData, roles })

        const updated = await this.userService.findByIdWithRoles(id)
        return this.toUserInfo(updated!)
    }

    /**
     * DELETE /users/:id
     * Hard-deletes any user. Irreversible.
     * Restricted to ADMIN role.
     */
    @Delete(":id")
    @UseGuards(RolesGuard)
    @Roles(UserRoleEnum.ADMIN)
    @HttpCode(HttpStatus.NO_CONTENT)
    async adminDeleteUser(@Param("id", ParseUUIDPipe) id: string): Promise<void> {
        const existing = await this.userService.findById(id)
        if (!existing) {
            throw new NotFoundException("User not found.")
        }
        await this.userService.deleteById(id)
    }
}
