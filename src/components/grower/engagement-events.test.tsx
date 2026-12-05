import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The two grower GA4 events the A/B comparison relies on (Engagement KPI).
const trackGrowerEngagement = vi.fn();
vi.mock("@/lib/gtag", () => ({ trackGrowerEngagement: (...args: unknown[]) => trackGrowerEngagement(...args) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/shared/ImageUploader", () => ({ ImageUploader: () => null }));

import { CheckinModal } from "./CheckinModal";
import { RequestPickupButton } from "./RequestPickupButton";

function mockFetch(ok: boolean) {
  const fetchMock = vi.fn(async () => ({ ok, json: async () => (ok ? {} : { error: "No" }) }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => trackGrowerEngagement.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("grower engagement events", () => {
  it("sends checkin_submitted with the batch and day after a successful check-in", async () => {
    const fetchMock = mockFetch(true);
    render(<CheckinModal batchId="batch-1" day={3} />);
    fireEvent.click(screen.getByRole("button", { name: "Check in" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Submit check-in" })));
    await waitFor(() => expect(trackGrowerEngagement).toHaveBeenCalledWith("checkin_submitted", { batch_id: "batch-1", day: 3 }));
    expect(fetchMock).toHaveBeenCalledWith("/api/grower/checkin", expect.objectContaining({ method: "POST" }));
  });

  it("does not send checkin_submitted when the server refuses", async () => {
    mockFetch(false);
    render(<CheckinModal batchId="batch-1" day={3} />);
    fireEvent.click(screen.getByRole("button", { name: "Check in" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Submit check-in" })));
    await screen.findByText("No");
    expect(trackGrowerEngagement).not.toHaveBeenCalled();
  });

  it("sends pickup_requested with the task after a successful request", async () => {
    mockFetch(true);
    render(<RequestPickupButton taskId="task-9" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Request Pickup/ })));
    await waitFor(() => expect(trackGrowerEngagement).toHaveBeenCalledWith("pickup_requested", { task_id: "task-9" }));
  });

  it("does not send pickup_requested when the request fails", async () => {
    mockFetch(false);
    render(<RequestPickupButton taskId="task-9" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Request Pickup/ })));
    expect(trackGrowerEngagement).not.toHaveBeenCalled();
  });
});
