import { redirect } from "next/navigation";

export default function AdminHeroBannersPage() {
  redirect("/admin?tab=heroBanners");
}
