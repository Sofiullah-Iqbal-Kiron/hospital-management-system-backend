import { Test, TestingModule } from "@nestjs/testing"
import { ConflictException, ForbiddenException, NotFoundException, UnauthorizedException } from "@nestjs/common"
import { JwtService } from "@nestjs/jwt"
import { ConfigService } from "@nestjs/config"
import { AuthService } from "./auth.service"
import { UserService } from "../user/user.service"
import { UserEntity } from "../user/entities/user.entity"
import { UserStatusEnum } from "../user/enums/user-status.enum"
import { UserRoleEnum } from "../user/enums/user-role.enum"


jest.mock("bcrypt", () => ({
    compare: jest.fn(),
    hash: jest.fn().mockResolvedValue("hashed-password"),
}))

import * as bcrypt from "bcrypt"


const mockUser = (): UserEntity => {
    const u = new UserEntity()
    u.id = "uuid-1"
    u.email = "test@example.com"
    u.passwordHash = "$2b$12$hashedpassword"
    u.status = UserStatusEnum.ACTIVE
    u.roles = []
    return u
}

const mockUserService = {
    findByEmail: jest.fn(),
    findById: jest.fn(),
    updateLastLogin: jest.fn(),
    createWithRoles: jest.fn(),
}

const mockJwtService = {
    sign: jest.fn().mockReturnValue("signed-token"),
}

const mockConfigService = {
    getOrThrow: jest.fn().mockImplementation((key: string) => {
        if (key === "JWT_ACCESS_EXPIRES_IN" || key === "JWT_REFRESH_EXPIRES_IN") return "15m"
        return "test-secret"
    }),
}

describe("AuthService", () => {
    let service: AuthService

    beforeEach(async () => {
        jest.clearAllMocks()

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AuthService,
                { provide: UserService, useValue: mockUserService },
                { provide: JwtService, useValue: mockJwtService },
                { provide: ConfigService, useValue: mockConfigService },
            ],
        }).compile()

        service = module.get<AuthService>(AuthService)
    })

    it("should be defined", () => {
        expect(service).toBeDefined()
    })

    describe("validateUser", () => {
        it("should return the user (without passwordHash) when credentials are valid", async () => {
            const user = mockUser()
            mockUserService.findByEmail.mockResolvedValue(user)
            ;(bcrypt.compare as jest.Mock).mockResolvedValue(true)

            const result = await service.validateUser("test@example.com", "password")

            expect(result).toBe(user)
            expect(result.passwordHash).toBeNull()
        })

        it("should throw NotFoundException when no user account exists for the given email", async () => {
            mockUserService.findByEmail.mockResolvedValue(null)

            await expect(
                service.validateUser("missing@example.com", "password"),
            ).rejects.toThrow(NotFoundException)
        })

        it("should throw ForbiddenException when the account has no password hash (OAuth-only account)", async () => {
            const user = mockUser()
            user.passwordHash = null
            mockUserService.findByEmail.mockResolvedValue(user)

            await expect(
                service.validateUser("test@example.com", "password"),
            ).rejects.toThrow(ForbiddenException)
        })

        it("should throw ForbiddenException when the account is PENDING", async () => {
            const user = mockUser()
            user.status = UserStatusEnum.PENDING
            mockUserService.findByEmail.mockResolvedValue(user)

            await expect(
                service.validateUser("test@example.com", "password"),
            ).rejects.toThrow(ForbiddenException)
        })

        it("should throw ForbiddenException when the account is INACTIVE", async () => {
            const user = mockUser()
            user.status = UserStatusEnum.INACTIVE
            mockUserService.findByEmail.mockResolvedValue(user)

            await expect(
                service.validateUser("test@example.com", "password"),
            ).rejects.toThrow(ForbiddenException)
        })

        it("should throw ForbiddenException when the account is BANNED", async () => {
            const user = mockUser()
            user.status = UserStatusEnum.BANNED
            mockUserService.findByEmail.mockResolvedValue(user)

            await expect(
                service.validateUser("test@example.com", "password"),
            ).rejects.toThrow(ForbiddenException)
        })

        it("should throw UnauthorizedException when the password does not match", async () => {
            const user = mockUser()
            mockUserService.findByEmail.mockResolvedValue(user)
            ;(bcrypt.compare as jest.Mock).mockResolvedValue(false)

            await expect(
                service.validateUser("test@example.com", "wrong"),
            ).rejects.toThrow(UnauthorizedException)
        })
    })

    describe("login", () => {
        it("should return tokens and their expiry durations in seconds", () => {
            const user = mockUser()
            mockUserService.updateLastLogin.mockResolvedValue(undefined)

            const result = service.login(user)

            expect(result).toHaveProperty("accessToken")
            expect(result).toHaveProperty("accessTokenExpiresIn", 900)
            expect(result).toHaveProperty("refreshToken")
            expect(result).toHaveProperty("refreshTokenExpiresIn", 900)
            expect(mockJwtService.sign).toHaveBeenCalledTimes(2)
        })
    })

    describe("refresh", () => {
        it("should return a new accessToken and refreshToken", () => {
            const result = service.refresh({ sub: "uuid-1", email: "test@example.com", refresh: true })

            expect(result).toHaveProperty("accessToken")
            expect(result).toHaveProperty("refreshToken")
            expect(mockJwtService.sign).toHaveBeenCalledTimes(2)
        })
    })

    describe("register", () => {
        it("should create and return a new user", async () => {
            const user = mockUser()
            user.status = UserStatusEnum.PENDING
            mockUserService.findByEmail.mockResolvedValue(null)
            mockUserService.createWithRoles.mockResolvedValue(user)

            const result = await service.register({
                email: "test@example.com",
                password: "password123",
            })

            expect(mockUserService.createWithRoles).toHaveBeenCalledWith(
                expect.objectContaining({ email: "test@example.com" }),
                [UserRoleEnum.PATIENT],
            )
            expect(result).toEqual({ id: user.id, email: user.email, status: user.status })
        })

        it("should throw ConflictException when email is already registered", async () => {
            mockUserService.findByEmail.mockResolvedValue(mockUser())

            await expect(
                service.register({ email: "test@example.com", password: "password123" }),
            ).rejects.toThrow(ConflictException)
        })
    })
})
