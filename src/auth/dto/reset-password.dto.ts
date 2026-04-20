import { IsEmail, IsString, Matches, MinLength } from "class-validator"


export class ResetPasswordDto {
    @IsEmail({}, { message: "email must be a valid email address" })
    email: string

    @IsString()
    @Matches(/^\d{6}$/, { message: "code must be exactly 6 digits" })
    code: string

    @IsString()
    @MinLength(8, { message: "newPassword must be at least 8 characters" })
    newPassword: string
}
