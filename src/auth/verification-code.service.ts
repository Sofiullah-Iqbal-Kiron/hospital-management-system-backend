// nestjs
import {
    Injectable,
    BadRequestException,
    UnauthorizedException,
    NotFoundException,
} from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { ConfigService } from "@nestjs/config"

// 3rd party
import { Repository } from "typeorm"
import * as bcrypt from "bcrypt"

// local
import { VerificationCodeEntity } from "./entities/verification-code.entity"
import { VerificationCodeTypeEnum } from "./enums/verification-code-type.enum"
import { UserService } from "../user/user.service"
import { UserEntity } from "../user/entities/user.entity"


@Injectable()
export class VerificationCodeService {
    constructor(
        @InjectRepository(VerificationCodeEntity) private readonly verificationCodeRepository: Repository<VerificationCodeEntity>,
        private readonly userService: UserService,
        private readonly config: ConfigService,
    ) { }

    /**
     * Generates a new 6-digit verification code for the given user and type.
     * Deletes any existing codes for the same user+type before creating the new one.
     * Returns the plain-text code (caller is responsible for delivering it).
     */
    async createCode(userId: string, type: VerificationCodeTypeEnum): Promise<string> {
        const lifetime = type === VerificationCodeTypeEnum.ACCOUNT_ACTIVATION
            ? this.config.get<number>("ACCOUNT_ACTIVATION_CODE_LIFETIME_IN_SECONDS", 900)
            : this.config.get<number>("PASSWORD_RESET_CODE_LIFETIME_IN_SECONDS", 600)

        // Invalidate all previous codes for this user+type before issuing a new one.
        await this.verificationCodeRepository.delete({ user: { id: userId }, type })

        const plainCode = Math.floor(100000 + Math.random() * 900000).toString()
        const codeHash = await bcrypt.hash(plainCode, 10)

        const record = this.verificationCodeRepository.create({
            user: { id: userId } as UserEntity,
            type,
            codeHash,
            lifetime,
        })
        await this.verificationCodeRepository.save(record)

        return plainCode
    }

    /**
     * Verifies a 6-digit code submitted by the user for a given email+type.
     * On success, marks the code as used and returns the resolved UserEntity.
     * Throws appropriate HTTP exceptions for all failure cases.
     */
    async verifyCode(email: string, code: string, type: VerificationCodeTypeEnum): Promise<UserEntity> {
        const user = await this.userService.findByEmail(email)
        if (!user) {
            throw new NotFoundException("No user account found with the provided email.")
        }

        const record = await this.verificationCodeRepository.findOne({
            where: { user: { id: user.id }, type },
            order: { createdAt: "DESC" },
        })

        if (!record) {
            throw new BadRequestException("No active verification code found. Please request a new one.")
        }

        if (record.isUsed) {
            throw new BadRequestException("This code has already been used.")
        }

        if (record.isExpired) {
            throw new BadRequestException("Verification code has expired. Please request a new one.")
        }

        if (!await bcrypt.compare(code, record.codeHash)) {
            throw new UnauthorizedException("Invalid verification code.")
        }

        // Mark as used — preserves the record for audit purposes.
        record.isUsed = true
        await this.verificationCodeRepository.save(record)

        return user
    }
}
