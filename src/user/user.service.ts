// nestjs
import { Injectable } from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"

// 3rd party
import { Repository } from "typeorm"

// local
import { UserEntity } from "./entities/user.entity"
import { UserRoleEntryEntity } from "./entities/user-role.entity"
import { UserRoleEnum } from "./enums/user-role.enum"
import { UserStatusEnum } from "./enums/user-status.enum"
import { CreateUserDataInterface } from "./interfaces/create-user-data.interface"


@Injectable()
export class UserService {
    constructor(
        @InjectRepository(UserEntity) private readonly userRepository: Repository<UserEntity>,
    ) { }

    async findByEmail(email: string): Promise<UserEntity | null> {
        return this.userRepository.findOne({ where: { email } })
    }

    async findById(id: string): Promise<UserEntity | null> {
        return this.userRepository.findOne({ where: { id } })
    }

    async findByIdWithRoles(id: string): Promise<UserEntity | null> {
        return this.userRepository.findOne({ where: { id }, relations: ["roles"] })
    }

    async activateUser(id: string): Promise<void> {
        await this.userRepository.update(id, { status: UserStatusEnum.ACTIVE, emailVerified: true })
    }

    async updatePassword(id: string, passwordHash: string): Promise<void> {
        await this.userRepository.update(id, { passwordHash })
    }

    async deleteById(id: string): Promise<void> {
        await this.userRepository.delete(id)
    }

    async updateLastLogin(id: string): Promise<void> {
        await this.userRepository.update(id, { lastLogin: new Date() })
    }

    async deactivateById(id: string): Promise<void> {
        await this.userRepository.update(id, { status: UserStatusEnum.INACTIVE })
    }

    async updateProfile(id: string, data: { firstName?: string | null; lastName?: string | null }): Promise<void> {
        await this.userRepository.update(id, data)
    }

    async findAllWithRoles(): Promise<UserEntity[]> {
        return this.userRepository.find({ relations: ["roles"] })
    }

    async adminUpdateUser(
        id: string,
        data: { firstName?: string | null; lastName?: string | null; status?: UserStatusEnum; roles?: UserRoleEnum[] },
    ): Promise<void> {
        const { roles, ...profileData } = data

        if (roles !== undefined) {
            // Role replacement requires loading the entity so TypeORM cascade can
            // delete the old junction rows and insert the new ones in a single save.
            const user = await this.userRepository.findOne({ where: { id }, relations: ["roles"] })
            if (!user) return
            Object.assign(user, profileData)
            user.roles = roles.map((role) => {
                const entry = new UserRoleEntryEntity()
                entry.role = role
                return entry
            })
            await this.userRepository.save(user)
        } else if (Object.keys(profileData).length > 0) {
            await this.userRepository.update(id, profileData)
        }
    }

    // Creates a user and assigns the given roles via the junction table in a single save.
    // Relies on cascade:true on UserEntity.roles — no separate role repository needed.
    async createWithRoles(data: CreateUserDataInterface, roles: UserRoleEnum[]): Promise<UserEntity> {
        const roleEntries = roles.map((role) => {
            const entry = new UserRoleEntryEntity()
            entry.role = role
            return entry
        })
        const user = this.userRepository.create(data)
        user.roles = roleEntries
        return this.userRepository.save(user)
    }
}
