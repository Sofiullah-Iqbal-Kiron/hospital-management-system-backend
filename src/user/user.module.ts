import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"
import { JwtModule } from "@nestjs/jwt"
import { UserService } from "./user.service"
import { UserController } from "./user.controller"
import { LoginSuccessService } from "./login-success.service"
import { UserEntity } from "./entities/user.entity"
import { UserRoleEntryEntity } from "./entities/user-role.entity"


@Module({
    imports: [
        TypeOrmModule.forFeature([UserEntity, UserRoleEntryEntity]),
        // JwtModule registered without a default secret; each sign() call explicitly
        // provides its own secret. This is the same stateless pattern used in AuthModule.
        JwtModule.register({}),
    ],
    controllers: [UserController],
    providers: [UserService, LoginSuccessService],
    exports: [UserService, LoginSuccessService],
})
export class UserModule { }
