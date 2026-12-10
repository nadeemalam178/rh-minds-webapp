import { redirect } from "next/navigation";

export default function LeaveHolidaysRedirectPage() {
  redirect("/dashboard/leave");
}
