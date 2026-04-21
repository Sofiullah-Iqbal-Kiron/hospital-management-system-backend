/**
 * Seed Admin Script
 * -----------------
 * Creates an initial ADMIN user when none exists.
 * Safe to run multiple times — idempotent (exits cleanly if an admin already exists).
 *
 * Usage:
 *   npm run seed:admin
 *
 * Credentials are read from environment variables (falls back to defaults for local dev):
 *   ADMIN_EMAIL     — defaults to admin@hospital.local
 *   ADMIN_PASSWORD  — required; no default (fails fast if missing)
 */

import "reflect-metadata"
import { DataSource } from "typeorm"
import { config } from "dotenv"
import * as bcrypt from "bcrypt"

// local
import { UserEntity } from "../user/entities/user.entity"
import { UserRoleEntryEntity } from "../user/entities/user-role.entity"
import { UserRoleEnum } from "../user/enums/user-role.enum"
import { UserStatusEnum } from "../user/enums/user-status.enum"

config() // load .env

const email = process.env.ADMIN_EMAIL ?? "admin@domain.com"
const password = process.env.ADMIN_PASSWORD

if (!password) {
    console.error("ADMIN_PASSWORD environment variable is required.")
    process.exit(1)
}

const dataSource = new DataSource({
    type: (process.env.DATABASE_TYPE ?? "mysql") as "mysql",
    host: process.env.DATABASE_HOST ?? "localhost",
    port: Number(process.env.DATABASE_PORT ?? 3306),
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    synchronize: false,
    entities: [UserEntity, UserRoleEntryEntity],
})

async function run(): Promise<void> {
    await dataSource.initialize()

    const userRepo = dataSource.getRepository(UserEntity)
    const roleRepo = dataSource.getRepository(UserRoleEntryEntity)

    // Check if an ADMIN already exists — idempotency guard
    const existing = await userRepo
        .createQueryBuilder("user")
        .innerJoin("user.roles", "role")
        .where("role.role = :role", { role: UserRoleEnum.ADMIN })
        .getOne()

    if (existing) {
        console.log(`Admin already exists: ${existing.email} — nothing to do.`)
        await dataSource.destroy()
        return
    }

    const passwordHash = await bcrypt.hash(password!, 12)

    const user = userRepo.create({
        email,
        passwordHash,
        status: UserStatusEnum.ACTIVE,
        emailVerified: true,
    })
    await userRepo.save(user)

    const roleEntry = roleRepo.create({ role: UserRoleEnum.ADMIN })
    roleEntry.user = user
    await roleRepo.save(roleEntry)

    console.log(`Admin created: ${email}`)
    await dataSource.destroy()
}

run().catch((err: unknown) => {
    console.error("Seed failed:", err)
    process.exit(1)
})
