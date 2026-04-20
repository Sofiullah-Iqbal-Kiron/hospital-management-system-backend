// nestjs
import { Controller, Get } from "@nestjs/common"
import { SkipThrottle } from "@nestjs/throttler"

// local
import { AppService } from "./app.service"
import { HealthResponseInterface } from "./interfaces/health-response.interface"


@SkipThrottle()
@Controller()
export class AppController {
    constructor(private readonly appService: AppService) { }

    @Get("health")
    getHealth(): Promise<HealthResponseInterface> {
        return this.appService.getHealth()
    }
}
