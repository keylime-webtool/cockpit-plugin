import { describe, it, expect, beforeEach } from "vitest";
import cockpit from "cockpit";
import { auditApi } from "../audit";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

beforeEach(() => {
    cockpit.__resetMock();
});

describe("auditApi", () => {
    it("lists audit entries with filters and pagination", async () => {
        const page = { items: [], page: 1, page_size: 25, total_items: 0, total_pages: 0 };
        cockpit.__setMockResponse(envelope(page));

        const result = await auditApi.list({
            severity: "warning",
            category: "policy",
            from_date: "2026-11-01",
            to_date: "2026-12-01",
            page: 1,
            per_page: 25,
        });

        expect(result).toEqual(page);
        expect(cockpit.__getLastGetPath()).toBe(
            "/api/audit-log?severity=warning&category=policy&from_date=2026-11-01&to_date=2026-12-01&page=1&per_page=25",
        );
    });

    it("lists audit entries without params", async () => {
        cockpit.__setMockResponse(envelope({ items: [] }));

        await auditApi.list();

        expect(cockpit.__getLastGetPath()).toBe("/api/audit-log");
    });

    it("exports the audit log in csv format", async () => {
        cockpit.__setMockResponse(envelope("timestamp,actor\n"));

        const result = await auditApi.exportLog("csv");

        expect(result).toBe("timestamp,actor\n");
        expect(cockpit.__getLastGetPath()).toBe("/api/audit-log/export?format=csv");
    });

    it("exports the audit log in json format", async () => {
        cockpit.__setMockResponse(envelope("[]"));

        await auditApi.exportLog("json");

        expect(cockpit.__getLastGetPath()).toBe("/api/audit-log/export?format=json");
    });

    it("verifies the hash chain", async () => {
        const status = { verified: true, last_verification: "2026-12-01T00:00:00Z", total_entries: 42 };
        cockpit.__setMockResponse(envelope(status));

        const result = await auditApi.verifyChain();

        expect(result).toEqual(status);
        expect(cockpit.__getLastGetPath()).toBe("/api/audit-log/verify");
    });
});
