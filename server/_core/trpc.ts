import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import {
  hasRolePermission,
  isAuthStrictlyRequired,
  type EngineeringRole,
  type ROLE_PERMISSIONS,
} from "../services/authRbac";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

type PermissionKey = keyof (typeof ROLE_PERMISSIONS)["admin"];

export function requireEngineeringPermission(permission: PermissionKey) {
  return t.procedure.use(
    t.middleware(async ({ ctx, next }) => {
      if (!ctx.user) {
        if (isAuthStrictlyRequired()) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "请先登录 Recon AI 工程账号后再执行此操作（REQUIRE_AUTH=true）。",
          });
        }
        // Demo-compatible mode when REQUIRE_AUTH is not strictly enabled
        return next({ ctx });
      }

      const engRole = (ctx.user.engineeringRole || "rge") as EngineeringRole;
      if (!hasRolePermission(engRole, permission)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: `当前角色 (${engRole}) 无权执行该操作（需要权限: ${permission}）。`,
        });
      }

      return next({ ctx });
    })
  );
}

export const viewerProcedure = requireEngineeringPermission("canView");
export const pilotProcedure = requireEngineeringPermission("canFlyAndUpload");
export const reviewerProcedure = requireEngineeringPermission("canReviewFindings");
export const rgeProcedure = requireEngineeringPermission("canSignOffRge");
export const orgAdminProcedure = requireEngineeringPermission("canManageOrg");
