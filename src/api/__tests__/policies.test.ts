import { describe, it, expect, beforeEach } from "vitest";
import cockpit from "cockpit";
import { policiesApi } from "../policies";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

beforeEach(() => {
    cockpit.__resetMock();
});

describe("policiesApi", () => {
    it("lists policies with a search term", async () => {
        const policies = [{ id: "policy-1", name: "Strict IMA" }];
        cockpit.__setMockResponse(envelope(policies));

        const result = await policiesApi.list("strict");

        expect(result).toEqual(policies);
        expect(cockpit.__getLastGetPath()).toBe("/api/policies?search=strict");
    });

    it("lists policies without a search term", async () => {
        cockpit.__setMockResponse(envelope([]));

        await policiesApi.list();

        expect(cockpit.__getLastGetPath()).toBe("/api/policies");
    });

    it("gets a single policy", async () => {
        const policy = { id: "policy-1", name: "Strict IMA" };
        cockpit.__setMockResponse(envelope(policy));

        const result = await policiesApi.get("policy-1");

        expect(result).toEqual(policy);
        expect(cockpit.__getLastGetPath()).toBe("/api/policies/policy-1");
    });

    it("creates a policy", async () => {
        const created = { id: "policy-2", name: "New" };
        cockpit.__setMockResponse(envelope(created));

        const result = await policiesApi.create({ name: "New" });

        expect(result).toEqual(created);
        expect(cockpit.__getLastPostPath()).toBe("/api/policies");
        expect(cockpit.__getLastPostBody()).toBe('{"name":"New"}');
    });

    it("modifies a policy via PUT", async () => {
        const modified = { id: "policy-1", name: "Renamed" };
        cockpit.__setMockResponse(envelope(modified));

        const result = await policiesApi.modify("policy-1", { name: "Renamed" });

        expect(result).toEqual(modified);
        const opts = cockpit.__getLastRequestOptions();
        expect(opts.method).toBe("PUT");
        expect(opts.path).toBe("/api/policies/policy-1");
        expect(opts.body).toBe('{"name":"Renamed"}');
    });

    it("removes a policy via DELETE", async () => {
        cockpit.__setMockResponse("{}");

        await policiesApi.remove("policy-1");

        const opts = cockpit.__getLastRequestOptions();
        expect(opts.method).toBe("DELETE");
        expect(opts.path).toBe("/api/policies/policy-1");
    });

    it("gets the policy versions", async () => {
        const versions = [{ version: 2, author: "admin" }];
        cockpit.__setMockResponse(envelope(versions));

        const result = await policiesApi.getVersions("policy-1");

        expect(result).toEqual(versions);
        expect(cockpit.__getLastGetPath()).toBe("/api/policies/policy-1/versions");
    });

    it("gets the diff between two versions", async () => {
        cockpit.__setMockResponse(envelope("- old\n+ new"));

        const result = await policiesApi.getDiff("policy-1", 1, 2);

        expect(result).toBe("- old\n+ new");
        expect(cockpit.__getLastGetPath()).toBe("/api/policies/policy-1/diff?from=1&to=2");
    });

    it("rolls back a policy to a version", async () => {
        cockpit.__setMockResponse(envelope(null));

        await policiesApi.rollback("policy-1", 2);

        expect(cockpit.__getLastPostPath()).toBe("/api/policies/policy-1/rollback/2");
    });

    it("analyzes the impact of a policy", async () => {
        const impact = { unaffected: 3, may_be_affected: 1, will_fail: 0, agents: [] };
        cockpit.__setMockResponse(envelope(impact));

        const result = await policiesApi.analyzeImpact("policy-1");

        expect(result).toEqual(impact);
        expect(cockpit.__getLastPostPath()).toBe("/api/policies/policy-1/impact");
    });

    it("approves a policy change", async () => {
        cockpit.__setMockResponse(envelope(null));

        await policiesApi.approve("policy-1");

        expect(cockpit.__getLastPostPath()).toBe("/api/policies/changes/policy-1/approve");
    });

    it("gets the assignment matrix", async () => {
        cockpit.__setMockResponse(envelope([]));

        await policiesApi.getAssignmentMatrix();

        expect(cockpit.__getLastGetPath()).toBe("/api/policies/assignment-matrix");
    });
});
