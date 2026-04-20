// nestjs
import { Module } from "@nestjs/common"
import { JwtModule } from "@nestjs/jwt"
import { PassportModule } from "@nestjs/passport"
import { TypeOrmModule } from "@nestjs/typeorm"

// local
import { AuthService } from "./auth.service"
import { AuthController } from "./auth.controller"
import { LocalStrategy } from "./strategies/local.strategy"
import { JwtStrategy } from "./strategies/jwt.strategy"
import { JwtRefreshStrategy } from "./strategies/jwt-refresh.strategy"
import { VerificationCodeService } from "./verification-code.service"
import { NotificationService } from "./notification.service"
import { VerificationCodeEntity } from "./entities/verification-code.entity"
import { UserModule } from "../user/user.module"


@Module({
    imports: [
        UserModule,
        PassportModule,
        TypeOrmModule.forFeature([VerificationCodeEntity]),
        // JwtModule registered without a default secret; each sign() call explicitly
        // provides its own secret via jwtService.sign(payload, { secret, expiresIn }).
        // This is intentional so that access and refresh tokens use separate secrets.
        JwtModule.register({}),
    ],
    controllers: [AuthController],
    providers: [
        AuthService,
        LocalStrategy,
        JwtStrategy,
        JwtRefreshStrategy,
        VerificationCodeService,
        NotificationService,
    ],
})
export class AuthModule { }
