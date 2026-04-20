// nestjs
import { Module } from "@nestjs/common"
import { APP_GUARD } from "@nestjs/core"
import { ConfigModule, ConfigService } from "@nestjs/config"
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler"

// local
import { DatabaseModule } from "./database/database.module"
import { AppController } from "./app.controller"
import { AppService } from "./app.service"
import { AuthModule } from "./auth/auth.module"
import { UserModule } from "./user/user.module"


@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
            cache: true,
        }),
        ThrottlerModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ([
                {
                    ttl: config.get<number>("THROTTLE_TTL", 60000),
                    limit: config.get<number>("THROTTLE_LIMIT", 20),
                },
            ]),
        }),
        DatabaseModule,
        AuthModule,
        UserModule
    ],
    controllers: [AppController],
    providers: [
        AppService,
        // Apply rate limiting globally. Override per-route with @Throttle() or @SkipThrottle().
        { provide: APP_GUARD, useClass: ThrottlerGuard },
    ],
})
export class AppModule { }
