import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  OptionPickerModal,
  SELLER_CREAM,
  SELLER_DARK_GREEN,
  SELLER_GREEN,
  SellerIcon,
} from './SellerUiKit';
import {
  CATEGORY_SUBCATEGORIES,
  createProductCategory,
  fetchLiveCategoriesForDropdown,
  getDefaultSubcategoriesForCategory,
  normalizeProductCategoryName,
  saveSellerProduct,
} from '../../services/sellerPortalApi';
import {
  DEFAULT_PLATFORM_ATTRIBUTES,
  fetchPlatformAttributes,
  getCachedAttributes,
} from '../../services/categorySyncService';

const MOQ_UNITS = ['kg', 'quintal', 'tonne', 'bag (25kg)', 'bag (50kg)', 'litre', 'piece'];
const MOQ_VARIES = [
  'Not specified',
  'Packaging size',
  'Delivery location',
  'Seasonality',
];
const CERT_TYPES = [
  { value: '', label: 'Select certification' },
  { value: 'FSSAI', label: 'FSSAI Food Safety' },
  { value: 'NPOP Organic', label: 'NPOP Certified Organic' },
  { value: 'Jaivik Bharat', label: 'Jaivik Bharat' },
  { value: 'ISO 22000', label: 'ISO 22000 Food Management' },
  { value: 'Other', label: 'Other Certificate' },
];

