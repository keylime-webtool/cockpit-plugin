import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import cockpit from "cockpit";
import { IntegrationsPage } from "../IntegrationsPage";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

function renderPage() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <IntegrationsPage />
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    cockpit.__resetMock();
});

describe("IntegrationsPage", () => {
    it("lists every service next to the backend entry", async () => {
        cockpit.__setMockRoute("/api/integrations/status", envelope([
            { name: "Verifier", endpoint: "http://verifier:8888", status: "up", latency_ms: 12 },
            { name: "Registrar", endpoint: "http://registrar:8888", status: "down" },
        ]));

        renderPage();

        expect(await screen.findByText("Verifier")).toBeInTheDocument();
        expect(screen.getByText("keylime-webtool-backend")).toBeInTheDocument();
        expect(screen.getByText("Registrar")).toBeInTheDocument();
        expect(screen.getByText("http://verifier:8888")).toBeInTheDocument();
        expect(screen.getByText("12 ms")).toBeInTheDocument();
        expect(screen.getByText("DOWN")).toBeInTheDocument();
    });

    it("reports the backend as down when the status query fails", async () => {
        cockpit.__setMockRoute("/api/integrations/status", "not json");

        renderPage();

        expect(await screen.findByText("DOWN")).toBeInTheDocument();
        expect(screen.getByText("keylime-webtool-backend")).toBeInTheDocument();
        expect(screen.queryByText("Verifier")).toBeNull();
    });
});
