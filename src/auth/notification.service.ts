// nestjs
import { Injectable } from "@nestjs/common"

// local
import { VerificationCodeTypeEnum } from "./enums/verification-code-type.enum"


/**
 * Placeholder notification service.
 * In production, replace console.log calls with real email/SMS delivery.
 */
@Injectable()
export class NotificationService {
    sendVerificationCode(email: string, code: string, type: VerificationCodeTypeEnum): void {
        const label = type === VerificationCodeTypeEnum.ACCOUNT_ACTIVATION
            ? "Account Activation"
            : "Password Reset"
        console.log(`[Notification] ${label} code for ${email}: ${code}`)
    }
}
