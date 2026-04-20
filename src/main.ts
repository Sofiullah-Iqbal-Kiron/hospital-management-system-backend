// nestjs
import { NestFactory } from "@nestjs/core"
import { ValidationPipe } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"

// local
import { AppModule } from "./app.module"


async function bootstrap() {
    const app = await NestFactory.create(AppModule)

    const config = app.get(ConfigService)

    const corsOrigins = (config.get<string>("CORS_ORIGINS", "*"))
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean)

    app.enableCors({
        origin: corsOrigins.length === 1 ? corsOrigins[0] : corsOrigins,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    )

    await app.listen(config.get<number>("PORT", 3000))
}
void bootstrap()
