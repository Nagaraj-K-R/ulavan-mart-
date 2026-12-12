import OnboardingAuthGuard from "@/components/onboarding/OnboardingAuthGuard";

export const instant = false;

export default function OnboardingLayout({ children }) {
  return <OnboardingAuthGuard>{children}</OnboardingAuthGuard>;
}

