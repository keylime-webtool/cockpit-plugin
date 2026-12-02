import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ExpiryBarChart } from "../ExpiryBarChart";
import type { CertificateTimelineEntry } from "../../types";

const timeline: CertificateTimelineEntry[] = [
    { date: "2026-12-15", count: 2, expiry_category: "warning_30d" },
    { date: "2026-12-20", count: 4, expiry_category: "valid" },
    { date: "2027-01-05", count: 1, expiry_category: "expired" },
];

describe("ExpiryBarChart", () => {
    it("renders one bar per timeline entry with the expiry legend", () => {
        const { container } = render(<ExpiryBarChart data={timeline} />);

        expect(screen.getByText("90-Day Expiry Timeline")).toBeInTheDocument();
        expect(container.querySelectorAll("rect")).toHaveLength(timeline.length);
        expect(screen.getByText("Valid")).toBeInTheDocument();
        expect(screen.getByText("30-day warning")).toBeInTheDocument();
        expect(screen.getByText("Expired")).toBeInTheDocument();
    });

    it("renders an empty state without timeline data", () => {
        render(<ExpiryBarChart data={[]} />);

        expect(screen.getByText("No timeline data available")).toBeInTheDocument();
    });
});
