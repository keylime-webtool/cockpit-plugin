import { describe, it, expect, beforeEach } from "vitest";
import cockpit from "cockpit";
import { settingsApi } from "../settings";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

beforeEach(() => {
    cockpit.__resetMock();
});

describe("settingsApi", () => {
    it("gets the keylime settings", async () => {
        const settings = { require_ek_cert: "True" };
        cockpit.__setMockResponse(envelope(settings));

        const result = await settingsApi.getKeylimeSettings();

        expect(result).toEqual(settings);
        expect(cockpit.__getLastGetPath()).toBe("/api/settings/keylime");
    });

    it("modifies the keylime settings via PUT", async () => {
        cockpit.__setMockResponse(envelope(null));

        await settingsApi.modifyKeylimeSettings({ require_ek_cert: "False" });

        const opts = cockpit.__getLastRequestOptions();
        expect(opts.method).toBe("PUT");
        expect(opts.path).toBe("/api/settings/keylime");
        expect(opts.body).toBe('{"require_ek_cert":"False"}');
    });

    it("gets the certificate settings", async () => {
        const settings = { ca_cert_path: "/etc/keylime" };
        cockpit.__setMockResponse(envelope(settings));

        const result = await settingsApi.getCertificateSettings();

        expect(result).toEqual(settings);
        expect(cockpit.__getLastGetPath()).toBe("/api/settings/certificates");
    });

    it("modifies the certificate settings via PUT", async () => {
        cockpit.__setMockResponse(envelope(null));

        await settingsApi.modifyCertificateSettings({ ca_cert_path: "/etc/other" });

        const opts = cockpit.__getLastRequestOptions();
        expect(opts.method).toBe("PUT");
        expect(opts.path).toBe("/api/settings/certificates");
        expect(opts.body).toBe('{"ca_cert_path":"/etc/other"}');
    });
});
