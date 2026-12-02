import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import cockpit from "cockpit";
import { App } from "../App";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

const integrations = [
    { name: "Verifier", endpoint: "http://verifier:8888", status: "up", latency_ms: 12 },
    { name: "Registrar", endpoint: "http://registrar:8888", status: "down" },
];

const agents = {
    items: [
        {
            id: "agent-1",
            ip: "192.0.2.10",
            port: 9002,
            state: "PASS",
            attestation_mode: "Push",
            last_attestation: "2026-12-01T10:00:00Z",
            failure_count: 0,
        },
        {
            id: "agent-2",
            ip: "192.0.2.11",
            port: 9002,
            state: "FAIL",
            attestation_mode: "Pull",
            last_attestation: "2026-12-01T10:05:00Z",
            failure_count: 3,
        },
    ],
    page: 1,
    page_size: 50,
    total_items: 2,
    total_pages: 1,
};

const agentDetail = {
    ...agents.items[0],
    regcount: 2,
    accept_tpm_encryption_algs: ["rsa"],
    accept_tpm_hash_algs: ["sha256"],
    accept_tpm_signing_algs: ["rsassa"],
};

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

const attestationSummary = {
    total_successful: 90,
    total_failed: 6,
    total_timed_out: 3,
    average_latency_ms: 150,
    success_rate: 90.0,
};

const timeline = [
    { hour: "2026-12-01T10:00:00Z", successful: 8, failed: 1, timed_out: 1 },
    { hour: "2026-12-01T11:00:00Z", successful: 6, failed: 2, timed_out: 0 },
];

const alertSummary = {
    critical: 2,
    warnings: 1,
    info: 3,
    active_alerts: 4,
    active_critical: 1,
};

const alerts = {
    items: [
        {
            id: "alert-1",
            type: "attestation_failure",
            severity: "critical",
            state: "new",
            description: "Agent quote validation failed",
            created_timestamp: "2026-12-01T09:00:00Z",
        },
        {
            id: "alert-2",
            type: "cert_expiry",
            severity: "warning",
            state: "resolved",
            description: "AK certificate expires soon",
            created_timestamp: "2026-12-01T08:00:00Z",
        },
    ],
    page: 1,
    page_size: 25,
    total_items: 2,
    total_pages: 1,
};

const policies = [
    { id: "policy-1", name: "Strict IMA", kind: "ima", checksum: "abc123", assigned_agents: 3 },
    { id: "policy-2", name: "Boot Baseline", kind: "measured_boot", checksum: "", assigned_agents: 1 },
];

const certificates = {
    items: [
        {
            id: "cert-1",
            subject_dn: "CN=agent-1 AK",
            type: "ak",
            status: "valid",
            not_after: "2027-06-01T00:00:00Z",
        },
        {
            id: "cert-2",
            subject_dn: "CN=agent-2 EK",
            type: "ek",
            status: "expired",
            not_after: "2026-11-01T00:00:00Z",
        },
    ],
    page: 1,
    page_size: 25,
    total_items: 2,
    total_pages: 1,
};

const certificateDetail = {
    ...certificates.items[0],
    issuer_dn: "CN=keylime-ca",
    serial_number: "0A1B2C",
    not_before: "2025-06-01T00:00:00Z",
    public_key_algorithm: "RSA",
    public_key_size: 2048,
    validation_status: "valid",
};

const certificateSummary = {
    valid: 4,
    expiring_30d: 2,
    expiring_90d: 1,
    expired: 1,
    total: 8,
    timeline_90d: [],
};

const certificateTimeline = [
    { date: "2026-12-15", count: 2, expiry_category: "warning_30d" },
    { date: "2026-12-20", count: 4, expiry_category: "valid" },
];

const performanceSummary = {
    verifier_reachable: true,
    verifier_latency_ms: 25,
    circuit_breaker_state: "closed",
    agent_count: 5,
    estimated_attestation_rate: 4.2,
    capacity_utilization_pct: 42.5,
    database_status: "ok",
    registrar_reachable: true,
    registrar_latency_ms: 12,
    registered_agent_count: 5,
};

const auditLog = {
    items: [
        {
            id: "entry-1",
            timestamp: "2026-12-01T09:30:00Z",
            actor: "admin",
            action: "update_policy",
            resource_type: "policy",
            resource_id: "policy-1",
            result: "success",
            severity: "info",
        },
    ],
    page: 1,
    page_size: 25,
    total_items: 1,
    total_pages: 1,
};

