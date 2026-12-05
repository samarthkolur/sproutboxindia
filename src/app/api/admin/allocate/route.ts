import { auth } from "@/lib/auth";
import { fail, ok, parseError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { allocateSchema } from "@/lib/schemas";
import { TX_OPTIONS } from "@/lib/transaction";

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return fail("Unauthorized", "UNAUTHORIZED", 401);
    }

    const input = allocateSchema.parse(await request.json());
    const plan = await prisma.productionPlan.findUnique({
      where: { id: input.planId },
      include: { order: true },
    });

    if (!plan) return fail("Production plan not found", "NOT_FOUND", 404);
    if (plan.status !== "DRAFT") {
      return fail("Production plan is not in DRAFT status", "VALIDATION_ERROR", 422);
    }

    // Look growers up once, before the transaction, so it only holds the writes.
    const wanted = input.allocations.filter((allocation) => allocation.trayCount > 0);
    const growers = await prisma.grower.findMany({
      where: { id: { in: wanted.map((allocation) => allocation.growerId) }, isActive: true },
      select: { id: true, userId: true },
    });
    const growerById = new Map(growers.map((grower) => [grower.id, grower]));
    const allocations = wanted.filter((allocation) => growerById.has(allocation.growerId));

    const harvestBy = plan.harvestDate.toLocaleDateString("en-IN", { month: "short", day: "numeric" });

    const result = await prisma.$transaction(async (tx) => {
      const tasks = [];

      for (const allocation of allocations) {
        const task = await tx.task.create({
          data: {
            planId: input.planId,
            growerId: allocation.growerId,
            cropType: plan.order.cropType,
            trayCount: allocation.trayCount,
            sowDate: plan.sowDate,
            harvestDate: plan.harvestDate,
            batches: {
              create: Array.from({ length: allocation.trayCount }, (_, index) => ({
                trayNumber: index + 1,
              })),
            },
          },
          include: { batches: true },
        });
        tasks.push(task);
      }

      // Notify each grower of their new task, in one query.
      if (allocations.length > 0) {
        await tx.notification.createMany({
          data: allocations.map((allocation) => ({
            userId: growerById.get(allocation.growerId)!.userId,
            title: "New trays assigned 🌱",
            message: `You have been assigned ${allocation.trayCount} ${plan.order.cropType} tray${
              allocation.trayCount > 1 ? "s" : ""
            } to sow. Harvest by ${harvestBy}.`,
            type: "TASK_ASSIGNED" as const,
          })),
        });
      }

      // Mark production plan as ACTIVE after allocation
      await tx.productionPlan.update({
        where: { id: input.planId },
        data: { status: "ACTIVE" },
      });

      return tasks;
    }, TX_OPTIONS);

    return ok(result, 201);
  } catch (error) {
    return parseError(error);
  }
}
