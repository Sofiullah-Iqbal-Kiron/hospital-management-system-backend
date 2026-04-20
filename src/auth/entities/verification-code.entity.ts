import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    ManyToOne,
    PrimaryGeneratedColumn,
    type Relation,
} from "typeorm"
import { UserEntity } from "../../user/entities/user.entity"
import { VerificationCodeTypeEnum } from "../enums/verification-code-type.enum"


@Entity("verification_code")
export class VerificationCodeEntity {
    @PrimaryGeneratedColumn()
    id: number

    // String-based entity reference breaks the circular import cycle with user.entity.ts.
    // TypeORM resolves "UserEntity" lazily from its registered entity map at startup.
    @ManyToOne("UserEntity", { onDelete: "CASCADE" })
    user: Relation<UserEntity>

    // Stores the bcrypt hash of the 6-digit plain code — never the plain code itself.
    @Column({ type: "varchar" })
    codeHash: string

    @Index()
    @Column({ type: "enum", enum: VerificationCodeTypeEnum })
    type: VerificationCodeTypeEnum

    @CreateDateColumn()
    createdAt: Date

    // Duration in seconds for which the code is valid (Python timedelta equivalent).
    // Populated by VerificationCodeService from the appropriate env variable.
    @Column({ type: "int" })
    lifetime: number

    @Column({ default: false })
    isUsed: boolean

    // ── Virtual getters (not persisted to DB) ────────────────────────────────

    /** The exact timestamp at which this code expires. */
    get expiresAt(): Date {
        return new Date(this.createdAt.getTime() + this.lifetime * 1000)
    }

    /** True once the current time has passed expiresAt. */
    get isExpired(): boolean {
        return Date.now() >= this.expiresAt.getTime()
    }

    /** A code is only valid if it has not been used AND has not yet expired. */
    get isValid(): boolean {
        return !this.isUsed && !this.isExpired
    }
}
