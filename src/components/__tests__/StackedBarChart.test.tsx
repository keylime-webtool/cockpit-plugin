import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StackedBarChart } from "../StackedBarChart";

const series = [
    { key: "successful", label: "Successful", color: "#3e8635" },
    { key: "failed", label: "Failed", color: "#c9190b" },
];

const data = [
    { hour: "10:00", successful: 4, failed: 1 },
    { hour: "11:00", successful: 2, failed: 3 },
];

describe("StackedBarChart", () => {
    it("renders one bar per series for every data point", () => {
        const { container } = render(
            <StackedBarChart title="Hourly Volume" data={data} labelKey="hour" series={series} />,
        );

        expect(screen.getByText("Hourly Volume")).toBeInTheDocument();
        expect(container.querySelectorAll("rect")).toHaveLength(data.length * series.length);
        expect(screen.getByText("Successful")).toBeInTheDocument();
        expect(screen.getByText("Failed")).toBeInTheDocument();
    });

    it("formats x-axis labels through formatLabel", () => {
        render(
            <StackedBarChart
                title="Hourly Volume"
                data={data}
                labelKey="hour"
                series={series}
                formatLabel={(raw) => `at ${raw}`}
            />,
        );

        expect(screen.getByText("at 10:00")).toBeInTheDocument();
    });

    it("renders an empty state without data", () => {
        render(<StackedBarChart title="Hourly Volume" data={[]} labelKey="hour" series={series} />);

        expect(screen.getByText("No hourly volume data")).toBeInTheDocument();
    });
});
