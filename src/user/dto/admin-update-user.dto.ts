import { ArrayMinSize, IsArray, IsEnum, IsOptional, IsString, MaxLength } from "class-validator"
import { UserRoleEnum } from "../enums/user-role.enum"
import { UserStatusEnum } from "../enums/user-status.enum"


export class AdminUpdateUserDto {
    @IsString()
    @IsOptional()
    @MaxLength(128)
    firstName?: string | null

    @IsString()
    @IsOptional()
    @MaxLength(128)
    lastName?: string | null

    @IsEnum(UserStatusEnum)
    @IsOptional()
    status?: UserStatusEnum

    @IsArray()
    @IsOptional()
    @ArrayMinSize(1, { message: "roles array must not be empty when provided" })
    @IsEnum(UserRoleEnum, { each: true, message: "each role must be a valid UserRoleEnum value" })
    roles?: UserRoleEnum[]
}
