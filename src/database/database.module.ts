// nestjs
import { Module } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { TypeOrmModule } from "@nestjs/typeorm"

// local
import { databaseConfigFactory } from "./database.config"


@Module({
    imports: [
        TypeOrmModule.forRootAsync({
            inject: [ConfigService],
            useFactory: databaseConfigFactory,
        }),
    ],
})
export class DatabaseModule { }
