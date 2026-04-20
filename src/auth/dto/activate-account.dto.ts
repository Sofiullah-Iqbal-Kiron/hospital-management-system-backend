import { IsEmail, IsString, Matches } from "class-validator"


export class ActivateAccountDto {
    @IsEmail({}, { message: "email must be a valid email address" })
    email: string

    @IsString()
    @Matches(/^\d{6}$/, { message: "code must be exactly 6 digits" })
    code: string
}
