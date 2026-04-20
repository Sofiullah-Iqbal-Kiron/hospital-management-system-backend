export interface HealthStatusInterface {
    status: "ok" | "error"
    message?: string
}

export interface HealthResponseInterface {
    status: "ok" | "degraded"
    timestamp: string
    app: HealthStatusInterface
    database: HealthStatusInterface
}
