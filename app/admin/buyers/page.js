import { redirect } from "next/navigation";

export default function AdminBuyersPage() {
  redirect("/admin?tab=buyers");
}
