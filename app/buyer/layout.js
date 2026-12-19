import "@/components/buyer/buyer.css";
import BuyerAuthGuard from "@/components/buyer/BuyerAuthGuard";

export const instant = false;

export const metadata = {
  title: "Ulavan Santhai - Buyer Portal",
  description: "Direct Farmer to Buyer Agricultural Marketplace in Tamil Nadu",
};

export default function BuyerLayout({ children }) {
  return (
    <BuyerAuthGuard>
      <div className="buyer-portal-root">{children}</div>
    </BuyerAuthGuard>
  );
}
