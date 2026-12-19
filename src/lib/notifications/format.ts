export const NOTIFICATION_PAGE_SIZE = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

export function parseNotificationCursor(value?: string | null) {
  if (!value || value.length > 180) return null;
  const parts = value.split("|");
  const [createdAt, id] = parts;
  return parts.length === 2 && TIMESTAMP.test(createdAt ?? "") && Number.isFinite(Date.parse(createdAt)) && UUID.test(id ?? "") ? { createdAt, id } : null;
}

export function notificationPresentation(kind: string, entityId: string | null) {
  const routes: Record<string, [string, string]> = {
    connection_request: ["Connection request received", "/connections"],
    connection_accepted: ["Connection request accepted", "/connections"],
    connection_declined: ["Connection request declined", "/connections"],
    booking_requested: ["Mentorship booking requested", "/bookings"],
    booking_accepted: ["Mentorship booking accepted", "/bookings"],
    booking_declined: ["Mentorship booking declined", "/bookings"],
    booking_cancelled: ["Mentorship booking cancelled", "/bookings"],
    booking_completed: ["Mentorship booking completed", "/bookings"],
    demo_booking_request: ["Free demo booking requested", "/bookings"],
    demo_booking_cancel: ["Free demo booking cancelled", "/bookings"],
    demo_booking_accept: ["Free demo booking accepted", "/bookings"],
    demo_booking_decline: ["Free demo booking declined", "/bookings"],
    demo_booking_complete: ["Free demo booking completed", "/bookings"],
    application_submitted: ["Job application received", "/dashboard/jobs"],
    application_withdrawn: ["Job application withdrawn", "/dashboard/jobs"],
    application_reviewing: ["Application is under review", "/applications"],
    application_shortlisted: ["Application shortlisted", "/applications"],
    application_rejected: ["Application rejected", "/applications"],
    pitch_deck_pending: ["Pitch-deck access requested", "/dashboard/pitch-decks"],
    pitch_deck_approved: ["Pitch-deck access approved", "/startups"],
    pitch_deck_denied: ["Pitch-deck access denied", "/startups"],
    pitch_deck_revoked: ["Pitch-deck access revoked", "/startups"],
    message_received: ["New private message", "/messages"],
    admin_case_update: ["Moderation or verification decision recorded", "/settings"],
  };
  const [title, href] = Object.hasOwn(routes, kind) ? routes[kind] : ["Account update", "/notifications"];
  // Payloads never supply links or visible text. Only validated IDs enter a fixed route.
  if (kind === "message_received" && entityId && UUID.test(entityId)) return { title, href: `${href}?conversation=${entityId}` };
  return { title, href };
}
