import OnboardingAuthGuard from "@/components/onboarding/OnboardingAuthGuard";

export default function OnboardingLayout({ children }) {
  return <OnboardingAuthGuard>{children}</OnboardingAuthGuard>;
}

