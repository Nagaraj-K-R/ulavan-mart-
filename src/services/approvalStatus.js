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
      user?.sellerOnboarded ||
      user?.sellerPaid ||
      user?.sellerApproved === true ||
      ['approved', 'active', 'pending review', 'pending_review'].includes(normStatus) ||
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
    const paid = Boolean(user?.sellerPaid) && !isRejected && !isSuspended;

    const status = !onboarded
      ? null
      : approved
        ? paid
          ? 'Approved'
          : 'Payment Requested'
        : rawStatus || 'Pending Review';

    const buttonText = !onboarded
      ? 'Start as a Seller'
      : approved
        ? paid
          ? 'Open Seller Dashboard'
          : 'Complete Payment (Step 5)'
        : isRejected
          ? 'Application Rejected'
          : isSuspended
            ? 'Account Suspended'
            : 'Under Verification · Preview';

    const noticeMessage = isRejected
      ? 'Your Seller application was rejected by the Admin. Please contact support.'
      : isSuspended
        ? 'Your Seller account has been suspended by the Admin.'
        : 'Your Seller account is awaiting Admin approval. You can preview Seller Home while your application is reviewed.';

    return {
      role: 'seller',
      onboarded,
      approved,
      paid,
      blocked: onboarded && !approved,
      isRejected,
      isSuspended,
      status,
      badgeText: !onboarded
        ? 'Step 1 to 5 Required'
        : approved
          ? paid
            ? 'Verified Plan Active'
            : 'Payment Requested'
          : rawStatus || 'Pending Review',
      badgeBg: !onboarded
        ? '#174B35'
        : approved
          ? paid
            ? '#059669'
            : '#D97706'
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
  const paid = Boolean(user?.buyerPaid) && !isRejected && !isSuspended;

  const status = !onboarded
    ? null
    : approved
      ? paid
        ? 'Approved'
        : 'Payment Pending'
      : rawStatus || 'Pending Review';

  const buttonText = !onboarded
    ? 'Continue as a Buyer'
    : paid
      ? 'Explore Marketplace'
      : isRejected
        ? 'Application Rejected'
        : isSuspended
          ? 'Account Suspended'
          : 'Continue Onboarding & Pay';

  const noticeMessage = isRejected
    ? 'Your Buyer application was rejected by the Admin. Please contact support.'
    : isSuspended
      ? 'Your Buyer account is currently suspended by the Admin.'
      : 'Browse the marketplace in preview mode or complete onboarding to unlock direct seller connections.';

  return {
    role: 'buyer',
    onboarded,
    approved,
    paid,
    blocked: onboarded && !approved && !paid,
    isRejected,
    isSuspended,
    status,
    badgeText: !onboarded
      ? 'Preview Available'
      : paid
        ? 'Verified Plan Active'
        : approved
          ? 'Payment Pending'
          : rawStatus || 'Pending Review',
    badgeBg: !onboarded
      ? '#174B35'
      : paid
        ? '#059669'
        : isRejected || isSuspended
          ? '#DC2626'
          : '#D97706',
    buttonText,
    buttonBg: !onboarded
      ? '#174B35'
      : paid
        ? '#174B35'
        : isRejected || isSuspended
          ? '#DC2626'
          : '#D97706',
    noticeMessage,
  };
}

