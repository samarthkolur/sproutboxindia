import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const tx = {
    task: { create: vi.fn() },
    notification: { createMany: vi.fn() },
    productionPlan: { update: vi.fn() },
  };
  return {
    tx,
    prisma: {
      productionPlan: { findUnique: vi.fn() },
      grower: { findMany: vi.fn() },
      $transaction: vi.fn<(fn: (t: typeof tx) => unknown, opts?: unknown) => Promise<unknown>>(async (fn) => fn(tx)),
    },
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: db.prisma }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => ({ user: { role: "ADMIN" } })) }));

import { POST } from "./route";
import { TX_OPTIONS } from "@/lib/transaction";

const plan = {
  id: "plan-1",
  status: "DRAFT",
  sowDate: new Date("2026-12-06"),
  harvestDate: new Date("2026-12-16"),
  order: { cropType: "Pea Shoots" },
};

function post(body: unknown) {
  return POST(new Request("http://localhost/api/admin/allocate", { method: "POST", body: JSON.stringify(body) }));
}

describe("POST /api/admin/allocate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.prisma.productionPlan.findUnique.mockResolvedValue(plan);
    db.tx.task.create.mockImplementation(async ({ data }: { data: { growerId: string } }) => ({ id: `task-${data.growerId}` }));
  });

  it("looks growers up once outside the transaction and gives it a long timeout", async () => {
    db.prisma.grower.findMany.mockResolvedValue([
      { id: "g1", userId: "u1" },
      { id: "g2", userId: "u2" },
    ]);

    const res = await post({
      planId: "plan-1",
      allocations: [
        { growerId: "g1", trayCount: 3 },
        { growerId: "g2", trayCount: 2 },
        { growerId: "g3", trayCount: 0 },
      ],
    });

    expect(res.status).toBe(201);
    expect(db.prisma.grower.findMany).toHaveBeenCalledTimes(1);
    expect(db.prisma.grower.findMany.mock.calls[0][0].where.id.in).toEqual(["g1", "g2"]);
    expect(db.prisma.$transaction.mock.calls[0][1]).toEqual(TX_OPTIONS);
    expect(TX_OPTIONS.timeout).toBeGreaterThan(5_000);
    expect(db.tx.task.create).toHaveBeenCalledTimes(2);
    expect(db.tx.task.create.mock.calls[0][0].data.batches.create).toHaveLength(3);
    expect(db.tx.notification.createMany).toHaveBeenCalledTimes(1);
    expect(db.tx.notification.createMany.mock.calls[0][0].data.map((n: { userId: string }) => n.userId)).toEqual(["u1", "u2"]);
    expect(db.tx.productionPlan.update).toHaveBeenCalledWith({ where: { id: "plan-1" }, data: { status: "ACTIVE" } });
  });

  it("skips inactive or unknown growers and sends no empty notification batch", async () => {
    db.prisma.grower.findMany.mockResolvedValue([]);

    const res = await post({ planId: "plan-1", allocations: [{ growerId: "gone", trayCount: 4 }] });

    expect(res.status).toBe(201);
    expect(db.tx.task.create).not.toHaveBeenCalled();
    expect(db.tx.notification.createMany).not.toHaveBeenCalled();
  });

  it("refuses a plan that is no longer a draft", async () => {
    db.prisma.productionPlan.findUnique.mockResolvedValue({ ...plan, status: "ACTIVE" });

    const res = await post({ planId: "plan-1", allocations: [{ growerId: "g1", trayCount: 1 }] });

    expect(res.status).toBe(422);
    expect(db.prisma.$transaction).not.toHaveBeenCalled();
  });
});
