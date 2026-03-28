import { type Request, type Response, type NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

type Role = "farmer" | "restaurant" | "admin";

export function requireRole(...allowedRoles: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, req.user.id));
    const userRole = user?.role as Role | null | undefined;

    if (!userRole || !allowedRoles.includes(userRole)) {
      res.status(403).json({
        error: "Forbidden",
        message: `This action requires role: ${allowedRoles.join(" or ")}. Your role: ${userRole ?? "none"}`,
      });
      return;
    }

    next();
  };
}
