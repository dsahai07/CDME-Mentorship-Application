import type { Prisma } from "@prisma/client";
export function audit(
  tx: Prisma.TransactionClient,
  actorId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  metadata: Prisma.InputJsonValue = {},
) {
  return tx.auditLog.create({
    data: { actorId, action, entityType, entityId, metadata },
  });
}
