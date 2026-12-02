import { describe, it, expect, beforeEach } from "vitest";
import cockpit from "cockpit";
import { certificatesApi } from "../certificates";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

beforeEach(() => {
    cockpit.__resetMock();
});

describe("certificatesApi", () => {
    it("lists certificates with type and expiry filters", async () => {
        const page = { items: [], page: 1, page_size: 25, total_items: 0, total_pages: 0 };
        cockpit.__setMockResponse(envelope(page));

        const result = await certificatesApi.list({ type: "ak", expiry_category: "warning_30d" });

        expect(result).toEqual(page);
        expect(cockpit.__getLastGetPath()).toBe("/api/certificates?type=ak&expiry_category=warning_30d");
    });

    it("lists certificates without filters", async () => {
        cockpit.__setMockResponse(envelope({ items: [] }));

        await certificatesApi.list();

        expect(cockpit.__getLastGetPath()).toBe("/api/certificates");
    });

    it("gets a single certificate", async () => {
        const certificate = { id: "cert-1", subject_dn: "CN=agent-1" };
        cockpit.__setMockResponse(envelope(certificate));

        const result = await certificatesApi.get("cert-1");

        expect(result).toEqual(certificate);
        expect(cockpit.__getLastGetPath()).toBe("/api/certificates/cert-1");
    });

    it("gets the expiry summary", async () => {
        const summary = { valid: 4, expiring_30d: 2, expiring_90d: 1, expired: 1 };
        cockpit.__setMockResponse(envelope(summary));

        const result = await certificatesApi.getExpirySummary();

        expect(result).toEqual(summary);
        expect(cockpit.__getLastGetPath()).toBe("/api/certificates/expiry");
    });

    it("gets the expiry timeline", async () => {
        const timeline = [{ date: "2026-12-15", count: 2, expiry_category: "warning_30d" }];
        cockpit.__setMockResponse(envelope(timeline));

        const result = await certificatesApi.getTimeline();

        expect(result).toEqual(timeline);
        expect(cockpit.__getLastGetPath()).toBe("/api/certificates/timeline");
    });

    it("downloads the PEM representation", async () => {
        cockpit.__setMockResponse(envelope("-----BEGIN CERTIFICATE-----"));

        const result = await certificatesApi.downloadPem("cert-1");

        expect(result).toBe("-----BEGIN CERTIFICATE-----");
        expect(cockpit.__getLastGetPath()).toBe("/api/certificates/cert-1/download/pem");
    });

    it("downloads the DER representation", async () => {
        cockpit.__setMockResponse(envelope("binary-blob"));

        const result = await certificatesApi.downloadDer("cert-1");

        expect(result).toBe("binary-blob");
        expect(cockpit.__getLastGetPath()).toBe("/api/certificates/cert-1/download/der");
    });
});
