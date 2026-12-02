import { describe, it, expect, beforeEach } from "vitest";
import cockpit from "cockpit";
import { attestationsApi } from "../attestations";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

beforeEach(() => {
    cockpit.__resetMock();
});

describe("attestationsApi", () => {
    it("gets the summary for a range", async () => {
        const summary = { total_successful: 90, total_failed: 7, total_timed_out: 3 };
        cockpit.__setMockResponse(envelope(summary));

        const result = await attestationsApi.getSummary("30d");

        expect(result).toEqual(summary);
        expect(cockpit.__getLastGetPath()).toBe("/api/attestations/summary?range=30d");
    });

    it("gets the summary without a range", async () => {
        cockpit.__setMockResponse(envelope({}));

        await attestationsApi.getSummary();

        expect(cockpit.__getLastGetPath()).toBe("/api/attestations/summary");
    });

    it("gets the timeline for a range", async () => {
        const timeline = [{ hour: "2026-12-01T10:00:00Z", successful: 5, failed: 1, timed_out: 0 }];
        cockpit.__setMockResponse(envelope(timeline));

        const result = await attestationsApi.getTimeline("24h");

        expect(result).toEqual(timeline);
        expect(cockpit.__getLastGetPath()).toBe("/api/attestations/timeline?range=24h");
    });

    it("gets failure categories for a range", async () => {
        const failures = [{ type: "quote_invalid", count: 3, percentage: 42.8 }];
        cockpit.__setMockResponse(envelope(failures));

        const result = await attestationsApi.getFailures("7d");

        expect(result).toEqual(failures);
        expect(cockpit.__getLastGetPath()).toBe("/api/attestations/failures?range=7d");
    });

    it("gets incidents for a range", async () => {
        const incidents = [{ id: "incident-1", affected_agents: ["agent-1"], failure_type: "timeout" }];
        cockpit.__setMockResponse(envelope(incidents));

        const result = await attestationsApi.getIncidents("7d");

        expect(result).toEqual(incidents);
        expect(cockpit.__getLastGetPath()).toBe("/api/attestations/incidents?range=7d");
    });

    it("rolls back the policy for an incident", async () => {
        cockpit.__setMockResponse(envelope(null));

        await attestationsApi.rollbackPolicy("incident-1");

        expect(cockpit.__getLastPostPath()).toBe("/api/attestations/incidents/incident-1/rollback");
    });
});
