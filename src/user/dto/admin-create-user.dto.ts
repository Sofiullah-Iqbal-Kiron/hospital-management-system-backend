import { ArrayMinSize, IsArray, IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from "class-validator"
import { UserRoleEnum } from "../enums/user-role.enum"


export class AdminCreateUserDto {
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

    @IsArray()
    @ArrayMinSize(1, { message: "at least one role must be assigned" })
    @IsEnum(UserRoleEnum, { each: true, message: "each role must be a valid UserRoleEnum value" })
    roles: UserRoleEnum[]
}
