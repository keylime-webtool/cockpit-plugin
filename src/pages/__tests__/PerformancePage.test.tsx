import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import cockpit from "cockpit";
import {
    PerformancePage,
    capacityVariant,
    CIRCUIT_BREAKER_LABELS,
    CIRCUIT_BREAKER_VARIANTS,
} from "../PerformancePage";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

beforeEach(() => {
    cockpit.__resetMock();
});

describe("PerformancePage", () => {
    it("renders verifier and registrar health from live queries", async () => {
        cockpit.__setMockRoute("/api/performance/summary", envelope({
            verifier_reachable: true,
            verifier_latency_ms: 25,
            circuit_breaker_state: "closed",
            agent_count: 5,
            estimated_attestation_rate: 4.2,
            capacity_utilization_pct: 42.5,
            database_status: "ok",
        }));
        cockpit.__setMockRoute("/api/integrations/status", envelope([
            { name: "Registrar", endpoint: "http://registrar:8888", status: "up", latency_ms: 12 },
        ]));
        cockpit.__setMockRoute("/api/agents", envelope({
            items: [],
            page: 1,
            page_size: 1,
            total_items: 5,
            total_pages: 1,
        }));

        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        render(
            <QueryClientProvider client={queryClient}>
                <PerformancePage />
            </QueryClientProvider>,
        );

        expect(await screen.findByRole("heading", { name: "System Performance", level: 1 })).toBeInTheDocument();
        expect(await screen.findAllByText("Reachable")).toHaveLength(2);
        expect(screen.getByText("12 ms")).toBeInTheDocument();
        expect(screen.getByText("5")).toBeInTheDocument();
        expect(screen.getByText("4.2/s")).toBeInTheDocument();
        expect(screen.getByText("42.5%")).toBeInTheDocument();
    });

    it("falls back to the summary when no registrar service is reported", async () => {
        cockpit.__setMockRoute("/api/performance/summary", envelope({
            verifier_reachable: false,
            verifier_latency_ms: null,
            circuit_breaker_state: "open",
            agent_count: 5,
            estimated_attestation_rate: null,
            capacity_utilization_pct: null,
            database_status: "degraded",
            registrar_reachable: false,
            registrar_latency_ms: null,
            registered_agent_count: 3,
        }));
        cockpit.__setMockRoute("/api/integrations/status", envelope([]));

        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        render(
            <QueryClientProvider client={queryClient}>
                <PerformancePage />
            </QueryClientProvider>,
        );

        expect(await screen.findAllByText("Unreachable")).toHaveLength(2);
        expect(screen.getByText("Open")).toBeInTheDocument();
        expect(screen.getByText("3")).toBeInTheDocument();
    });
});

describe("capacityVariant", () => {
    it("returns danger when utilization exceeds 90%", () => {
        expect(capacityVariant(91)).toBe("danger");
        expect(capacityVariant(100)).toBe("danger");
    });

    it("returns warning when utilization exceeds 70%", () => {
        expect(capacityVariant(71)).toBe("warning");
        expect(capacityVariant(90)).toBe("warning");
    });

    it("returns default when utilization is 70% or below", () => {
        expect(capacityVariant(70)).toBe("default");
        expect(capacityVariant(0)).toBe("default");
        expect(capacityVariant(50)).toBe("default");
    });
});

describe("CIRCUIT_BREAKER_LABELS", () => {
    it("maps closed to Closed", () => {
        expect(CIRCUIT_BREAKER_LABELS["closed"]).toBe("Closed");
    });

    it("maps open to Open", () => {
        expect(CIRCUIT_BREAKER_LABELS["open"]).toBe("Open");
    });

    it("maps half_open to Half-Open", () => {
        expect(CIRCUIT_BREAKER_LABELS["half_open"]).toBe("Half-Open");
    });
});

describe("CIRCUIT_BREAKER_VARIANTS", () => {
    it("maps closed to success", () => {
        expect(CIRCUIT_BREAKER_VARIANTS["closed"]).toBe("success");
    });

    it("maps open to danger", () => {
        expect(CIRCUIT_BREAKER_VARIANTS["open"]).toBe("danger");
    });

    it("maps half_open to warning", () => {
        expect(CIRCUIT_BREAKER_VARIANTS["half_open"]).toBe("warning");
    });
});
