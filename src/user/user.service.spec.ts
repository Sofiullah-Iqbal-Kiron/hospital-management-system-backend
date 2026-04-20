import { Test, TestingModule } from "@nestjs/testing"
import { getRepositoryToken } from "@nestjs/typeorm"
import { UserService } from "./user.service"
import { UserEntity } from "./entities/user.entity"
import { UserRoleEntryEntity } from "./entities/user-role.entity"
import { UserRoleEnum } from "./enums/user-role.enum"
import { UserStatusEnum } from "./enums/user-status.enum"


const mockUser = (): UserEntity => {
    const u = new UserEntity()
    u.id = "uuid-1"
    u.email = "test@example.com"
    u.passwordHash = "hashed"
    u.status = UserStatusEnum.ACTIVE
    u.roles = []
    return u
}

const mockUserRepository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
}

describe("UserService", () => {
    let service: UserService

    beforeEach(async () => {
        jest.clearAllMocks()

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                UserService,
                {
                    provide: getRepositoryToken(UserEntity),
                    useValue: mockUserRepository,
                },
            ],
        }).compile()

        service = module.get<UserService>(UserService)
    })

    it("should be defined", () => {
        expect(service).toBeDefined()
    })

    describe("findByEmail", () => {
        it("should return a user when found", async () => {
            const user = mockUser()
            mockUserRepository.findOne.mockResolvedValue(user)

            const result = await service.findByEmail("test@example.com")

            expect(mockUserRepository.findOne).toHaveBeenCalledWith({ where: { email: "test@example.com" } })
            expect(result).toBe(user)
        })

        it("should return null when not found", async () => {
            mockUserRepository.findOne.mockResolvedValue(null)

            const result = await service.findByEmail("missing@example.com")

            expect(result).toBeNull()
        })
    })

    describe("findById", () => {
        it("should return a user when found", async () => {
            const user = mockUser()
            mockUserRepository.findOne.mockResolvedValue(user)

            const result = await service.findById("uuid-1")

            expect(mockUserRepository.findOne).toHaveBeenCalledWith({ where: { id: "uuid-1" } })
            expect(result).toBe(user)
        })
    })

    describe("updateLastLogin", () => {
        it("should call repository update with the correct id and date", async () => {
            mockUserRepository.update.mockResolvedValue({ affected: 1 })

            await service.updateLastLogin("uuid-1")

            expect(mockUserRepository.update).toHaveBeenCalledWith(
                "uuid-1",
                expect.objectContaining({ lastLogin: expect.any(Date) }),
            )
        })
    })

    describe("createWithRoles", () => {
        it("should create a user with role entries and save", async () => {
            const user = mockUser()
            mockUserRepository.create.mockReturnValue(user)
            mockUserRepository.save.mockResolvedValue(user)

            const result = await service.createWithRoles(
                { email: "test@example.com", passwordHash: "hashed" },
                [UserRoleEnum.PATIENT],
            )

            expect(mockUserRepository.create).toHaveBeenCalledWith({ email: "test@example.com", passwordHash: "hashed" })
            expect(user.roles).toHaveLength(1)
            expect(user.roles[0]).toBeInstanceOf(UserRoleEntryEntity)
            expect(user.roles[0].role).toBe(UserRoleEnum.PATIENT)
            expect(mockUserRepository.save).toHaveBeenCalledWith(user)
            expect(result).toBe(user)
        })
    })
})
