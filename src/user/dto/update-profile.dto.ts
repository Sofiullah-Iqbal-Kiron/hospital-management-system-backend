import { IsOptional, IsString, MaxLength } from "class-validator"


export class UpdateProfileDto {
    @IsString()
    @IsOptional()
    @MaxLength(128)
    firstName?: string | null

    @IsString()
    @IsOptional()
    @MaxLength(128)
    lastName?: string | null
}
