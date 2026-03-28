import { Router, type IRouter, type Request, type Response } from "express";
import { db, usersTable, farmerProfilesTable, restaurantProfilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetCurrentUserResponse, SetUserRoleBody, SetUserRoleResponse, UpdateUserProfileBody, UpdateUserProfileResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/users/me", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(GetCurrentUserResponse.parse({
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    profileImageUrl: user.profileImageUrl,
    role: user.role ?? null,
    onboardingCompleted: user.onboardingCompleted?.toISOString() ?? null,
  }));
});

router.put("/users/me/role", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = SetUserRoleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid role" });
    return;
  }

  const [updated] = await db
    .update(usersTable)
    .set({ role: parsed.data.role, updatedAt: new Date() })
    .where(eq(usersTable.id, req.user.id))
    .returning();

  res.json(SetUserRoleResponse.parse({
    id: updated.id,
    email: updated.email,
    firstName: updated.firstName,
    lastName: updated.lastName,
    profileImageUrl: updated.profileImageUrl,
    role: updated.role ?? null,
    onboardingCompleted: updated.onboardingCompleted?.toISOString() ?? null,
  }));
});

router.patch("/users/me", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = UpdateUserProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const [updated] = await db.update(usersTable).set(parsed.data).where(eq(usersTable.id, req.user.id)).returning();
  res.json(UpdateUserProfileResponse.parse({
    id: updated.id,
    email: updated.email ?? null,
    firstName: updated.firstName ?? null,
    lastName: updated.lastName ?? null,
    role: updated.role ?? null,
  }));
});

export default router;
