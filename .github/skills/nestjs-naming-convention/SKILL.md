---
name: nestjs-naming-convention
description: Enforces the Hospital Management System NestJS naming conventions. Apply this skill when creating or refactoring TypeScript classes, enums, interfaces, DTOs, entities, or modules to ensure all component type suffixes are appended to class/type names (e.g., UserEntity, UserStatusEnum, JwtPayloadInterface, LoginDto).
---

# NestJS Naming Convention — Hospital Management System

## Rule: Always append the component-type suffix to every named TypeScript construct.

Every class, enum, interface, or type alias must carry a suffix that reflects its architectural role. This makes the type of any symbol immediately clear from its name alone, without needing to inspect the definition.

---

## Suffix Reference Table

| Construct                | Required Suffix | Example                                            |
| ------------------------ | --------------- | -------------------------------------------------- |
| TypeORM entity class     | `Entity`        | `UserEntity`, `AppointmentEntity`                  |
| TypeScript `enum`        | `Enum`          | `UserStatusEnum`, `UserRoleEnum`                   |
| TypeScript `interface`   | `Interface`     | `JwtPayloadInterface`, `DatabaseConfigInterface`   |
| NestJS DTO class         | `Dto`           | `LoginDto`, `CreateUserDto`                        |
| NestJS Module class      | `Module`        | `UserModule`, `AuthModule`                         |
| NestJS Service class     | `Service`       | `UserService`, `AuthService`                       |
| NestJS Controller class  | `Controller`    | `AuthController`, `UserController`                 |
| NestJS Guard class       | `Guard`         | `JwtAuthGuard`, `RolesGuard`                       |
| NestJS Pipe class        | `Pipe`          | `ValidationPipe`, `ParseUuidPipe`                  |
| NestJS Strategy class    | `Strategy`      | `LocalStrategy`, `JwtStrategy`                     |
| NestJS Interceptor class | `Interceptor`   | `LoggingInterceptor`                               |
| NestJS Decorator factory | `Decorator`     | _(rare — use only for custom decorator factories)_ |
| Plain type alias         | `Type`          | `PaginationType`, `ResponseType`                   |

---

## Rules

### 1. Enums — always suffix with `Enum`

```typescript
// ✅ Correct
export enum UserStatusEnum {
    PENDING = "pending",
    ACTIVE = "active",
}

export enum UserRoleEnum {
    ADMIN = "ADMIN",
    PATIENT = "PATIENT",
}

// ❌ Wrong — missing Enum suffix
export enum UserStatus { ... }
export enum Role { ... }
```

### 2. TypeORM Entities — always suffix with `Entity`

```typescript
// ✅ Correct
@Entity("users")
export class UserEntity { ... }

@Entity("user_role")
export class UserRoleEntryEntity { ... }

// ❌ Wrong — missing Entity suffix
export class User { ... }
export class UserRoleEntry { ... }
```

### 3. Interfaces — always suffix with `Interface`

```typescript
// ✅ Correct
export interface JwtPayloadInterface {
    sub: string
    email: string
}

export interface JwtRefreshPayloadInterface extends JwtPayloadInterface {
    refresh: true
}

// ❌ Wrong — missing Interface suffix
export interface JwtPayload { ... }
```

### 4. DTOs — always suffix with `Dto` (already a NestJS convention)

```typescript
// ✅ Correct
export class LoginDto { ... }
export class CreateUserDto { ... }

// ❌ Wrong
export class LoginData { ... }
export class UserInput { ... }
```

### 5. No suffix-stripping when renaming

When you rename a class, preserve the suffix. Never rename `UserEntity` to `User` even if "User" seems cleaner.

### 6. File names reflect the class name (kebab-case, without suffix in path segment)

The filename should use kebab-case of the base concept, with the type added as a segment:

```
user.entity.ts         → UserEntity
user-status.enum.ts    → UserStatusEnum
jwt-payload.interface.ts → JwtPayloadInterface
login.dto.ts           → LoginDto
```

---

## Automated Refactor Checklist

When creating a new file or refactoring an existing one:

1. **Identify the construct type** — entity, enum, interface, DTO, service, etc.
2. **Check the name** — does it end with the correct suffix from the table above?
3. **If not** — use `vscode_renameSymbol` to rename it across the entire project (never manually find-and-replace).
4. **Verify** — run `npx tsc --noEmit` to confirm zero TypeScript errors after the rename.
5. **File name** — ensure the file name follows the `<concept>.<type>.ts` kebab-case pattern.

---

## Current project symbols (as of last refactor)

| Symbol                       | Type           | Correct ✅ |
| ---------------------------- | -------------- | ---------- |
| `UserEntity`                 | TypeORM entity | ✅         |
| `UserRoleEntryEntity`        | TypeORM entity | ✅         |
| `UserRoleEnum`               | Enum           | ✅         |
| `UserStatusEnum`             | Enum           | ✅         |
| `JwtPayloadInterface`        | Interface      | ✅         |
| `JwtRefreshPayloadInterface` | Interface      | ✅         |
| `LoginDto`                   | DTO            | ✅         |
| `UserModule`                 | Module         | ✅         |
| `AuthModule`                 | Module         | ✅         |
| `UserService`                | Service        | ✅         |
| `AuthService`                | Service        | ✅         |
| `AuthController`             | Controller     | ✅         |
| `LocalStrategy`              | Strategy       | ✅         |
| `JwtStrategy`                | Strategy       | ✅         |
| `JwtRefreshStrategy`         | Strategy       | ✅         |