function mockCommonRoutes() {
    cockpit.__setMockRoute("/api/integrations/status", envelope(integrations));
    cockpit.__setMockRoute("/api/agents", envelope(agents));
    cockpit.__setMockRoute("/api/agents/agent-1", envelope(agentDetail));
    cockpit.__setMockRoute("/api/kpis", envelope(kpis));
    cockpit.__setMockRoute("/api/attestations/summary", envelope(attestationSummary));
    cockpit.__setMockRoute("/api/attestations/timeline", envelope(timeline));
    cockpit.__setMockRoute("/api/alerts/summary", envelope(alertSummary));
    cockpit.__setMockRoute("/api/alerts", envelope(alerts));
    cockpit.__setMockRoute("/api/policies", envelope(policies));
    cockpit.__setMockRoute("/api/certificates", envelope(certificates));
    cockpit.__setMockRoute("/api/certificates/cert-1", envelope(certificateDetail));
    cockpit.__setMockRoute("/api/certificates/expiry", envelope(certificateSummary));
    cockpit.__setMockRoute("/api/certificates/timeline", envelope(certificateTimeline));
    cockpit.__setMockRoute("/api/performance/summary", envelope(performanceSummary));
    cockpit.__setMockRoute("/api/audit-log", envelope(auditLog));
}

function renderAppAt(path: string[]) {
    cockpit.location.path = path;
    return render(<App />);
}

beforeEach(() => {
    cockpit.__resetMock();
    cockpit.location.path = [];
    mockCommonRoutes();
});

