export interface CreateUserDataInterface {
    email: string
    passwordHash: string | null
    firstName?: string | null
    lastName?: string | null
}
