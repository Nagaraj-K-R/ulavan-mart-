import SellerLayoutClient from "./SellerLayoutClient";

export const instant = false;

export default function SellerLayout({ children }) {
  return <SellerLayoutClient>{children}</SellerLayoutClient>;
}
