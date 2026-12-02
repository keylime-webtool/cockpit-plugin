import { describe, it, expect, beforeEach } from "vitest";
import cockpit from "cockpit";
import { agentsApi } from "../agents";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

beforeEach(() => {
    cockpit.__resetMock();
});

describe("agentsApi", () => {
    it("lists agents with pagination params", async () => {
        const page = { items: [], page: 2, page_size: 50, total_items: 0, total_pages: 0 };
        cockpit.__setMockResponse(envelope(page));

        const result = await agentsApi.list({ page: 2, per_page: 50 });

        expect(result).toEqual(page);
        expect(cockpit.__getLastGetPath()).toBe("/api/agents?page=2&per_page=50");
    });

    it("lists agents without params", async () => {
        cockpit.__setMockResponse(envelope({ items: [] }));

        await agentsApi.list();

        expect(cockpit.__getLastGetPath()).toBe("/api/agents");
    });

    it("gets a single agent", async () => {
        const agent = { id: "agent-1", state: "PASS" };
        cockpit.__setMockResponse(envelope(agent));

        const result = await agentsApi.get("agent-1");

        expect(result).toEqual(agent);
        expect(cockpit.__getLastGetPath()).toBe("/api/agents/agent-1");
    });

    it("searches agents by query", async () => {
        cockpit.__setMockResponse(envelope([]));

        await agentsApi.search("web");

        expect(cockpit.__getLastGetPath()).toBe("/api/agents/search?q=web");
    });

    it("performs an action on an agent", async () => {
        cockpit.__setMockResponse(envelope(null));

        await agentsApi.performAction("agent-1", "retry");

        expect(cockpit.__getLastPostPath()).toBe("/api/agents/agent-1/actions/retry");
    });

    it("sends a bulk action with agent ids", async () => {
        cockpit.__setMockResponse(envelope(null));

        await agentsApi.bulkAction("restart", ["agent-1", "agent-2"]);

        expect(cockpit.__getLastPostPath()).toBe("/api/agents/bulk");
        expect(cockpit.__getLastPostBody()).toBe('{"action":"restart","agent_ids":["agent-1","agent-2"]}');
    });

    it("gets the agent timeline", async () => {
        cockpit.__setMockResponse(envelope([]));

        await agentsApi.getTimeline("agent-1");

        expect(cockpit.__getLastGetPath()).toBe("/api/agents/agent-1/timeline");
    });

    it("gets the agent PCR values", async () => {
        const pcr = { hash_alg: "sha256", pcrs: { "0": "abc" } };
        cockpit.__setMockResponse(envelope(pcr));

        const result = await agentsApi.getPcrValues("agent-1");

        expect(result).toEqual(pcr);
        expect(cockpit.__getLastGetPath()).toBe("/api/agents/agent-1/pcr");
    });

    it("gets the agent IMA log", async () => {
        const imaLog = { entries: [] };
        cockpit.__setMockResponse(envelope(imaLog));

        const result = await agentsApi.getImaLog("agent-1");

        expect(result).toEqual(imaLog);
        expect(cockpit.__getLastGetPath()).toBe("/api/agents/agent-1/ima-log");
    });

    it("gets the agent boot log", async () => {
        const bootLog = { entries: [] };
        cockpit.__setMockResponse(envelope(bootLog));

        const result = await agentsApi.getBootLog("agent-1");

        expect(result).toEqual(bootLog);
        expect(cockpit.__getLastGetPath()).toBe("/api/agents/agent-1/boot-log");
    });

    it("gets the agent certificates", async () => {
        const certificates = [{ type: "aik" }];
        cockpit.__setMockResponse(envelope(certificates));

        const result = await agentsApi.getCertificates("agent-1");

        expect(result).toEqual(certificates);
        expect(cockpit.__getLastGetPath()).toBe("/api/agents/agent-1/certificates");
    });

    it("gets raw agent data without a source", async () => {
        cockpit.__setMockResponse(envelope({}));

        await agentsApi.getRaw("agent-1");

        expect(cockpit.__getLastGetPath()).toBe("/api/agents/agent-1/raw");
    });

    it("gets raw agent data for a specific source", async () => {
        cockpit.__setMockResponse(envelope({}));

        await agentsApi.getRaw("agent-1", "ima");

        expect(cockpit.__getLastGetPath()).toBe("/api/agents/agent-1/raw/ima");
    });
});
