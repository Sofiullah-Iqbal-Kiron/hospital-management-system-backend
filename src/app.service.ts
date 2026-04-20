// nestjs
import { Injectable } from "@nestjs/common"
import { InjectDataSource } from "@nestjs/typeorm"

// typeorm
import { DataSource } from "typeorm"

// local
import {
    HealthResponseInterface,
    HealthStatusInterface
} from "./interfaces/health-response.interface"
import { nowIso } from "./common/utils/timestamp.util"


@Injectable()
export class AppService {
    constructor(
        @InjectDataSource()
        private readonly dataSource: DataSource,
    ) { }

    async getHealth(): Promise<HealthResponseInterface> {
        let database: HealthStatusInterface

        try {
            await this.dataSource.query("SELECT 1")
            database = { status: "ok" }
        } catch (error) {
            database = {
                status: "error",
                message: error instanceof Error ? error.message : "Unknown database error",
            }
        }

        return {
            status: database.status === "ok" ? "ok" : "degraded",
            timestamp: nowIso(),
            app: { status: "ok" },
            database,
        }
    }
}
