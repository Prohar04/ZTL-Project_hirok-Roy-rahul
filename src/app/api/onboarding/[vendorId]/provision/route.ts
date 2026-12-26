import { apiHandler } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";
import { resumeOnboarding } from "@/lib/vendors/onboarding";

export const maxDuration = 60;

export const POST = apiHandler(
  async (_request: Request, { params }: { params: Promise<{ vendorId: string }> }) => {
    const ctx = await requireContext("vendor.edit");
    const { message } = await resumeOnboarding(ctx, (await params).vendorId);
    return { message };
  },
);
