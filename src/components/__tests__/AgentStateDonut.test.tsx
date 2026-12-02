import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AgentStateDonut } from "../AgentStateDonut";
import type { Agent } from "../../types";

function makeAgent(id: string, state: string, mode: string): Agent {
    return {
        id,
        ip: "192.0.2.10",
        port: 9002,
        state: state as Agent["state"],
        attestation_mode: mode,
        last_attestation: "2026-12-01T10:00:00Z",
        failure_count: 0,
        assigned_policy: null,
        mb_policy: null,
    };
}

describe("AgentStateDonut", () => {
    it("renders one segment per state and mode combination", () => {
        const { container } = render(
            <AgentStateDonut agents={[
                makeAgent("a1", "PASS", "Push"),
                makeAgent("a2", "PASS", "Push"),
                makeAgent("a3", "FAIL", "Pull"),
            ]} />,
        );

        expect(screen.getByText("Agent State Distribution")).toBeInTheDocument();
        expect(container.querySelectorAll("path")).toHaveLength(2);
        expect(screen.getByText("PASS (Push)")).toBeInTheDocument();
        expect(screen.getByText("FAIL (Pull)")).toBeInTheDocument();
    });

    it("falls back to a neutral color for unmapped states", () => {
        const { container } = render(
            <AgentStateDonut agents={[makeAgent("a1", "registered", "Push")]} />,
        );

        expect(container.querySelector("path")?.getAttribute("fill")).toBe("#8a8d90");
        expect(screen.getByText("registered (Push)")).toBeInTheDocument();
    });

    it("renders nothing without agents", () => {
        const { container } = render(<AgentStateDonut agents={[]} />);

        expect(screen.queryByText("Agent State Distribution")).toBeNull();
        expect(container.textContent).toBe("");
    });
});
