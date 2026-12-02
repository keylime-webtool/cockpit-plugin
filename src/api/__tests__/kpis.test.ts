import { describe, it, expect, beforeEach } from "vitest";
import cockpit from "cockpit";
import { kpisApi } from "../kpis";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

beforeEach(() => {
    cockpit.__resetMock();
});

describe("kpisApi", () => {
    it("gets the fleet KPIs", async () => {
        const kpis = {
            total_active_agents: 5,
            failed_agents: 2,
            attestation_success_rate: 90.5,
            average_attestation_latency_ms: 120,
            certificate_expiry_warnings: 1,
            active_ima_policies: 2,
            revocation_events_24h: 0,
            registration_count: 7,
        };
        cockpit.__setMockResponse(envelope(kpis));

        const result = await kpisApi.getFleetKpis();

        expect(result).toEqual(kpis);
        expect(cockpit.__getLastGetPath()).toBe("/api/kpis");
    });
});
