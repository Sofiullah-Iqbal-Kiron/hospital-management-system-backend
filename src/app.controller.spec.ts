import { Test, TestingModule } from "@nestjs/testing"
import { getDataSourceToken } from "@nestjs/typeorm"
import { AppController } from "./app.controller"
import { AppService } from "./app.service"


describe("AppController", () => {
    let appController: AppController

    const mockDataSource = {
        query: jest.fn().mockResolvedValue([{ "1": 1 }]),
    }

    beforeEach(async () => {
        const app: TestingModule = await Test.createTestingModule({
            controllers: [AppController],
            providers: [
                AppService,
                {
                    provide: getDataSourceToken(),
                    useValue: mockDataSource,
                },
            ],
        }).compile()

        appController = app.get<AppController>(AppController)
    })

    describe("health", () => {
        it("should return ok status when database is reachable", async () => {
            const result = await appController.getHealth()
            expect(result.status).toBe("ok")
            expect(result.app.status).toBe("ok")
            expect(result.database.status).toBe("ok")
            expect(result.timestamp).toBeDefined()
        })

        it("should return degraded status when database is unreachable", async () => {
            mockDataSource.query.mockRejectedValueOnce(new Error("Connection refused"))
            const result = await appController.getHealth()
            expect(result.status).toBe("degraded")
            expect(result.app.status).toBe("ok")
            expect(result.database.status).toBe("error")
            expect(result.database.message).toBe("Connection refused")
        })
    })
})
