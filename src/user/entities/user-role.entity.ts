import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, type Relation, Unique } from "typeorm"
import { UserRoleEnum } from "../enums/user-role.enum"
import { UserEntity } from "./user.entity"


/**
 * Junction table for user roles.
 * A single user can hold multiple roles simultaneously (e.g. ADMIN + LAB_TECHNICIAN).
 * @Unique(["user", "role"]) prevents duplicate role assignments per user;
 * TypeORM resolves the relation property name to its underlying FK column (userId).
 */
@Entity("user_role")
@Unique(["user", "role"])
export class UserRoleEntryEntity {
    @PrimaryGeneratedColumn()
    id: number

    // CASCADE ensures role entries are deleted when the user is deleted
    // String-based entity reference breaks the circular import cycle with user.entity.ts.
    // TypeORM resolves "UserEntity" lazily from its registered entity map at startup.
    @ManyToOne("UserEntity", "roles", { onDelete: "CASCADE" })
    user: Relation<UserEntity>

    @Column({ type: "enum", enum: UserRoleEnum })
    role: UserRoleEnum
}
