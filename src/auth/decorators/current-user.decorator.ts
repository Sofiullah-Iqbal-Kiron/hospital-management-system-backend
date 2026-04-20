import { createParamDecorator, ExecutionContext } from "@nestjs/common"


/**
 * Extracts req.user from the Passport-enriched request and injects it directly
 * as a handler parameter, removing the need for @Request() and manual req.user access.
 *
 * Usage:
 *   login(@CurrentUser() user: UserEntity) { ... }
 *   refresh(@CurrentUser() payload: JwtRefreshPayloadInterface) { ... }
 */
export const CurrentUser = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext) => {
        const request = ctx.switchToHttp().getRequest<{ user: unknown }>()
        return request.user
    },
)
