import { UserStatusEnum } from "../../user/enums/user-status.enum"


export interface RegisterResponseInterface {
    id: string
    email: string
    status: UserStatusEnum
}
