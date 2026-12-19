import "server-only";

export function demoBookingConfigured() {
  return process.env.DEMO_BOOKING_ENABLED === "true" &&
    process.env.NEXT_PUBLIC_SUPABASE_URL === "https://pfqiqtftlzzotprljjin.supabase.co" &&
    process.env.RAZORPAY_TEST_MODE_ENABLED !== "true";
}
