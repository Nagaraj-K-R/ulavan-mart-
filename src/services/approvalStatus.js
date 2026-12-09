/**
 * Centralized Role Onboarding & Admin Approval Resolver
 * Mirrors web `app/get-started/page.js` and `app/seller/layout.js` approval logic
 * consistently for both Buyer and Seller workflows.
 */

export function resolveRoleApproval(user, role = 'seller') {
  const isSeller = role === 'seller';

  if (isSeller) {
    const rawStatus = user?.sellerStatus || user?.sellerProfileStatus || null;
    const normStatus = String(rawStatus || '').trim().toLowerCase();
    const isRejected = normStatus === 'rejected';
    const isSuspended = normStatus === 'suspended';
    const onboarded = Boolean(
      user?.sellerPaid ||
        user?.sellerApproved === true ||
        ['approved', 'active'].includes(normStatus) ||
        isRejected ||
        isSuspended
    );
    const approved =
      onboarded &&
      !isRejected &&
      !isSuspended &&
      (user?.sellerApproved === true ||
        normStatus === 'approved' ||
        normStatus === 'active');

    const status = !onboarded
      ? null
      : approved
        ? 'Approved'
        : rawStatus || 'Pending Review';

    const buttonText = !onboarded
      ? 'Complete Seller Form (5 Steps)'
      : approved
        ? 'Open Seller Dashboard'
        : isRejected
          ? 'Application Rejected'
          : isSuspended
            ? 'Account Suspended'
            : 'Awaiting Admin Approval';

    const noticeMessage = isRejected
      ? 'Your Seller application was rejected by the Admin. Please contact support.'
      : isSuspended
        ? 'Your Seller account has been suspended by the Admin.'
        : 'Your Seller account is awaiting Admin approval. You can access the Seller Dashboard only after the Admin approves your application.';

    return {
      role: 'seller',
      onboarded,
      approved,
      blocked: onboarded && !approved,
      isRejected,
      isSuspended,
      status,
      badgeText: !onboarded
        ? 'Step 1 to 5 Required'
        : approved
          ? 'Verified Plan Active'
          : rawStatus || 'Pending Review',
      badgeBg: !onboarded
        ? '#174B35'
        : approved
          ? '#059669'
          : isRejected || isSuspended
            ? '#DC2626'
            : '#D97706',
      buttonText,
      buttonBg: !onboarded
        ? '#174B35'
        : approved
          ? '#174B35'
          : isRejected || isSuspended
            ? '#DC2626'
            : '#D97706',
      noticeMessage,
    };
  }

  // Buyer role status resolution
  const rawStatus = user?.buyerStatus || user?.buyerProfileStatus || null;
  const normStatus = String(rawStatus || '').trim().toLowerCase();
  const isRejected = normStatus === 'rejected';
  const isSuspended = normStatus === 'suspended';
  const onboarded = Boolean(
    user?.buyerOnboarded ||
      user?.buyerPaid ||
      user?.buyerApproved === true ||
      ['approved', 'active', 'pending review', 'pending_review'].includes(normStatus) ||
      isRejected ||
      isSuspended
  );

  const approved =
    onboarded &&
    !isRejected &&
    !isSuspended &&
    (user?.buyerApproved === true ||
      normStatus === 'approved' ||
      normStatus === 'active');

  const status = !onboarded
    ? null
    : approved
      ? 'Approved'
      : rawStatus || 'Pending Review';

  const buttonText = !onboarded
    ? 'Complete Buyer Form (5 Steps)'
    : approved
      ? (user?.buyerPaid ? 'Explore Marketplace' : 'Proceed to Payment (Step 5)')
      : isRejected
        ? 'Application Rejected'
        : isSuspended
          ? 'Account Suspended'
          : 'Awaiting Admin Approval';

  const noticeMessage = isRejected
    ? 'Your Buyer application was rejected by the Admin. Please contact support.'
    : isSuspended
      ? 'Your Buyer account is currently suspended by the Admin.'
      : 'Your Buyer account is awaiting Admin approval. Marketplace access activates once the Admin approves your account.';

  return {
    role: 'buyer',
    onboarded,
    approved,
    blocked: onboarded && !approved,
    isRejected,
    isSuspended,
    status,
    badgeText: !onboarded
      ? 'Step 1 to 4 Required'
      : approved
        ? 'Verified Plan Active'
        : rawStatus || 'Pending Review',
    badgeBg: !onboarded
      ? '#174B35'
      : approved
        ? '#059669'
        : isRejected || isSuspended
          ? '#DC2626'
          : '#D97706',
    buttonText,
    buttonBg: !onboarded
      ? '#174B35'
      : approved
        ? '#174B35'
        : isRejected || isSuspended
          ? '#DC2626'
          : '#D97706',
    noticeMessage,
  };
}

