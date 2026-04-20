import { ConfigService } from "@nestjs/config"
import { TypeOrmModuleOptions } from "@nestjs/typeorm"


const SUPPORTED_DB_TYPES = ["mysql", "mariadb", "postgres", "sqlite", "mssql"] as const
type SupportedDbType = (typeof SUPPORTED_DB_TYPES)[number]

export const databaseConfigFactory = (config: ConfigService): TypeOrmModuleOptions => {
    const isProduction = config.get<string>("NODE_ENV") === "production"

    const dbType = config.get<string>("DATABASE_TYPE", "mysql")
    if (!SUPPORTED_DB_TYPES.includes(dbType as SupportedDbType)) {
        throw new Error(`Unsupported DATABASE_TYPE: "${dbType}". Must be one of: ${SUPPORTED_DB_TYPES.join(", ")}`)
    }

    return {
        type: dbType as SupportedDbType,
        host: config.get<string>("DATABASE_HOST", "localhost"),
        port: config.get<number>("DATABASE_PORT", 3306),
        username: config.get<string>("DATABASE_USERNAME"),
        password: config.get<string>("DATABASE_PASSWORD"),
        database: config.get<string>("DATABASE_NAME"),
        synchronize: !isProduction,
        autoLoadEntities: true,
    }
}
