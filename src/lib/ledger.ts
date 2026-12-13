import "server-only";
import { db } from "./db";

export async function getBalance(userId: string) {
  const sum = await db.ledgerEntry.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  return sum._sum.amount ?? 0;
}