export default function SellerAddProductView({
  editingProduct = null,
  profile,
  categories = [],
  categoriesLoading = false,
  categoriesError = '',
  onRetryCategories,
  token,
  sellerId,
  onSaved,
  onCancel,
  onUnlockClassification,
}) {
  const isEditing = Boolean(editingProduct?.id);
  const unlockedCategories =
    Array.isArray(profile?.unlockedCategories) && profile.unlockedCategories.length > 0
      ? profile.unlockedCategories
      : Array.isArray(profile?.sellerTypes) && profile.sellerTypes.length > 0
        ? profile.sellerTypes
        : profile?.sellerType
          ? [profile.sellerType]
          : [];

  const [productName, setProductName] = useState(editingProduct?.name || '');
  const [productCategory, setProductCategory] = useState(
    editingProduct?.category ||
      (unlockedCategories.length === 1 ? unlockedCategories[0] : '')
  );
  const [productSubcategory, setProductSubcategory] = useState(
    editingProduct?.subcategory || ''
  );
  const [productType, setProductType] = useState(
    editingProduct?.productType || ''
  );
  const [variety, setVariety] = useState(editingProduct?.variety || '');
  const [qualityGrade, setQualityGrade] = useState(
    editingProduct?.qualityGrade || 'Select grade'
  );
  const [size, setSize] = useState(editingProduct?.size || '');
  const [productDescription, setProductDescription] = useState(
    editingProduct?.description || ''
  );

  const [images, setImages] = useState(
    Array.isArray(editingProduct?.images) ? editingProduct.images : []
  );

  const [placeOfOrigin, setPlaceOfOrigin] = useState(
    editingProduct?.originLocation?.placeOfOrigin || ''
  );
  const [productionLocation, setProductionLocation] = useState(
    editingProduct?.originLocation?.productionLocation || ''
  );
  const [processingLocation, setProcessingLocation] = useState(
    editingProduct?.originLocation?.processingLocation || ''
  );
  const [manufacturingLocation, setManufacturingLocation] = useState(
    editingProduct?.originLocation?.manufacturingLocation || ''
  );

  const [moqQty, setMoqQty] = useState(
    editingProduct?.moqData?.quantity ? String(editingProduct.moqData.quantity) : ''
  );
  const [moqUnit, setMoqUnit] = useState(editingProduct?.moqData?.unit || 'kg');
  const [priceAmount, setPriceAmount] = useState(
    editingProduct?.moqData?.priceAmount
      ? String(editingProduct.moqData.priceAmount)
      : editingProduct?.moq?.priceAmount
        ? String(editingProduct.moq.priceAmount)
        : ''
  );
  const [moqVariesBy, setMoqVariesBy] = useState(
    editingProduct?.moqData?.variesBy || 'Not specified'
  );
  const [availability, setAvailability] = useState(
    editingProduct?.moqData?.availability || editingProduct?.availability || 'Available'
  );

  const [processingDetails, setProcessingDetails] = useState(
    editingProduct?.processing?.processingDetails || ''
  );
  const [manufacturingDetails, setManufacturingDetails] = useState(
    editingProduct?.processing?.manufacturingDetails || ''
  );
  const [packagingDetails, setPackagingDetails] = useState(
    editingProduct?.processing?.packagingDetails || ''
  );

  const [specifications, setSpecifications] = useState(
    Array.isArray(editingProduct?.specifications) &&
      editingProduct.specifications.length > 0
      ? editingProduct.specifications
      : [
          { id: 's1', name: '', value: '' },
          { id: 's2', name: '', value: '' },
        ]
  );
  const [otherAttributes, setOtherAttributes] = useState(
    Array.isArray(editingProduct?.otherAttributes) &&
      editingProduct.otherAttributes.length > 0
      ? editingProduct.otherAttributes
      : [{ id: 'a1', name: '', value: '' }]
  );

  const [certifications, setCertifications] = useState(
    Array.isArray(editingProduct?.certifications) &&
      editingProduct.certifications.length > 0
      ? editingProduct.certifications.map((c, idx) => ({
          id: c.id || `c-${idx}`,
          name: c.certificationName || c.name || '',
          number: c.certificationNumber || c.number || '',
          authority: c.issuingAuthority || c.authority || '',
          validFrom: c.validFrom || '',
          validUntil: c.validUntil || '',
          documentUrl: c.documentUrl || null,
          documentName: c.documentName || (c.documentUrl ? 'Attached Certificate' : ''),
          documentAsset: null,
        }))
      : [
          {
            id: 'c1',
            name: '',
            number: '',
            authority: '',
            validFrom: '',
            validUntil: '',
            documentUrl: null,
            documentName: '',
            documentAsset: null,
          },
        ]
  );

  const [pickerState, setPickerState] = useState(null); // { type, title, options, selectedValue, certId }
  const [pendingUnlockCategory, setPendingUnlockCategory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [isErrorMsg, setIsErrorMsg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [qualityGradesList, setQualityGradesList] = useState(DEFAULT_PLATFORM_ATTRIBUTES.qualityGrades);
  const [availabilityOptionsList, setAvailabilityOptionsList] = useState(DEFAULT_PLATFORM_ATTRIBUTES.availabilityStatuses);
  const [adminCustomAttributes, setAdminCustomAttributes] = useState(DEFAULT_PLATFORM_ATTRIBUTES.customAttributes);

  useEffect(() => {
    let mounted = true;
    getCachedAttributes().then((cached) => {
      if (!mounted) return;
      if (cached.qualityGrades?.length) setQualityGradesList(cached.qualityGrades);
      if (cached.availabilityStatuses?.length) setAvailabilityOptionsList(cached.availabilityStatuses);
      if (cached.customAttributes?.length) setAdminCustomAttributes(cached.customAttributes);
    });
    fetchPlatformAttributes({ token }).then((res) => {
      if (!mounted) return;
      if (res.qualityGrades?.length) setQualityGradesList(res.qualityGrades);
      if (res.availabilityStatuses?.length) setAvailabilityOptionsList(res.availabilityStatuses);
      if (res.customAttributes?.length) setAdminCustomAttributes(res.customAttributes);
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, [token]);

  const sellerLocationText = useMemo(() => {
    const parts = [
      profile?.address,
      profile?.city,
      profile?.state,
      profile?.pinCode,
    ].filter(Boolean);
    return parts.length > 0
      ? parts.join(', ')
      : 'Location captured from your Seller onboarding profile';
  }, [profile]);

  const activeCategoryItems = useMemo(
    () =>
      (Array.isArray(categories) ? categories : []).filter(
        (c) => c && String(c.status || 'Active').toLowerCase() === 'active'
      ),
    [categories]
  );

  const isCategoryUnlocked = (catObjOrName) => {
    const unlockedNormSet = new Set(
      unlockedCategories.map((u) => String(u || '').trim().toLowerCase()).filter(Boolean)
    );
    if (typeof catObjOrName === 'string') {
      return unlockedNormSet.has(catObjOrName.trim().toLowerCase());
    }
    const candidates = [catObjOrName?.name, catObjOrName?.code, catObjOrName?.id]
      .map((v) => String(v || '').trim().toLowerCase())
      .filter(Boolean);
    return candidates.some((c) => unlockedNormSet.has(c));
  };

  const categoryOptions = useMemo(() => {
    const result = [];
    const seen = new Set();

    for (const cat of activeCategoryItems) {
      const label = String(cat.name || cat.code || '').trim();
      const norm = label.toLowerCase();
      if (!label || seen.has(norm)) continue;
      seen.add(norm);
      result.push({
        value: label,
        label,
        locked: !isCategoryUnlocked(cat),
      });
    }

    return result;
  }, [activeCategoryItems, unlockedCategories]);

  const subcategoryOptions = useMemo(() => {
    if (!productCategory) {
      return [{ value: '', label: '-- Select active category first --' }];
    }
    const normCat = productCategory.trim().toLowerCase();
    const found = activeCategoryItems.find(
      (c) =>
        String(c.name || '').trim().toLowerCase() === normCat ||
        String(c.code || '').trim().toLowerCase() === normCat ||
        String(c.id || '').trim().toLowerCase() === normCat
    );
    const subs = Array.isArray(found?.subcategories) ? found.subcategories : [];
    return [
      { value: '', label: '-- Select subcategory --' },
      ...subs.map((sub) => ({ value: sub, label: sub })),
      { value: 'Other', label: 'Other / Custom' },
    ];
  }, [activeCategoryItems, productCategory]);

  const pickProductImages = async () => {
    try {
      const { getDocumentAsync } = require('expo-document-picker');
      const result = await getDocumentAsync({
        type: ['image/*'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const added = result.assets
        .filter((asset) => !asset.size || asset.size <= 5 * 1024 * 1024)
        .map((asset, idx) => ({
          id: `img_${Date.now()}_${idx}`,
          uri: asset.uri,
          url: asset.uri,
          file: asset.file,
          name: asset.name || `product_${Date.now()}.jpg`,
          mimeType: asset.mimeType || 'image/jpeg',
          size: asset.size ? `${(asset.size / (1024 * 1024)).toFixed(2)} MB` : '',
          isPrimary: false,
        }));

      if (added.length < result.assets.length) {
        setIsErrorMsg(true);
        setStatusMessage('Some images exceeded the 5 MB limit and were skipped.');
      }

      setImages((prev) => {
        const next = [...prev, ...added];
        if (next.length > 0 && !next.some((i) => i.isPrimary)) {
          next[0].isPrimary = true;
        }
        return next;
      });
    } catch (err) {
      setIsErrorMsg(true);
      setStatusMessage(err?.message || 'Could not select images.');
    }
  };

  const pickCertificateDoc = async (certId) => {
    try {
      const { getDocumentAsync } = require('expo-document-picker');
      const result = await getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      if (file.size && file.size > 5 * 1024 * 1024) {
        setIsErrorMsg(true);
        setStatusMessage(`"${file.name}" exceeds the 5 MB limit.`);
        return;
      }
      setCertifications((prev) =>
        prev.map((c) =>
          c.id === certId
            ? {
                ...c,
                documentAsset: file,
                documentName: file.name || 'certificate.pdf',
                documentUrl: file.uri,
              }
            : c
        )
      );
    } catch (err) {
      setIsErrorMsg(true);
      setStatusMessage(err?.message || 'Could not select certificate document.');
    }
  };

  const handleSubmit = async (mode) => {
    const isDraft = mode === 'draft';
    if (!productName.trim()) {
      setIsErrorMsg(true);
      setStatusMessage('Error: Product name is mandatory.');
      return;
    }
    if (!productCategory) {
      setIsErrorMsg(true);
      setStatusMessage('Error: Please select a product category.');
      return;
    }
    if (!isDraft) {
      if (!productType.trim()) {
        setIsErrorMsg(true);
        setStatusMessage('Error: Product type is mandatory.');
        return;
      }
      if (!priceAmount || Number(priceAmount) <= 0) {
        setIsErrorMsg(true);
        setStatusMessage('Error: Please enter a valid product price (₹).');
        return;
      }
      if (!moqQty || Number(moqQty) <= 0) {
        setIsErrorMsg(true);
        setStatusMessage('Error: Minimum order quantity (MOQ) is mandatory.');
        return;
      }
      if (!availability || !availability.trim()) {
        setIsErrorMsg(true);
        setStatusMessage('Error: Availability is mandatory.');
        return;
      }
    }
    const matchedCat = activeCategoryItems.find((c) => {
      const pNorm = productCategory.trim().toLowerCase();
      return (
        String(c.name || '').trim().toLowerCase() === pNorm ||
        String(c.code || '').trim().toLowerCase() === pNorm
      );
    });
    if (!(matchedCat ? isCategoryUnlocked(matchedCat) : isCategoryUnlocked(productCategory))) {
      setPendingUnlockCategory(productCategory);
      setIsErrorMsg(true);
      setStatusMessage(
        `Please pay ₹365 to unlock "${productCategory}" before submitting.`
      );
      return;
    }

    setSubmitting(true);
    setIsErrorMsg(false);
    setStatusMessage(
      isDraft
        ? 'Saving product as draft...'
        : 'Uploading media and submitting for Admin review...'
    );

    const res = await saveSellerProduct(
      {
        productName,
        productCategory,
        productSubcategory,
        productType,
        variety,
        qualityGrade,
        size,
        productDescription,
        images,
        placeOfOrigin,
        productionLocation,
        processingLocation,
        manufacturingLocation,
        sellerLocation: sellerLocationText,
        moqQty,
        moqUnit,
        priceAmount,
        moqVariesBy,
        availability,
        processingDetails,
        manufacturingDetails,
        packagingDetails,
        specifications,
        otherAttributes,
        certifications,
      },
      {
        isDraft,
        editId: isEditing ? editingProduct.id : null,
        token,
        sellerId,
      }
    );

    setSubmitting(false);

    if (res.success) {
      setIsErrorMsg(false);
      setStatusMessage(
        isDraft
          ? 'Product saved as draft successfully!'
          : 'Product submitted for Admin review successfully!'
      );
      setTimeout(() => {
        onSaved?.();
      }, 650);
    } else {
      setIsErrorMsg(true);
      setStatusMessage(`Error: ${res.error || 'Failed to save product listing.'}`);
    }
  };

  return (
    <View style={s.container}>
      {/* Breadcrumb & Page Title */}
      <View style={s.header}>
        <View style={s.breadcrumbRow}>
          <TouchableOpacity onPress={onCancel}>
            <Text style={s.breadcrumbLink}>My products</Text>
          </TouchableOpacity>
          <Text style={s.breadcrumbSep}>/</Text>
          <Text style={s.breadcrumbCurrent}>
            {isEditing ? 'Edit product' : 'Add product'}
          </Text>
        </View>

        <Text style={s.pageTitle}>
          {isEditing ? 'Edit product' : 'Add product'}
        </Text>
        <Text style={s.legend}>
          <Text style={{ color: '#C53030', fontWeight: '700' }}>Mandatory </Text>
          <Text style={{ color: '#7A877E', fontWeight: '600' }}>Applicable </Text>
          <Text style={{ color: '#24583B', fontWeight: '700' }}>Configurable </Text>
          — &ldquo;Applicable&rdquo; fields show or hide by category.
        </Text>

        <View style={s.topBtnRow}>
          <TouchableOpacity
            style={s.secondaryBtn}
            disabled={submitting}
            onPress={() => handleSubmit('draft')}
          >
            <Text style={s.secondaryBtnText}>Save as draft</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.primaryBtn}
            disabled={submitting}
            onPress={() => handleSubmit('review')}
          >
            <Text style={s.primaryBtnText}>
              {isEditing ? 'Save & submit changes' : 'Submit for review'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {!!statusMessage && (
        <View
          style={[
            s.noticeBox,
            isErrorMsg && { backgroundColor: '#FDECEC', borderColor: '#FAC7C7' },
          ]}
        >
          {submitting && <ActivityIndicator color={SELLER_GREEN} size="small" />}
          <Text
            style={[s.noticeText, isErrorMsg && { color: '#C53030' }]}
          >
            {statusMessage}
          </Text>
        </View>
      )}

      {(categoriesLoading && activeCategoryItems.length === 0) || categoriesError ? (
        <View
          style={[
            s.noticeBox,
            categoriesError && { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
          ]}
        >
          {categoriesLoading && <ActivityIndicator color={SELLER_GREEN} size="small" />}
          <Text
            style={[s.noticeText, categoriesError && { color: '#92400E', flex: 1 }]}
          >
            {categoriesError || 'Syncing Admin categories from server...'}
          </Text>
          {categoriesError && onRetryCategories ? (
            <TouchableOpacity
              onPress={onRetryCategories}
              style={{
                backgroundColor: SELLER_DARK_GREEN,
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' }}>
                ↻ Retry
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* 1. Basic Information */}
      <View style={s.card}>
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>1. Basic information</Text>
          <Text style={s.sectionTag}>Core Details</Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Product name <Text style={s.reqTag}>Mandatory</Text>
          </Text>
          <TextInput
            style={s.input}
            placeholder="e.g. Millet flour"
            placeholderTextColor="#9BA59E"
            value={productName}
            onChangeText={setProductName}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Product category <Text style={s.reqTag}>Mandatory</Text>
          </Text>
          <TouchableOpacity
            style={s.selectInput}
            onPress={() =>
              setPickerState({
                type: 'category',
                title: 'Product category',
                options: categoryOptions,
                selectedValue: productCategory,
              })
            }
          >
            <Text style={s.selectText}>
              {productCategory || 'Select a category'}
            </Text>
            <Text style={s.chevron}>⌄</Text>
          </TouchableOpacity>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Subcategory <Text style={s.appTag}>Applicable</Text>
          </Text>
          <TouchableOpacity
            style={[s.selectInput, !productCategory && { opacity: 0.6 }]}
            disabled={!productCategory}
            onPress={() =>
              setPickerState({
                type: 'subcategory',
                title: 'Subcategory',
                options: subcategoryOptions,
                selectedValue: productSubcategory,
              })
            }
          >
            <Text style={s.selectText}>
              {productSubcategory || '-- Select subcategory --'}
            </Text>
            <Text style={s.chevron}>⌄</Text>
          </TouchableOpacity>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Product type <Text style={s.appTag}>Applicable</Text>
          </Text>
          <TextInput
            style={s.input}
            placeholder="e.g. Flour, spice, grain, pasta"
            placeholderTextColor="#9BA59E"
            value={productType}
            onChangeText={setProductType}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Variety <Text style={s.appTag}>Applicable</Text>
          </Text>
          <TextInput
            style={s.input}
            placeholder="e.g. variety or cultivar name"
            placeholderTextColor="#9BA59E"
            value={variety}
            onChangeText={setVariety}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Quality grade <Text style={s.appTag}>Applicable</Text>
          </Text>
          <TouchableOpacity
            style={s.selectInput}
            onPress={() =>
              setPickerState({
                type: 'grade',
                title: 'Quality grade',
                options: ['Select grade', ...qualityGradesList],
                selectedValue: qualityGrade,
              })
            }
          >
            <Text style={s.selectText}>{qualityGrade}</Text>
            <Text style={s.chevron}>⌄</Text>
          </TouchableOpacity>
          <Text style={s.helper}>Grade list is configurable per category.</Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Size <Text style={s.appTag}>Applicable</Text>
          </Text>
          <TextInput
            style={s.input}
            placeholder="e.g. small / medium / large, or a size range"
            placeholderTextColor="#9BA59E"
            value={size}
            onChangeText={setSize}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Product description <Text style={s.reqTag}>Mandatory</Text>
          </Text>
          <TextInput
            style={[s.input, s.textarea]}
            multiline
            numberOfLines={3}
            placeholder="Describe the product clearly and accurately. Buyers read this before approaching you."
            placeholderTextColor="#9BA59E"
            value={productDescription}
            onChangeText={setProductDescription}
          />
          <Text style={s.helper}>
            You are responsible for accurate, complete, current and non-misleading information.
          </Text>
        </View>
      </View>

      {/* 2. Product Images */}
      <View style={s.card}>
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>
            2. Product images <Text style={s.reqTag}>Mandatory</Text>
          </Text>
          <Text style={s.sectionTag}>
            {images.length > 0 ? `${images.length} uploaded` : 'Gallery'}
          </Text>
        </View>

        <TouchableOpacity
          style={s.dropZone}
          onPress={pickProductImages}
          activeOpacity={0.8}
        >
          <Text style={s.dropTitle}>↑  Tap to select product images</Text>
          <Text style={s.dropSub}>
            Multiple images · JPG, PNG or WebP · max 5MB per image
          </Text>
        </TouchableOpacity>

        {images.length > 0 && (
          <View style={s.imgGrid}>
            {images.map((img) => (
              <View
                key={img.id}
                style={[s.imgCard, img.isPrimary && s.imgCardPrimary]}
              >
                <View style={s.imgThumb}>
                  <Image
                    source={{ uri: img.url || img.uri }}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="cover"
                  />
                  {img.isPrimary && (
                    <View style={s.primaryBadge}>
                      <Text style={s.primaryBadgeText}>Primary</Text>
                    </View>
                  )}
                </View>
                <Text style={s.imgName} numberOfLines={1}>
                  {img.name || img.fileName || 'product.jpg'}
                </Text>
                <View style={s.imgActions}>
                  <TouchableOpacity
                    onPress={() =>
                      setImages((prev) =>
                        prev.map((i) => ({ ...i, isPrimary: i.id === img.id }))
                      )
                    }
                  >
                    <Text style={s.imgActionLink}>
                      {img.isPrimary ? '✓ Primary' : 'Set primary'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      setImages((prev) => {
                        const rest = prev.filter((i) => i.id !== img.id);
                        if (rest.length > 0 && !rest.some((i) => i.isPrimary)) {
                          rest[0].isPrimary = true;
                        }
                        return rest;
                      })
                    }
                  >
                    <Text style={[s.imgActionLink, { color: '#C53030' }]}>
                      Remove
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 3. Origin and Location */}
      <View style={s.card}>
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>3. Origin and location</Text>
          <Text style={s.sectionTag}>Fields adapt</Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Place of origin <Text style={s.appTag}>Applicable</Text>
          </Text>
          <TextInput
            style={s.input}
            placeholder="Area where the produce was grown"
            placeholderTextColor="#9BA59E"
            value={placeOfOrigin}
            onChangeText={setPlaceOfOrigin}
          />
          <Text style={s.helper}>For agricultural produce.</Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Production location <Text style={s.appTag}>Applicable</Text>
          </Text>
          <TextInput
            style={s.input}
            placeholder="Where the product is produced"
            placeholderTextColor="#9BA59E"
            value={productionLocation}
            onChangeText={setProductionLocation}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Processing location</Text>
          <TextInput
            style={s.input}
            placeholder="Where the product is processed"
            placeholderTextColor="#9BA59E"
            value={processingLocation}
            onChangeText={setProcessingLocation}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Manufacturing location</Text>
          <TextInput
            style={s.input}
            placeholder="Where the product is manufactured"
            placeholderTextColor="#9BA59E"
            value={manufacturingLocation}
            onChangeText={setManufacturingLocation}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Seller / business location</Text>
          <View style={s.readonlyBox}>
            <Text style={s.readonlyText}>{sellerLocationText}</Text>
          </View>
        </View>
      </View>

      {/* 4. MOQ and Availability */}
      <View style={s.card}>
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>4. MOQ and availability</Text>
          <Text style={s.sectionTag}>Supply &amp; Minimums</Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            MOQ (minimum order quantity) <Text style={s.reqTag}>Mandatory *</Text>
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              style={[s.input, { flex: 1 }]}
              placeholder="Quantity"
              placeholderTextColor="#9BA59E"
              keyboardType="numeric"
              value={moqQty}
              onChangeText={setMoqQty}
            />
            <TouchableOpacity
              style={[s.selectInput, { width: 120 }]}
              onPress={() =>
                setPickerState({
                  type: 'moqUnit',
                  title: 'MOQ unit',
                  options: MOQ_UNITS,
                  selectedValue: moqUnit,
                })
              }
            >
              <Text style={s.selectText} numberOfLines={1}>
                {moqUnit}
              </Text>
              <Text style={s.chevron}>⌄</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Price (₹ per {moqUnit || 'unit'}) <Text style={s.reqTag}>Mandatory *</Text>
          </Text>
          <TextInput
            style={s.input}
            placeholder={`e.g. 120 (₹ / ${moqUnit || 'kg'})`}
            placeholderTextColor="#9BA59E"
            keyboardType="numeric"
            value={priceAmount}
            onChangeText={setPriceAmount}
          />
          <Text style={s.helper}>Shown to buyers on product cards &amp; product details.</Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>MOQ varies by (optional)</Text>
          <TouchableOpacity
            style={s.selectInput}
            onPress={() =>
              setPickerState({
                type: 'moqVaries',
                title: 'MOQ varies by',
                options: MOQ_VARIES,
                selectedValue: moqVariesBy,
              })
            }
          >
            <Text style={s.selectText}>{moqVariesBy}</Text>
            <Text style={s.chevron}>⌄</Text>
          </TouchableOpacity>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>
            Availability <Text style={s.appTag}>Applicable</Text>
          </Text>
          <TouchableOpacity
            style={s.selectInput}
            onPress={() =>
              setPickerState({
                type: 'availability',
                title: 'Availability',
                options: availabilityOptionsList,
                selectedValue: availability,
              })
            }
          >
            <Text style={s.selectText}>{availability}</Text>
            <Text style={s.chevron}>⌄</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 5. Processing, Manufacturing & Packaging */}
      <View style={s.card}>
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>
            5. Processing, manufacturing and packaging
          </Text>
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Processing details</Text>
          <TextInput
            style={[s.input, s.textareaSm]}
            multiline
            placeholder="How the product was processed or transformed"
            placeholderTextColor="#9BA59E"
            value={processingDetails}
            onChangeText={setProcessingDetails}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Manufacturing details</Text>
          <TextInput
            style={[s.input, s.textareaSm]}
            multiline
            placeholder="How the product was manufactured"
            placeholderTextColor="#9BA59E"
            value={manufacturingDetails}
            onChangeText={setManufacturingDetails}
          />
        </View>

        <View style={s.fieldBlock}>
          <Text style={s.label}>Packaging details</Text>
          <TextInput
            style={s.input}
            placeholder="e.g. pack sizes and packaging type"
            placeholderTextColor="#9BA59E"
            value={packagingDetails}
            onChangeText={setPackagingDetails}
          />
        </View>
      </View>

      {/* 6. Specifications & Other Attributes */}
      <View style={s.card}>
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>
            6. Specifications and other attributes
          </Text>
          <Text style={s.sectionTag}>Custom</Text>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={s.label}>Specifications</Text>
          {specifications.map((spec) => (
            <View key={spec.id} style={s.kvRow}>
              <TextInput
                style={[s.input, { flex: 1 }]}
                placeholder="Spec name"
                placeholderTextColor="#9BA59E"
                value={spec.name}
                onChangeText={(v) =>
                  setSpecifications((prev) =>
                    prev.map((x) => (x.id === spec.id ? { ...x, name: v } : x))
                  )
                }
              />
              <TextInput
                style={[s.input, { flex: 1 }]}
                placeholder="Value"
                placeholderTextColor="#9BA59E"
                value={spec.value}
                onChangeText={(v) =>
                  setSpecifications((prev) =>
                    prev.map((x) => (x.id === spec.id ? { ...x, value: v } : x))
                  )
                }
              />
              <TouchableOpacity
                onPress={() =>
                  setSpecifications((prev) => prev.filter((x) => x.id !== spec.id))
                }
                style={s.removeXBtn}
              >
                <Text style={s.removeXText}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity
            style={s.outlineAddBtn}
            onPress={() =>
              setSpecifications((prev) => [
                ...prev,
                { id: `s_${Date.now()}`, name: '', value: '' },
              ])
            }
          >
            <Text style={s.outlineAddText}>+  Add specification</Text>
          </TouchableOpacity>
        </View>

        <View style={[s.dividerLine, { marginVertical: 4 }]} />

        <View style={{ gap: 8 }}>
          <Text style={s.label}>Other attributes</Text>
          {otherAttributes.map((attr) => (
            <View key={attr.id} style={s.kvRow}>
              <TextInput
                style={[s.input, { flex: 1 }]}
                placeholder="Attribute name"
                placeholderTextColor="#9BA59E"
                value={attr.name}
                onChangeText={(v) =>
                  setOtherAttributes((prev) =>
                    prev.map((x) => (x.id === attr.id ? { ...x, name: v } : x))
                  )
                }
              />
              <TextInput
                style={[s.input, { flex: 1 }]}
                placeholder="Value"
                placeholderTextColor="#9BA59E"
                value={attr.value}
                onChangeText={(v) =>
                  setOtherAttributes((prev) =>
                    prev.map((x) => (x.id === attr.id ? { ...x, value: v } : x))
                  )
                }
              />
              <TouchableOpacity
                onPress={() =>
                  setOtherAttributes((prev) => prev.filter((x) => x.id !== attr.id))
                }
                style={s.removeXBtn}
              >
                <Text style={s.removeXText}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity
            style={s.outlineAddBtn}
            onPress={() =>
              setOtherAttributes((prev) => [
                ...prev,
                { id: `a_${Date.now()}`, name: '', value: '' },
              ])
            }
          >
            <Text style={s.outlineAddText}>+  Add attribute</Text>
          </TouchableOpacity>
          {adminCustomAttributes.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {adminCustomAttributes.map((attrName) => (
                <TouchableOpacity
                  key={attrName}
                  style={{
                    backgroundColor: '#F1F5EC',
                    borderColor: '#D2DFC0',
                    borderWidth: 1,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                  }}
                  onPress={() =>
                    setOtherAttributes((prev) => {
                      const already = prev.some(
                        (x) => String(x.name || '').trim().toLowerCase() === String(attrName).trim().toLowerCase()
                      );
                      if (already) return prev;
                      const emptySlot = prev.find((x) => !x.name && !x.value);
                      if (emptySlot) {
                        return prev.map((x) => (x.id === emptySlot.id ? { ...x, name: attrName } : x));
                      }
                      return [...prev, { id: `a_${Date.now()}`, name: attrName, value: '' }];
                    })
                  }
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#174B35' }}>
                    + {attrName}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* 7. Certifications */}
      <View style={s.card}>
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>7. Certifications</Text>
          <Text style={s.sectionTag}>Compliance</Text>
        </View>

        {certifications.map((cert, idx) => (
          <View key={cert.id} style={s.certBox}>
            <View style={s.rowBetween}>
              <Text style={s.certIndexLabel}>Certificate #{idx + 1}</Text>
              {certifications.length > 1 && (
                <TouchableOpacity
                  onPress={() =>
                    setCertifications((prev) =>
                      prev.filter((c) => c.id !== cert.id)
                    )
                  }
                >
                  <Text style={{ fontSize: 12, color: '#C53030', fontWeight: '700' }}>
                    Remove
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={s.selectInput}
              onPress={() =>
                setPickerState({
                  type: 'certName',
                  title: 'Certification name',
                  options: CERT_TYPES,
                  selectedValue: cert.name,
                  certId: cert.id,
                })
              }
            >
              <Text style={s.selectText}>
                {cert.name || 'Select certification'}
              </Text>
              <Text style={s.chevron}>⌄</Text>
            </TouchableOpacity>

            <TextInput
              style={s.input}
              placeholder="Certificate / licence number"
              placeholderTextColor="#9BA59E"
              value={cert.number}
              onChangeText={(v) =>
                setCertifications((prev) =>
                  prev.map((c) => (c.id === cert.id ? { ...c, number: v } : c))
                )
              }
            />

            <TextInput
              style={s.input}
              placeholder="Name of the issuing body"
              placeholderTextColor="#9BA59E"
              value={cert.authority}
              onChangeText={(v) =>
                setCertifications((prev) =>
                  prev.map((c) => (c.id === cert.id ? { ...c, authority: v } : c))
                )
              }
            />

            {cert.documentName ? (
              <View style={s.certUploadedBar}>
                <Text style={s.certUploadedName} numberOfLines={1}>
                  ✓ {cert.documentName}
                </Text>
                <TouchableOpacity onPress={() => pickCertificateDoc(cert.id)}>
                  <Text style={s.imgActionLink}>Change</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={s.outlineAddBtn}
                onPress={() => pickCertificateDoc(cert.id)}
              >
                <Text style={s.outlineAddText}>📄  Upload certificate (PDF / Image)</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}

        <TouchableOpacity
          style={s.outlineAddBtn}
          onPress={() =>
            setCertifications((prev) => [
              ...prev,
              {
                id: `c_${Date.now()}`,
                name: '',
                number: '',
                authority: '',
                validFrom: '',
                validUntil: '',
                documentUrl: null,
                documentName: '',
                documentAsset: null,
              },
            ])
          }
        >
          <Text style={s.outlineAddText}>+  Add another certification</Text>
        </TouchableOpacity>
      </View>

      {/* Listing Status Lifecycle Summary Card */}
      <View style={s.card}>
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>Listing status</Text>
          <Text style={s.sectionTag}>Lifecycle</Text>
        </View>
        <View style={{ gap: 8 }}>
          {['Draft', 'Submitted', 'Under Review', 'Approved', 'Published'].map(
            (stName, i) => {
              const current = isEditing
                ? editingProduct?.listingStatus === stName
                : i === 0;
              return (
                <View key={stName} style={s.lifecycleRow}>
                  <View
                    style={[
                      s.lifecycleDot,
                      current && { backgroundColor: '#24583B', borderColor: '#BEE3C8', borderWidth: 2 },
                    ]}
                  />
                  <Text style={[s.lifecycleText, current && { fontWeight: '800', color: '#1F2922' }]}>
                    {stName}
                  </Text>
                  {current && (
                    <View style={s.currentChip}>
                      <Text style={s.currentChipText}>Current</Text>
                    </View>
                  )}
                </View>
              );
            }
          )}
        </View>
        <View style={s.visibilityNote}>
          <Text style={s.visibilityNoteText}>
            Your listing is visible to Buyers only while your account and subscription are in good standing.
          </Text>
        </View>
      </View>

      {/* Bottom Action Footer */}
      <View style={s.footerActions}>
        <TouchableOpacity
          style={s.secondaryBtn}
          disabled={submitting}
          onPress={onCancel}
        >
          <Text style={s.secondaryBtnText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={s.secondaryBtn}
          disabled={submitting}
          onPress={() => handleSubmit('draft')}
        >
          <Text style={s.secondaryBtnText}>Save as draft</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.primaryBtn, { flex: 1.4 }]}
          disabled={submitting}
          onPress={() => handleSubmit('review')}
        >
          <Text style={s.primaryBtnText}>
            {isEditing ? 'Save & submit changes' : 'Submit for review'}
          </Text>
        </TouchableOpacity>
      </View>

      <OptionPickerModal
        visible={!!pickerState}
        title={pickerState?.title || 'Select option'}
        options={
          pickerState?.type === 'category'
            ? categoryOptions
            : pickerState?.type === 'subcategory'
            ? subcategoryOptions
            : pickerState?.options || []
        }
        selectedValue={pickerState?.selectedValue}
        searchable={
          pickerState?.type === 'category' || pickerState?.type === 'subcategory'
        }
        searchPlaceholder={
          pickerState?.type === 'category'
            ? 'Search categories...'
            : 'Search subcategories...'
        }
        loading={pickerState?.type === 'category' && categoriesLoading}
        error={pickerState?.type === 'category' ? categoriesError : ''}
        onRetry={
          pickerState?.type === 'category' || pickerState?.type === 'subcategory'
            ? onRetryCategories
            : undefined
        }
        emptyText={
          pickerState?.type === 'category'
            ? 'No active seller categories returned by server.'
            : pickerState?.type === 'subcategory'
            ? 'No subcategories configured for this category yet.'
            : 'No options available.'
        }
        onSelect={(item) => {
          if (!pickerState) return;
          if (pickerState.type === 'category') {
            if (item.locked) {
              setPickerState(null);
              setPendingUnlockCategory(item.value);
              return;
            }
            setProductCategory(item.value);
            setProductSubcategory('');
          } else if (pickerState.type === 'subcategory') {
            setProductSubcategory(item.value);
          } else if (pickerState.type === 'grade') {
            setQualityGrade(item.value);
          } else if (pickerState.type === 'moqUnit') {
            setMoqUnit(item.value);
          } else if (pickerState.type === 'moqVaries') {
            setMoqVariesBy(item.value);
          } else if (pickerState.type === 'availability') {
            setAvailability(item.value);
          } else if (pickerState.type === 'certName') {
            setCertifications((prev) =>
              prev.map((c) =>
                c.id === pickerState.certId ? { ...c, name: item.value } : c
              )
            );
          }
          setPickerState(null);
        }}
        onClose={() => setPickerState(null)}
      />

      {/* Unlock Additional Classification Modal */}
      <Modal
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        visible={!!pendingUnlockCategory}
        animationType="fade"
        onRequestClose={() => setPendingUnlockCategory(null)}
      >
        <View style={s.modalShade}>
          <View style={s.unlockCard}>
            <View style={s.rupeeCircle}>
              <Text style={s.rupeeGlyph}>₹</Text>
            </View>
            <Text style={s.unlockTitle}>Unlock Classification</Text>
            <Text style={s.unlockDesc}>
              You have already unlocked {unlockedCategories.join(', ') || 'your active category'}. To add products under "{pendingUnlockCategory}", continue to Subscription &amp; Payments to upload the required documents before paying ₹365.
            </Text>
            <View style={s.unlockBox}>
              <Text style={s.unlockBoxSub}>
                Already Active: {unlockedCategories.join(', ')}
              </Text>
              <Text style={s.unlockBoxTitle}>
                {pendingUnlockCategory} • ₹365
              </Text>
              <Text style={[s.unlockBoxSub, { marginTop: 4 }]}>
                Subscription &amp; Payments → Upload Docs → Pay ₹365
              </Text>
            </View>
            <TouchableOpacity
              style={s.unlockBtn}
              onPress={() => {
                const target = pendingUnlockCategory;
                setPendingUnlockCategory(null);
                onUnlockClassification?.(target);
              }}
            >
              <Text style={s.unlockBtnText}>Go to Subscription &amp; Upload Docs →</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.unlockCancelBtn}
              onPress={() => setPendingUnlockCategory(null)}
            >
              <Text style={s.unlockCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 16 },
  header: { gap: 8 },
  breadcrumbRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  breadcrumbLink: { fontSize: 12.5, fontWeight: '700', color: '#24583B' },
  breadcrumbSep: { fontSize: 12.5, color: '#7A877E' },
  breadcrumbCurrent: { fontSize: 12.5, fontWeight: '600', color: '#1F2922' },
  pageTitle: { fontSize: 26, fontWeight: '900', color: '#1F2922' },
  legend: { fontSize: 12, color: '#526458', lineHeight: 18 },
  topBtnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#24583B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5CEC0',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: '#38463D', fontSize: 13, fontWeight: '700' },

  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#BEE3C8',
  },
  noticeText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#1D7446' },

  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE4',
  },
  sectionTitle: { fontSize: 14.5, fontWeight: '800', color: '#1F2922', flex: 1 },
  sectionTag: { fontSize: 11.5, color: '#526458', fontWeight: '600' },

  fieldBlock: { gap: 5 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#38453D' },
  reqTag: { fontSize: 10.5, color: '#C53030', fontWeight: '600' },
  appTag: { fontSize: 10.5, color: '#7A877E', fontWeight: '500' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8D2C4',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 42,
    fontSize: 13,
    color: '#1F2922',
  },
  textarea: { minHeight: 82, textAlignVertical: 'top', paddingTop: 10 },
  textareaSm: { minHeight: 62, textAlignVertical: 'top', paddingTop: 10 },
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8D2C4',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  selectText: { fontSize: 13, color: '#1F2922', flex: 1 },
  chevron: { fontSize: 15, color: '#64748B', fontWeight: '700' },
  helper: { fontSize: 11, color: '#7A877E', lineHeight: 16 },
  readonlyBox: {
    backgroundColor: '#F6F4EC',
    borderWidth: 1,
    borderColor: '#E3DDCF',
    borderRadius: 10,
    padding: 12,
  },
  readonlyText: { fontSize: 12.5, color: '#6B7870' },

  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#D2CDC0',
    backgroundColor: '#FAF8F5',
    borderRadius: 14,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 5,
  },
  dropTitle: { fontSize: 13, fontWeight: '700', color: '#24583B' },
  dropSub: { fontSize: 11, color: '#7A877E', textAlign: 'center' },
  imgGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  imgCard: {
    width: '48%',
    borderWidth: 1,
    borderColor: '#E4DFD5',
    backgroundColor: '#FCFAF7',
    borderRadius: 12,
    padding: 8,
    gap: 6,
  },
  imgCardPrimary: { borderColor: '#24583B', backgroundColor: '#F4F8F4' },
  imgThumb: { height: 92, borderRadius: 8, overflow: 'hidden', backgroundColor: '#EAEFEA' },
  primaryBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#24583B',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  primaryBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  imgName: { fontSize: 11.5, fontWeight: '600', color: '#38453D' },
  imgActions: { flexDirection: 'row', justifyContent: 'space-between' },
  imgActionLink: { fontSize: 11.5, fontWeight: '700', color: '#24583B' },

  kvRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  removeXBtn: { paddingHorizontal: 8, paddingVertical: 8 },
  removeXText: { fontSize: 15, color: '#7A877E', fontWeight: '700' },
  outlineAddBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#D8D2C4',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  outlineAddText: { fontSize: 12, fontWeight: '700', color: '#38453D' },
  dividerLine: { height: 1, backgroundColor: '#F0ECE4' },

  certBox: {
    borderWidth: 1,
    borderColor: '#E7E2D7',
    backgroundColor: '#FCFBF8',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  certIndexLabel: { fontSize: 12, fontWeight: '800', color: '#1F2922' },
  certUploadedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#BEE3C8',
    borderRadius: 10,
    padding: 10,
  },
  certUploadedName: { flex: 1, fontSize: 12, fontWeight: '700', color: '#1D7446' },

  lifecycleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lifecycleDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C2CCC4',
  },
  lifecycleText: { fontSize: 12.5, color: '#7A877E', flex: 1 },
  currentChip: {
    backgroundColor: '#EAF5EC',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  currentChipText: { fontSize: 10.5, fontWeight: '700', color: '#24583B' },
  visibilityNote: {
    backgroundColor: '#FAF2E6',
    borderWidth: 1,
    borderColor: '#F4DCBE',
    borderRadius: 12,
    padding: 12,
  },
  visibilityNoteText: { fontSize: 12, color: '#4D3A20', lineHeight: 18 },

  footerActions: { flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 12 },

  modalShade: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 22,
  },
  unlockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  rupeeCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EAF5EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rupeeGlyph: { fontSize: 24, fontWeight: '900', color: SELLER_GREEN },
  unlockTitle: { fontSize: 18, fontWeight: '900', color: '#111827', textAlign: 'center' },
  unlockDesc: { fontSize: 13, color: '#4B5563', textAlign: 'center', lineHeight: 19 },
  unlockBox: {
    width: '100%',
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#D3E8D6',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  unlockBoxSub: { fontSize: 11.5, fontWeight: '600', color: SELLER_GREEN, textAlign: 'center' },
  unlockBoxTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  unlockBtn: {
    width: '100%',
    backgroundColor: SELLER_GREEN,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  unlockBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  unlockCancelBtn: { paddingVertical: 8 },
  unlockCancelText: { fontSize: 13, fontWeight: '700', color: '#6B7280' },
});

