import { UserInfoInterface } from "../../user/interfaces/user-info.interface"


export interface LoginSuccessResponseInterface {
    accessToken: string
    accessTokenExpiresIn: number
    refreshToken: string
    refreshTokenExpiresIn: number
    userInfo: UserInfoInterface
}
