import {
    IsEmail,
    IsOptional,
    IsString,
    MaxLength,
    MinLength
} from "class-validator"


export class RegisterDto {
    @IsEmail({}, { message: "email must be a valid email address" })
    email: string

    @IsString()
    @MinLength(8, { message: "password must be at least 8 characters" })
    password: string

    @IsString()
    @IsOptional()
    @MaxLength(128)
    firstName?: string

    @IsString()
    @IsOptional()
    @MaxLength(128)
    lastName?: string
}
