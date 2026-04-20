import { IsEmail, IsEnum, IsNotEmpty } from "class-validator"
import { VerificationCodeTypeEnum } from "../enums/verification-code-type.enum"


export class ResendVerificationCodeDto {
    @IsEmail({}, { message: "email must be a valid email address" })
    @IsNotEmpty()
    email: string

    @IsEnum(VerificationCodeTypeEnum, { message: "type must be a valid verification code type" })
    type: VerificationCodeTypeEnum
}
