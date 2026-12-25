/**
 * Extract legacy/dynamic compliance flags and registration numbers
 * (GST status, GSTIN, FSSAI license number) from profile category_details JSONB.
 *
 * Keeps compliance attributes unified inside category_details JSONB instead of
 * redundant nullable columns on seller_profiles / buyer_profiles.
 *
 * @param {object} [categoryDetails={}]
 * @returns {{ isGst: boolean, gstin: string, fssaiNumber: string }}
 */
export const extractComplianceFromDetails = (categoryDetails = {}) => {
  const details =
    categoryDetails && typeof categoryDetails === 'object' && !Array.isArray(categoryDetails)
      ? categoryDetails
      : {};

  let isGst =
    details.isGst === true ||
    details.isGst === 'Yes' ||
    details.isGstRegistered === 'Yes' ||
    details.are_you_gst_registered === 'Yes' ||
    details.mfgIsGst === 'Yes' ||
    details.businessIsGst === 'Yes' ||
    details.procIsGst === 'Yes' ||
    details.bakeryIsGst === 'Yes' ||
    details.resellerIsGst === 'Yes' ||
    details.otherIsGst === 'Yes';

  let gstin =
    details.gstin ||
    details.gstin_number ||
    details.company_gstin ||
    details.mfgGstin ||
    details.businessGstin ||
    details.procGstin ||
    details.bakeryGstin ||
    details.resellerGstin ||
    details.otherGstin ||
    '';

  let fssaiNumber =
    details.fssaiNumber ||
    details.fssai_license_number ||
    details.ingFssaiNumber ||
    details.mfgFssaiNumber ||
    details.vaFssaiNumber ||
    details.procFssaiNumber ||
    details.bakeryFssaiNumber ||
    '';

  // Scan top-level dynamic onboarding keys (e.g. custom admin-configured compliance fields)
  for (const [key, val] of Object.entries(details)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      if (
        val.isGst === 'Yes' ||
        val.isGst === true ||
        val.mfgIsGst === 'Yes' ||
        val.businessIsGst === 'Yes' ||
        val.procIsGst === 'Yes' ||
        val.bakeryIsGst === 'Yes' ||
        val.resellerIsGst === 'Yes' ||
        val.otherIsGst === 'Yes'
      ) {
        isGst = true;
      }
      if (!gstin) {
        gstin =
          val.gstin ||
          val.gstin_number ||
          val.mfgGstin ||
          val.businessGstin ||
          val.procGstin ||
          val.bakeryGstin ||
          val.resellerGstin ||
          val.otherGstin ||
          '';
      }
      if (!fssaiNumber) {
        fssaiNumber =
          val.fssaiNumber ||
          val.fssai_license_number ||
          val.ingFssaiNumber ||
          val.mfgFssaiNumber ||
          val.vaFssaiNumber ||
          val.procFssaiNumber ||
          val.bakeryFssaiNumber ||
          '';
      }
      continue;
    }

    if (typeof val !== 'string') continue;
    const trimmed = val.trim();
    if (!trimmed) continue;

    if (!isGst && /gst/i.test(key) && trimmed === 'Yes') {
      isGst = true;
    }
    if (!gstin && /gstin|gst_number|gst_no/i.test(key) && trimmed !== 'Yes' && trimmed !== 'No') {
      gstin = trimmed;
    }
    if (!fssaiNumber && /fssai/i.test(key) && trimmed !== 'Yes' && trimmed !== 'No') {
      fssaiNumber = trimmed;
    }
  }

  if (gstin) isGst = true;

  return {
    isGst: Boolean(isGst),
    gstin: String(gstin || '').trim(),
    fssaiNumber: String(fssaiNumber || '').trim(),
  };
};

export const extractSellerComplianceFromDetails = extractComplianceFromDetails;

