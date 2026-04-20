// nestjs
import { BadRequestException, ExecutionContext, Injectable } from "@nestjs/common"
import { AuthGuard } from "@nestjs/passport"

// 3rd party
import { plainToInstance } from "class-transformer"
import { validateSync } from "class-validator"

// local
import { LoginDto } from "../dto/login.dto"


/**
 * Extends passport's local guard to run DTO validation BEFORE the strategy executes.
 * NestJS pipes run after guards, so AuthGuard("local") would reach LocalStrategy.validate()
 * with raw, unvalidated input if we relied on the global ValidationPipe alone.
 * This guard validates the request body against LoginDto first and throws a 400
 * with descriptive messages before passport ever touches the credentials.
 */
@Injectable()
export class LocalAuthGuard extends AuthGuard("local") {
    canActivate(context: ExecutionContext) {
        const request = context.switchToHttp().getRequest<{ body: unknown }>()
        const dto = plainToInstance(LoginDto, request.body)
        const errors = validateSync(dto, { whitelist: true })

        if (errors.length > 0) {
            const messages = errors.flatMap((e) => Object.values(e.constraints ?? {}))
            throw new BadRequestException(messages)
        }

        return super.canActivate(context)
    }
}
