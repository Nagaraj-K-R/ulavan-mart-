import { redirect } from "next/navigation";

export default function AdminSubscriptionsPage() {
  redirect("/admin?tab=subscriptions");
}
