import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ProviderBudget } from "./providers";

type Reservation = { allowed?: boolean; leaseId?: string; retryAt?: string };

// All provider calls require a live database lease. Failure to reach the DB fails closed.
export function createProviderBudget(userId: string, requestId: string, indexing = false): ProviderBudget {
  const admin = createSupabaseAdminClient();
  return {
    async reserve(provider, tokens) {
      const { data, error } = await admin.rpc("copilot_reserve_provider", {
        p_user: userId, p_request_id: requestId, p_provider: provider, p_tokens: tokens, p_index: indexing,
      });
      if (error) throw new Error("AI quota service unavailable.");
      const result = data as Reservation | null;
      return { leaseId: result?.allowed ? result.leaseId ?? null : null, retryAt: result?.retryAt };
    },
    async finish(provider, leaseId, outcome, delay) {
      const { error } = await admin.rpc("copilot_finish_provider", {
        p_provider: provider, p_lease: leaseId, p_outcome: outcome, p_delay: delay,
      });
      if (error) throw new Error("AI quota settlement unavailable.");
    },
  };
}
