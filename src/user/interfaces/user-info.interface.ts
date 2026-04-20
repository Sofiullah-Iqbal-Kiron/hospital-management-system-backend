import { UserRoleEnum } from "../enums/user-role.enum"
import { UserStatusEnum } from "../enums/user-status.enum"


export interface UserInfoInterface {
    id: string
    firstName: string | null
    lastName: string | null
    email: string
    emailVerified: boolean
    roles: UserRoleEnum[]
    status: UserStatusEnum
    lastLogin: Date | null
    joinedAt: Date
}