describe("App routing", () => {
    it("shows a loading state until the session is initialized", () => {
        renderAppAt([]);

        expect(screen.getByText("Loading...")).toBeInTheDocument();
    });

    it("renders the dashboard with fleet KPIs at the root", async () => {
        renderAppAt([]);

        expect(await screen.findByRole("heading", { name: "Dashboard", level: 1 })).toBeInTheDocument();
        expect(await screen.findByText("Agent State Distribution")).toBeInTheDocument();
        expect(screen.getByText("Total Agents")).toBeInTheDocument();
        expect(screen.getByText("7")).toBeInTheDocument();
        expect(screen.getByText("90.00%")).toBeInTheDocument();
        expect(screen.getByText("Attestation Success Rate (30d)")).toBeInTheDocument();
    });

    it("renders the agents table with search filtering", async () => {
        renderAppAt(["agents"]);

        expect(await screen.findByText("agent-1")).toBeInTheDocument();
        expect(screen.getByText("192.0.2.10:9002")).toBeInTheDocument();
        expect(screen.getByText("Manage and monitor Keylime agents across your fleet")).toBeInTheDocument();

        fireEvent.change(screen.getByPlaceholderText(/Search by UUID/), { target: { value: "agent-2" } });

        expect(screen.queryByText("agent-1")).toBeNull();
        expect(screen.getByText("agent-2")).toBeInTheDocument();

        fireEvent.click(screen.getByText("Show All Agents"));

        expect(screen.getByText("agent-1")).toBeInTheDocument();
        expect(screen.getByText("agent-2")).toBeInTheDocument();
    });

    it("filters agents by state and mode", async () => {
        renderAppAt(["agents"]);

        expect(await screen.findByText("agent-1")).toBeInTheDocument();
        expect(screen.getByText("agent-2")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "All states" }));
        fireEvent.click(await screen.findByRole("option", { name: "PASS" }));

        expect(screen.getByText("agent-1")).toBeInTheDocument();
        expect(screen.queryByText("agent-2")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "All modes" }));
        fireEvent.click(await screen.findByRole("option", { name: "Pull" }));

        expect(screen.queryByText("agent-1")).toBeNull();
        expect(screen.queryByText("agent-2")).toBeNull();
    });

    it("navigates to the agent detail page", async () => {
        const goSpy = vi.spyOn(cockpit.location, "go");
        renderAppAt(["agents"]);

        fireEvent.click(await screen.findByText("agent-1"));

        expect(goSpy).toHaveBeenCalledWith(["agents", "agent-1"]);
        goSpy.mockRestore();
    });

    it("renders the agent detail page for an id", async () => {
        renderAppAt(["agents", "agent-1"]);

        expect(await screen.findByRole("heading", { name: "Agent agent-1", level: 1 })).toBeInTheDocument();
        expect(screen.getByText("Registration Count")).toBeInTheDocument();
        expect(screen.getByText("rsa")).toBeInTheDocument();
        expect(screen.getByText("sha256")).toBeInTheDocument();
        expect(screen.getByText("rsassa")).toBeInTheDocument();
    });

    it("renders the attestations page", async () => {
        renderAppAt(["attestations"]);

        expect(await screen.findByRole("heading", { name: "Attestations", level: 1 })).toBeInTheDocument();
        expect(await screen.findByText("90")).toBeInTheDocument();
        expect(screen.getByText("Hourly Volume")).toBeInTheDocument();
    });

    it("renders the policies page with formatted kinds", async () => {
        renderAppAt(["policies"]);

        expect(await screen.findByText("Strict IMA")).toBeInTheDocument();
        expect(screen.getByText("IMA")).toBeInTheDocument();
        expect(screen.getByText("Measured Boot")).toBeInTheDocument();
        expect(screen.getByText("Boot Baseline")).toBeInTheDocument();
    });

    it("renders the certificates page", async () => {
        renderAppAt(["certificates"]);

        expect(await screen.findByRole("heading", { name: "Certificates", level: 1 })).toBeInTheDocument();
        expect(await screen.findByText("CN=agent-1 AK")).toBeInTheDocument();
        expect(screen.getByText("90-Day Expiry Timeline")).toBeInTheDocument();
    });

    it("navigates to the certificate detail page", async () => {
        const goSpy = vi.spyOn(cockpit.location, "go");
        renderAppAt(["certificates"]);

        fireEvent.click(await screen.findByText("CN=agent-1 AK"));

        expect(goSpy).toHaveBeenCalledWith(["certificates", "cert-1"]);
        goSpy.mockRestore();
    });

    it("renders the certificate detail page for an id", async () => {
        renderAppAt(["certificates", "cert-1"]);

        expect(await screen.findByRole("heading", { name: "CN=agent-1 AK", level: 1 })).toBeInTheDocument();
        expect(screen.getByText("RSA (2048 bits)")).toBeInTheDocument();
        expect(screen.getByText("0A1B2C")).toBeInTheDocument();
    });

    it("renders the alerts page", async () => {
        renderAppAt(["alerts"]);

        expect(await screen.findByRole("heading", { name: "Alerts", level: 1 })).toBeInTheDocument();
        expect(await screen.findByText("Agent quote validation failed")).toBeInTheDocument();
        expect(screen.getByText("attestation failure")).toBeInTheDocument();
        expect(screen.getByText("cert expiry")).toBeInTheDocument();
    });

    it("renders the performance page", async () => {
        renderAppAt(["performance"]);

        expect(await screen.findByRole("heading", { name: "System Performance", level: 1 })).toBeInTheDocument();
        expect(await screen.findByText("Reachable")).toBeInTheDocument();
        expect(screen.getByText("Unreachable")).toBeInTheDocument();
        expect(screen.getByText("Closed")).toBeInTheDocument();
        expect(screen.getByText("4.2/s")).toBeInTheDocument();
        expect(screen.getByText("42.5%")).toBeInTheDocument();
    });

    it("renders the audit log page", async () => {
        renderAppAt(["audit"]);

        expect(await screen.findByRole("heading", { name: "Audit Log", level: 1 })).toBeInTheDocument();
        expect(await screen.findByText("update policy")).toBeInTheDocument();
        expect(screen.getByText("admin")).toBeInTheDocument();
        expect(screen.getByText("policy/policy-1")).toBeInTheDocument();
    });

    it("renders the integrations page including the backend row", async () => {
        renderAppAt(["integrations"]);

        expect(await screen.findByRole("heading", { name: "Integrations", level: 1 })).toBeInTheDocument();
        expect(await screen.findByText("keylime-webtool-backend")).toBeInTheDocument();
        expect(screen.getByText("Registrar")).toBeInTheDocument();
        expect(screen.getByText("DOWN")).toBeInTheDocument();
    });

    it("renders the settings page", async () => {
        renderAppAt(["settings"]);

        expect(await screen.findByRole("heading", { name: "Settings", level: 1 })).toBeInTheDocument();
        expect(screen.getByText("Settings management is under development.")).toBeInTheDocument();
    });

    it("renders the not found page for unknown routes", async () => {
        renderAppAt(["does-not-exist"]);

        expect(await screen.findByRole("heading", { name: "Page Not Found", level: 1 })).toBeInTheDocument();
        expect(screen.getByText("The page you are looking for does not exist.")).toBeInTheDocument();
    });

    it("returns to the dashboard from the not found page", async () => {
        const goSpy = vi.spyOn(cockpit.location, "go");
        renderAppAt(["does-not-exist"]);

        fireEvent.click(await screen.findByText("Go to Dashboard"));

        expect(goSpy).toHaveBeenCalledWith([]);
        goSpy.mockRestore();
    });
});
