import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import cockpit from "cockpit";
import { useWebSocket } from "../useWebSocket";

type MockChannel = ReturnType<typeof cockpit.channel>;

describe("useWebSocket", () => {
    let channels: MockChannel[];
    const createRealChannel = cockpit.channel;

    beforeEach(() => {
        vi.useFakeTimers();
        cockpit.__resetMock();
        channels = [];
        vi.spyOn(cockpit, "channel").mockImplementation((options) => {
            const channel = createRealChannel(options);
            channels.push(channel);
            return channel;
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("opens a websocket channel for the path", () => {
        renderHook(() => useWebSocket({ path: "/ws/events", onMessage: () => {} }));

        expect(channels).toHaveLength(1);
        expect(channels[0].__options).toMatchObject({
            payload: "websocket-stream1",
            path: "/ws/events",
        });
    });

    it("does not open a channel when disabled", () => {
        renderHook(() => useWebSocket({ path: "/ws/events", onMessage: () => {}, enabled: false }));

        expect(channels).toHaveLength(0);
    });

    it("connects when enabled after being disabled", () => {
        const { rerender } = renderHook(
            ({ enabled }: { enabled: boolean }) =>
                useWebSocket({ path: "/ws/events", onMessage: () => {}, enabled }),
            { initialProps: { enabled: false } },
        );

        rerender({ enabled: true });

        expect(channels).toHaveLength(1);
    });

    it("reports connected while the channel is open", () => {
        const { result } = renderHook(() => useWebSocket({ path: "/ws/events", onMessage: () => {} }));

        expect(result.current.connected).toBe(false);

        act(() => channels[0].__emit("ready"));

        expect(result.current.connected).toBe(true);
    });

    it("delivers parsed messages to the onMessage callback", () => {
        const onMessage = vi.fn();
        renderHook(() => useWebSocket({ path: "/ws/events", onMessage }));

        act(() => channels[0].__emit("message", undefined, '{"type":"update"}'));

        expect(onMessage).toHaveBeenCalledWith({ type: "update" });
    });

    it("uses the latest onMessage callback", () => {
        const first = vi.fn();
        const second = vi.fn();
        const { rerender } = renderHook(
            ({ onMessage }: { onMessage: (data: unknown) => void }) =>
                useWebSocket({ path: "/ws/events", onMessage }),
            { initialProps: { onMessage: first } },
        );

        rerender({ onMessage: second });
        act(() => channels[0].__emit("message", undefined, '"ping"'));

        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledWith("ping");
    });

    it("reconnects after one second and doubles the delay while disconnected", () => {
        const { result } = renderHook(() => useWebSocket({ path: "/ws/events", onMessage: () => {} }));

        act(() => channels[0].__emit("close"));
        expect(result.current.connected).toBe(false);

        act(() => vi.advanceTimersByTime(999));
        expect(channels).toHaveLength(1);

        act(() => vi.advanceTimersByTime(1));
        expect(channels).toHaveLength(2);

        act(() => channels[1].__emit("close"));
        act(() => vi.advanceTimersByTime(1999));
        expect(channels).toHaveLength(2);

        act(() => vi.advanceTimersByTime(1));
        expect(channels).toHaveLength(3);
    });

    it("resets the backoff after a successful reconnect", () => {
        renderHook(() => useWebSocket({ path: "/ws/events", onMessage: () => {} }));

        act(() => channels[0].__emit("close"));
        act(() => vi.advanceTimersByTime(1000));
        act(() => channels[1].__emit("ready"));
        act(() => channels[1].__emit("close"));

        act(() => vi.advanceTimersByTime(999));
        expect(channels).toHaveLength(2);

        act(() => vi.advanceTimersByTime(1));
        expect(channels).toHaveLength(3);
    });

    it("caps the reconnect delay at thirty seconds", () => {
        renderHook(() => useWebSocket({ path: "/ws/events", onMessage: () => {} }));

        let current = channels[0];
        const delays = [1000, 2000, 4000, 8000, 16000, 30000];
        for (const delay of delays) {
            act(() => current.__emit("close"));
            act(() => vi.advanceTimersByTime(delay));
            current = channels[channels.length - 1];
        }

        expect(channels).toHaveLength(delays.length + 1);
    });

    it("stops reconnecting after unmount and closes the channel", () => {
        const { unmount } = renderHook(() => useWebSocket({ path: "/ws/events", onMessage: () => {} }));
        const closeSpy = vi.spyOn(channels[0], "close");

        act(() => channels[0].__emit("close"));
        unmount();
        act(() => vi.advanceTimersByTime(60_000));

        expect(channels).toHaveLength(1);
        expect(closeSpy).toHaveBeenCalled();
    });

    it("closes the channel and reconnects when the path changes", () => {
        const { rerender } = renderHook(
            ({ path }: { path: string }) => useWebSocket({ path, onMessage: () => {} }),
            { initialProps: { path: "/ws/events" } },
        );
        const closeSpy = vi.spyOn(channels[0], "close");

        rerender({ path: "/ws/metrics" });

        expect(closeSpy).toHaveBeenCalled();
        expect(channels).toHaveLength(2);
        expect(channels[1].__options).toMatchObject({ path: "/ws/metrics" });
    });
});
