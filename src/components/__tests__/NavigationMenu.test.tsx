import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import cockpit from "cockpit";
import { NavigationMenu } from "../NavigationMenu";

const envelope = (data: unknown) => JSON.stringify({
    success: true,
    data,
    timestamp: "",
    request_id: "",
});

function renderMenu() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <NavigationMenu />
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    cockpit.__resetMock();
    cockpit.location.path = [];
    cockpit.__setMockRoute("/api/integrations/status", envelope([]));
});

describe("NavigationMenu", () => {
    it("renders one navigation item per section", async () => {
        renderMenu();

        expect(await screen.findByText("Dashboard")).toBeInTheDocument();
        for (const label of [
            "Agents", "Attestations", "Policies", "Certificates",
            "Alerts", "Performance", "Audit Log", "Integrations", "Settings",
        ]) {
            expect(screen.getByText(label)).toBeInTheDocument();
        }
    });

    it("marks the current page active", async () => {
        cockpit.location.path = ["agents"];
        renderMenu();

        await screen.findByText("Dashboard");
        expect(screen.getByText("Agents").closest("a")).toHaveAttribute("aria-current", "page");
        expect(screen.getByText("Policies").closest("a")).not.toHaveAttribute("aria-current");
    });

    it("navigates when an item is clicked", async () => {
        const goSpy = vi.spyOn(cockpit.location, "go");
        renderMenu();

        fireEvent.click(await screen.findByText("Policies"));

        expect(goSpy).toHaveBeenCalledWith(["policies"]);
        goSpy.mockRestore();
    });

    it("shows the count of degraded integrations", async () => {
        cockpit.__setMockRoute("/api/integrations/status", envelope([
            { name: "Verifier", endpoint: "http://verifier:8888", status: "up" },
            { name: "Registrar", endpoint: "http://registrar:8888", status: "down" },
        ]));
        renderMenu();

        expect(await screen.findByText("1")).toBeInTheDocument();
    });

    it("shows no count when every integration is up", async () => {
        cockpit.__setMockRoute("/api/integrations/status", envelope([
            { name: "Verifier", endpoint: "http://verifier:8888", status: "up" },
        ]));
        renderMenu();

        await screen.findByText("Integrations");
        expect(screen.queryByText("1")).toBeNull();
    });

    it("shows a count when the backend is unreachable", async () => {
        cockpit.__setMockRoute("/api/integrations/status", "not json");
        renderMenu();

        expect(await screen.findByText("1")).toBeInTheDocument();
    });
});
