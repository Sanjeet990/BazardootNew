import { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Save,
  Edit,
  Trash2,
  CheckCircle2,
  XCircle,
  Package,
  RefreshCw,
  Plus,
  X,
  Tag,
  IndianRupee,
  Truck,
  ShieldCheck,
  Layers,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  MessageSquare,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { useAuth } from '../atoms/authAtom';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import ConfirmApprovalModal from '../components/ConfirmApprovalModal';
import MediaImagePicker from '../components/MediaImagePicker';
import AiAssistModal, { AiAssistButton, AiTextButton } from '../components/AiAssistModal';
import ProductCommentsTab from '../components/ProductCommentsTab';
import { setPageMeta } from '../utils/seo';

const APPROVER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager'];

const STEPS = [
  { id: 0, title: 'Basic Info', icon: Package },
  { id: 1, title: 'Media', icon: ImageIcon },
  { id: 2, title: 'Pricing & Offers', icon: IndianRupee },
  { id: 3, title: 'Inventory & Variants', icon: Layers },
  { id: 4, title: 'Shipping', icon: Truck },
  { id: 5, title: 'Compliance & SEO', icon: ShieldCheck },
];

export default function ProductFormPage({ productId, initialMode = 'view', onBack }) {
  const { user, activeRole } = useAuth();
  const isNew = !productId || productId === 'new';
  const visibleSteps = useMemo(
    () => (isNew ? STEPS : [...STEPS, { id: 6, title: 'Comments', icon: MessageSquare }]),
    [isNew]
  );
  const isSellerRole = activeRole === 'seller';
  const canApprove = APPROVER_ROLES.includes(activeRole);
  // Support agents get a strictly read-only product view.
  const isReadOnly = activeRole === 'customer_support_agent';

  const [isEditing, setIsEditing] = useState(
    !isReadOnly && (isNew || initialMode === 'edit' || initialMode === 'add')
  );
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    setIsEditing(!isReadOnly && (isNew || initialMode === 'edit' || initialMode === 'add'));
    setCurrentStep(0);
  }, [isNew, initialMode, productId, isReadOnly]);

  useEffect(() => {
    setPageMeta({
      title: `Bazardoot - ${isNew ? 'New Product' : isEditing ? 'Edit Product' : 'Product Details'}`,
      description: 'Create, inspect, and manage product details, GST, offers, coupons, and shipping.',
      keywords: 'bazardoot, product, catalog, gst, offers, coupons, shipping',
    });
  }, [isNew, isEditing]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [aiTask, setAiTask] = useState(null);
  const [hasOrders, setHasOrders] = useState(false);

  // Lookup data
  const [sellers, setSellers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [gstSlabs, setGstSlabs] = useState([]);
  const [units, setUnits] = useState([]);
  const [mediaItems, setMediaItems] = useState([]);
  const [sellerOffers, setSellerOffers] = useState([]);

  // Form state — every product input
  const [sellerId, setSellerId] = useState('');
  const [isQuickProduct, setIsQuickProduct] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState('pending');
  const [rejectionReason, setRejectionReason] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [appealedAt, setAppealedAt] = useState(null);
  const [approvedByName, setApprovedByName] = useState('');
  const [approvedAt, setApprovedAt] = useState(null);
  const [approvalNote, setApprovalNote] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);

  // Basic & Catalog
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [brand, setBrand] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryIds, setSubCategoryIds] = useState([]);
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [highlights, setHighlights] = useState([]);
  const [highlightInput, setHighlightInput] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');

  // Media
  const [coverImage, setCoverImage] = useState('');
  const [images, setImages] = useState([]);
  const [videoUrl, setVideoUrl] = useState('');

  // Pricing, GST & Commission
  const [mrp, setMrp] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const sellingPriceTouchedRef = useRef(false);
  const [costPrice, setCostPrice] = useState('');
  const [gstSlab, setGstSlab] = useState('');
  const [gstRate, setGstRate] = useState(0);
  const [isGstInclusive, setIsGstInclusive] = useState(true);
  const [hsnCode, setHsnCode] = useState('');

  // Promotions
  const [offerId, setOfferId] = useState('');

  // Inventory & Units
  const [unitId, setUnitId] = useState('');
  const [unitValue, setUnitValue] = useState('1');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [trackInventory, setTrackInventory] = useState(true);
  const [minOrderQuantity, setMinOrderQuantity] = useState('1');
  const [maxOrderQuantity, setMaxOrderQuantity] = useState('0');

  // Variants & Specifications
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState([]);
  const [specifications, setSpecifications] = useState([]);

  // Shipping & Package Dimensions
  const [weight, setWeight] = useState('500');
  const [weightUnit, setWeightUnit] = useState('g');
  const [length, setLength] = useState('15');
  const [width, setWidth] = useState('12');
  const [height, setHeight] = useState('8');
  const [isFreeShipping, setIsFreeShipping] = useState(false);
  const [shippingCharge, setShippingCharge] = useState('0');

  // Compliance, Return Policy & Warranty
  const [countryOfOrigin, setCountryOfOrigin] = useState('India');
  const [isReturnable, setIsReturnable] = useState(true);
  const [returnWindowDays, setReturnWindowDays] = useState('7');
  const [isReplaceable, setIsReplaceable] = useState(true);
  const [warrantyPeriod, setWarrantyPeriod] = useState('');
  const [manufacturingDate, setManufacturingDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [fssaiLicenseNo, setFssaiLicenseNo] = useState('');
  const [isFragile, setIsFragile] = useState(false);
  const [requiresPrescription, setRequiresPrescription] = useState(false);

  // SEO
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaKeywords, setMetaKeywords] = useState('');

  // Load initial lookups + product
  useEffect(() => {
    let active = true;
    async function loadAll() {
      setLoading(true);
      try {
        const [sellersRes, catRes, gstRes, unitRes, mediaRes] = await Promise.all([
          apiClient.get('/api/products/sellers'),
          apiClient.get('/api/categories', { params: { page: 1, limit: 100 } }),
          apiClient.get('/api/gst/select'),
          apiClient.get('/api/units', { params: { page: 1, limit: 100 } }),
          apiClient.get('/api/media', { params: { page: 1, limit: 60 } }),
        ]);

        if (!active) return;

        const sellerList = sellersRes.data?.data || [];
        setSellers(sellerList);
        setCategories(catRes.data?.data || []);
        setGstSlabs(gstRes.data?.data || []);
        setUnits(unitRes.data?.data || []);
        setMediaItems(mediaRes.data?.data?.items || []);

        if (!isNew) {
          const prodRes = await apiClient.get(`/api/products/${productId}`);
          if (!active) return;
          const p = prodRes.data?.data;
          if (p) {
            setSellerId(p.sellerId?._id || p.sellerId || '');
            setHasOrders(Boolean(p.hasOrders));
            setIsQuickProduct(Boolean(p.isQuickProduct));
            setIsApproved(Boolean(p.isApproved));
            setApprovalStatus(p.approvalStatus || (p.isApproved ? 'approved' : 'pending'));
            setRejectionReason(p.rejectionReason || '');
            setAppealReason(p.appealReason || '');
            setAppealedAt(p.appealedAt || null);
            setApprovedByName(p.approvedBy?.name || '');
            setApprovedAt(p.approvedAt || null);
            setApprovalNote(p.approvalNote || '');
            setIsActive(Boolean(p.isActive));
            setIsFeatured(Boolean(p.isFeatured));

            setName(p.name || '');
            setSlug(p.slug || '');
            setSku(p.sku || '');
            setBarcode(p.barcode || '');
            setBrand(p.brand || '');
            setManufacturer(p.manufacturer || '');
            setModelNumber(p.modelNumber || '');
            setCategoryId(p.categoryId?._id || p.categoryId || '');
            setSubCategoryIds((p.subCategoryIds || []).map((c) => String(c._id || c)));
            setShortDescription(p.shortDescription || '');
            setDescription(p.description || '');
            setHighlights(Array.isArray(p.highlights) ? p.highlights : []);
            setTags(Array.isArray(p.tags) ? p.tags : []);

            setCoverImage(p.coverImage || '');
            setImages(Array.isArray(p.images) ? p.images : []);
            setVideoUrl(p.videoUrl || '');

            setMrp(p.mrp ?? '');
            setSellingPrice(p.sellingPrice ?? '');
            sellingPriceTouchedRef.current = true;
            setCostPrice(p.costPrice ?? '');
            setGstSlab(p.gstSlab?._id || p.gstSlab || '');
            setGstRate(p.gstRate ?? 0);
            setIsGstInclusive(p.isGstInclusive !== undefined ? Boolean(p.isGstInclusive) : true);
            setHsnCode(p.hsnCode || '');

            setOfferId(p.offerId?._id || p.offerId || '');

            setUnitId(p.unitId?._id || p.unitId || '');
            setUnitValue(String(p.unitValue ?? 1));
            setStockQuantity(String(p.stockQuantity ?? 0));
            setLowStockThreshold(String(p.lowStockThreshold ?? 5));
            setTrackInventory(p.trackInventory !== undefined ? Boolean(p.trackInventory) : true);
            setMinOrderQuantity(String(p.minOrderQuantity ?? 1));
            setMaxOrderQuantity(String(p.maxOrderQuantity ?? 0));

            setHasVariants(Boolean(p.hasVariants));
            setVariants(
              Array.isArray(p.variants)
                ? p.variants.map((v) => ({
                    ...v,
                    images: Array.isArray(v.images) && v.images.length > 0 ? v.images : v.image ? [v.image] : [],
                  }))
                : []
            );
            setSpecifications(Array.isArray(p.specifications) ? p.specifications : []);

            setWeight(String(p.weight ?? 500));
            setWeightUnit(p.weightUnit || 'g');
            setLength(String(p.length ?? 15));
            setWidth(String(p.width ?? 12));
            setHeight(String(p.height ?? 8));
            setIsFreeShipping(Boolean(p.isFreeShipping));
            setShippingCharge(String(p.sellerShippingContribution ?? p.shippingCharge ?? 0));

            setCountryOfOrigin(p.countryOfOrigin || 'India');
            setIsReturnable(p.isReturnable !== undefined ? Boolean(p.isReturnable) : true);
            setReturnWindowDays(String(p.returnWindowDays ?? 7));
            setIsReplaceable(p.isReplaceable !== undefined ? Boolean(p.isReplaceable) : true);
            setWarrantyPeriod(p.warrantyPeriod || '');
            setManufacturingDate(p.manufacturingDate ? new Date(p.manufacturingDate).toISOString().slice(0, 10) : '');
            setExpiryDate(p.expiryDate ? new Date(p.expiryDate).toISOString().slice(0, 10) : '');
            setFssaiLicenseNo(p.fssaiLicenseNo || '');
            setIsFragile(Boolean(p.isFragile));
            setRequiresPrescription(Boolean(p.requiresPrescription));

            setMetaTitle(p.metaTitle || '');
            setMetaDescription(p.metaDescription || '');
            setMetaKeywords(p.metaKeywords || '');
          }
        } else {
          sellingPriceTouchedRef.current = false;
          if (isSellerRole && user?._id) {
            setSellerId(user._id);
          } else if (sellerList.length === 1) {
            setSellerId(sellerList[0]._id);
          }
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load product form data.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAll();
    return () => {
      active = false;
    };
  }, [isNew, productId, isSellerRole, user?._id]);

  // Load seller-applicable offers whenever sellerId changes
  useEffect(() => {
    if (!sellerId) {
      setSellerOffers([]);
      return;
    }
    let active = true;
    async function loadPromotions() {
      try {
        const offersRes = await apiClient.get(`/api/offers/seller/${sellerId}`);
        if (!active) return;
        const items = offersRes.data?.data || [];
        setSellerOffers(items);
        // If the product already has an offer attached that is no longer applicable
        // for this seller (e.g. offer scope changed), clear it so the form stays consistent.
        setOfferId((prev) => {
          if (!prev) return prev;
          const stillApplicable = items.some((o) => String(o._id) === String(prev));
          if (!stillApplicable) {
            setTimeout(() => {
              toast.warning('Previously applied offer is no longer applicable for this seller and was cleared.');
            }, 0);
            return '';
          }
          return prev;
        });
      } catch {
        // Non-fatal
      }
    }
    loadPromotions();
    return () => {
      active = false;
    };
  }, [sellerId]);

  const selectedSellerObj = useMemo(
    () => sellers.find((s) => String(s._id) === String(sellerId)) || null,
    [sellers, sellerId]
  );
  const isQuickEligible = Boolean(selectedSellerObj?.isQuickEligible);

  const selectedCategoryName = useMemo(() => {
    const cat = categories.find((c) => String(c._id) === String(categoryId));
    return cat?.name || '';
  }, [categories, categoryId]);

  useEffect(() => {
    if (sellerId && selectedSellerObj && !isQuickEligible && isQuickProduct) {
      setIsQuickProduct(false);
    }
  }, [sellerId, selectedSellerObj, isQuickEligible, isQuickProduct]);

  const handleCategoryChange = (newCatId) => {
    setCategoryId(newCatId);
    const cat = categories.find((c) => String(c._id) === String(newCatId));
    if (cat) {
      if (cat.gstSlab?._id || cat.gstSlab) {
        const slabId = String(cat.gstSlab._id || cat.gstSlab);
        setGstSlab(slabId);
        const slabObj = gstSlabs.find((g) => String(g._id) === slabId);
        if (slabObj) setGstRate(slabObj.rate);
      }
    }
  };

  const handleGstChange = (newSlabId) => {
    setGstSlab(newSlabId);
    const slabObj = gstSlabs.find((g) => String(g._id) === String(newSlabId));
    setGstRate(slabObj ? slabObj.rate : 0);
  };

  const pricingPreview = useMemo(() => {
    const m = Number(mrp) || 0;
    const sp = Number(sellingPrice) || 0;
    const discountPct = m > 0 && sp <= m ? Math.round(((m - sp) / m) * 10000) / 100 : 0;

    let afterOffer = sp;
    const selectedOffer = sellerOffers.find((o) => String(o._id) === String(offerId));
    if (selectedOffer && sp > 0) {
      if (selectedOffer.discountType === 'flat') {
        afterOffer = Math.max(0, sp - selectedOffer.discountValue);
      } else {
        afterOffer = Math.max(0, sp - (sp * selectedOffer.discountValue) / 100);
      }
    }

    const rate = Number(gstRate) || 0;
    const gstAmount = isGstInclusive
      ? Math.round((afterOffer - afterOffer / (1 + rate / 100)) * 100) / 100
      : Math.round(((afterOffer * rate) / 100) * 100) / 100;
    const finalWithGst = isGstInclusive ? afterOffer : Math.round((afterOffer + gstAmount) * 100) / 100;

    return { discountPct, afterOffer: Math.round(afterOffer * 100) / 100, gstAmount, finalWithGst };
  }, [mrp, sellingPrice, offerId, sellerOffers, gstRate, isGstInclusive]);

  const toggleArrayItem = (arr, setArr, val) => {
    if (arr.includes(val)) {
      setArr(arr.filter((item) => item !== val));
    } else {
      setArr([...arr, val]);
    }
  };

  const addHighlight = () => {
    const trimmed = highlightInput.trim();
    if (!trimmed) return;
    setHighlights([...highlights, trimmed]);
    setHighlightInput('');
  };

  const addTag = () => {
    const trimmed = tagInput.trim();
    if (!trimmed || tags.includes(trimmed)) return;
    setTags([...tags, trimmed]);
    setTagInput('');
  };

  const addSpec = () => {
    setSpecifications([...specifications, { key: '', value: '' }]);
  };

  const addVariant = () => {
    setVariants([
      ...variants,
      {
        sku: '',
        name: '',
        attributes: [{ key: 'Size', value: '' }],
        mrp: Number(mrp) || 0,
        sellingPrice: Number(sellingPrice) || 0,
        stockQuantity: 0,
        image: '',
        images: [],
      },
    ]);
  };

  const validateStep = (stepIndex) => {
    if (!isEditing) return true;
    if (stepIndex === 0) {
      if (!sellerId) {
        toast.warning('Please select a Seller.');
        return false;
      }
      if (!name.trim()) {
        toast.warning('Please enter the Product Name.');
        return false;
      }
      if (!categoryId) {
        toast.warning('Please select a Primary Category.');
        return false;
      }
    }
    if (stepIndex === 2) {
      if (mrp === '' || Number(mrp) < 0) {
        toast.warning('Please enter a valid MRP.');
        return false;
      }
      if (sellingPrice === '' || Number(sellingPrice) < 0) {
        toast.warning('Please enter a valid Selling Price.');
        return false;
      }
      if (Number(sellingPrice) > Number(mrp)) {
        toast.warning('Selling price cannot exceed MRP.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    setCurrentStep((s) => Math.min(visibleSteps.length - 1, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrev = () => {
    setCurrentStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStepClick = (targetIdx) => {
    setCurrentStep(targetIdx);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!validateStep(0)) {
      setCurrentStep(0);
      return;
    }
    if (!validateStep(2)) {
      setCurrentStep(2);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        sellerId,
        isQuickProduct: isQuickEligible ? isQuickProduct : false,
        name: name.trim(),
        slug: slug.trim(),
        sku: sku.trim(),
        barcode: barcode.trim(),
        brand: brand.trim(),
        manufacturer: manufacturer.trim(),
        modelNumber: modelNumber.trim(),
        categoryId,
        subCategoryIds,
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        highlights,
        tags,
        coverImage,
        images,
        videoUrl: videoUrl.trim(),
        mrp: Number(mrp),
        sellingPrice: Number(sellingPrice),
        costPrice: Number(costPrice) || 0,
        gstSlab: gstSlab || null,
        gstRate: Number(gstRate) || 0,
        isGstInclusive,
        hsnCode: hsnCode.trim(),
        offerId: offerId || null,
        unitId: unitId || null,
        unitValue: Number(unitValue) || 1,
        stockQuantity: Number(stockQuantity) || 0,
        lowStockThreshold: Number(lowStockThreshold) || 0,
        trackInventory,
        minOrderQuantity: Number(minOrderQuantity) || 1,
        maxOrderQuantity: Number(maxOrderQuantity) || 0,
        hasVariants,
        variants: hasVariants
          ? variants
              .filter((v) => v.name && v.name.trim())
              .map((v) => {
                const imgs = Array.isArray(v.images) ? v.images.filter(Boolean) : v.image ? [v.image] : [];
                return { ...v, images: imgs, image: imgs[0] || '' };
              })
          : [],
        specifications: specifications.filter((s) => s.key?.trim() && s.value?.trim()),
        weight: Number(weight) || 500,
        weightUnit,
        length: Number(length) || 15,
        width: Number(width) || 12,
        height: Number(height) || 8,
        isFreeShipping,
        sellerShippingContribution: Number(shippingCharge) || 0,
        shippingCharge: Number(shippingCharge) || 0,
        countryOfOrigin: countryOfOrigin.trim() || 'India',
        isReturnable,
        returnWindowDays: Number(returnWindowDays) || 0,
        isReplaceable,
        warrantyPeriod: warrantyPeriod.trim(),
        manufacturingDate: manufacturingDate || null,
        expiryDate: expiryDate || null,
        fssaiLicenseNo: fssaiLicenseNo.trim(),
        isFragile,
        requiresPrescription,
        isActive,
        isFeatured: canApprove ? isFeatured : undefined,
        metaTitle: metaTitle.trim(),
        metaDescription: metaDescription.trim(),
        metaKeywords: metaKeywords.trim(),
      };

      if (isNew) {
        await apiClient.post('/api/products', payload);
        toast.success('Product created successfully.');
        onBack?.();
      } else {
        await apiClient.put(`/api/products/${productId}`, payload);
        toast.success('Product updated successfully.');
        setIsEditing(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await apiClient.delete(`/api/products/${productId}`);
      toast.success(`Product "${name}" deleted successfully.`);
      setDeleteModalOpen(false);
      onBack?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete product.');
    } finally {
      setDeleting(false);
    }
  };

  const handleApprovalConfirm = async (note) => {
    setApproving(true);
    const nextApproved = !isApproved;
    try {
      const res = await apiClient.patch(`/api/products/${productId}/approval`, {
        isApproved: nextApproved,
        approvalNote: note,
      });
      const updated = res.data?.data;
      setIsApproved(Boolean(updated?.isApproved ?? nextApproved));
      setApprovalStatus(updated?.approvalStatus || (nextApproved ? 'approved' : 'rejected'));
      setRejectionReason(updated?.rejectionReason || (!nextApproved ? note : ''));
      setApprovalNote(updated?.approvalNote || note || '');
      setApprovedAt(updated?.approvedAt || null);
      toast.success(nextApproved ? 'Product approved.' : 'Product rejected.');
      setApprovalModalOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update approval status.');
    } finally {
      setApproving(false);
    }
  };

  const slugifyAi = (value) =>
    String(value || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 90);

  const applyProductContent = (result) => {
    if (!result || typeof result !== 'object') return;

    if (result.name) setName(String(result.name).slice(0, 200));
    if (result.slug) setSlug(slugifyAi(result.slug));
    if (result.shortDescription) setShortDescription(String(result.shortDescription));
    if (result.description) setDescription(String(result.description));

    if (Array.isArray(result.highlights) && result.highlights.length > 0) {
      setHighlights(result.highlights.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 12));
    }
    if (Array.isArray(result.tags) && result.tags.length > 0) {
      const nextTags = result.tags
        .map((tag) => String(tag || '').replace(/^#/, '').trim().toLowerCase())
        .filter(Boolean);
      setTags([...new Set(nextTags)].slice(0, 20));
    }
    if (Array.isArray(result.specifications) && result.specifications.length > 0) {
      setSpecifications(
        result.specifications
          .filter((spec) => spec && (spec.key || spec.value))
          .map((spec) => ({ key: String(spec.key || ''), value: String(spec.value || '') }))
          .slice(0, 20)
      );
    }

    if (result.metaTitle) setMetaTitle(String(result.metaTitle));
    if (result.metaDescription) setMetaDescription(String(result.metaDescription));
    if (result.metaKeywords) {
      setMetaKeywords(
        Array.isArray(result.metaKeywords) ? result.metaKeywords.join(', ') : String(result.metaKeywords)
      );
    }

    toast.success('AI product draft applied. Review the fields before saving.');
  };

  const applyProductSeo = (result) => {
    if (!result || typeof result !== 'object') return;
    if (result.metaTitle) setMetaTitle(String(result.metaTitle));
    if (result.metaDescription) setMetaDescription(String(result.metaDescription));
    if (result.metaKeywords) {
      setMetaKeywords(
        Array.isArray(result.metaKeywords) ? result.metaKeywords.join(', ') : String(result.metaKeywords)
      );
    }
    toast.success('AI SEO metadata applied. Review before saving.');
  };

  const applyProductSpecifications = (result) => {
    const rows = Array.isArray(result?.specifications)
      ? result.specifications
      : Array.isArray(result)
      ? result
      : [];

    const cleaned = rows
      .filter((spec) => spec && (spec.key || spec.value))
      .map((spec) => ({ key: String(spec.key || ''), value: String(spec.value || '') }))
      .slice(0, 20);

    if (cleaned.length === 0) {
      toast.warning('The AI could not infer specifications. Add more product details and try again.');
      return;
    }

    setSpecifications(cleaned);
    toast.success('AI specifications applied. Review before saving.');
  };

  const handleAiApply = (result) => {
    if (aiTask === 'product_seo') applyProductSeo(result);
    else if (aiTask === 'product_specifications') applyProductSpecifications(result);
    else applyProductContent(result);
  };

  const productAiContext = {
    name,
    brand,
    category: selectedCategoryName,
    shortDescription,
    description,
    highlights,
    tags,
    specifications,
    metaTitle,
    metaDescription,
    metaKeywords,
  };

  const AI_TASK_META = {
    product_content: {
      title: 'AI Product Content',
      description:
        'Generate the product title, descriptions, highlights, tags, specifications and SEO from a few keywords.',
      applyLabel: 'Apply to product',
    },
    product_seo: {
      title: 'AI SEO Metadata',
      description: 'Create a search-friendly meta title, description and keywords for this product.',
      applyLabel: 'Apply SEO fields',
    },
    product_specifications: {
      title: 'AI Specifications',
      description: 'Infer a clean specification table from the product name, category and known attributes.',
      applyLabel: 'Apply specifications',
    },
  };

  const aiModalMeta = AI_TASK_META[aiTask] || AI_TASK_META.product_content;

  const categoryNameOptions = useMemo(() => {
    const names = (Array.isArray(categories) ? categories : [])
      .map((c) => String(c?.name || '').trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    return names.map((n) => ({ value: n, label: n }));
  }, [categories]);

  const suggestedCategoryNames = useMemo(() => {
    const picked = new Set();

    // Keep already-selected product categories first.
    if (selectedCategoryName) picked.add(selectedCategoryName);
    if (Array.isArray(subCategoryIds) && subCategoryIds.length > 0) {
      for (const id of subCategoryIds) {
        const cat = (categories || []).find((c) => String(c._id) === String(id));
        if (cat?.name) picked.add(String(cat.name).trim());
      }
    }
    if (picked.size > 0) return Array.from(picked);

    // Auto-suggest from product details when no category is selected yet.
    const hay = `${name || ''} ${brand || ''} ${shortDescription || ''} ${(tags || []).join(' ')} ${(highlights || []).join(' ')}`
      .toLowerCase()
      .trim();
    if (!hay) return [];
    const tokens = hay.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
    const scored = [];
    for (const cat of categories || []) {
      const cname = String(cat?.name || '').trim();
      if (!cname) continue;
      const lower = cname.toLowerCase();
      let score = 0;
      const nameLower = String(name || '').toLowerCase();
      if (nameLower && (nameLower.includes(lower) || lower.includes(nameLower))) score += 8;
      for (const t of tokens) {
        if (lower.includes(t) || t.includes(lower)) score += 2;
      }
      const desc = String(cat?.description || '').toLowerCase();
      for (const t of tokens) {
        if (desc && desc.includes(t)) score += 1;
      }
      if (score >= 2) scored.push({ name: cname, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((s) => s.name);
  }, [selectedCategoryName, subCategoryIds, categories, name, brand, shortDescription, tags, highlights]);

  const aiFields =
    aiTask === 'product_seo'
      ? [
          {
            key: 'productName',
            label: 'Product name',
            type: 'text',
            defaultValue: name,
            placeholder: 'e.g. Organic Darjeeling Green Tea 250g',
            required: true,
          },
          {
            key: 'category',
            label: 'Categories',
            type: 'multiselect',
            defaultValue: suggestedCategoryNames,
            options: categoryNameOptions,
            hint:
              suggestedCategoryNames.length > 0
                ? 'Auto-suggested from product details / selected product categories. You can select multiple.'
                : 'Select one or more categories to guide the AI.',
          },
          {
            key: 'keywords',
            label: 'Focus keywords / benefits',
            type: 'textarea',
            rows: 3,
            defaultValue: [...highlights, ...tags].join(', '),
            placeholder: 'organic green tea, 250g, antioxidant, daily wellness',
          },
          {
            key: 'tone',
            label: 'Tone',
            type: 'select',
            defaultValue: 'Professional',
            options: ['Professional', 'Friendly', 'Premium', 'Playful'],
          },
        ]
      : aiTask === 'product_specifications'
      ? [
          {
            key: 'productName',
            label: 'Product name',
            type: 'text',
            defaultValue: name,
            placeholder: 'e.g. Organic Darjeeling Green Tea 250g',
            required: true,
          },
          {
            key: 'category',
            label: 'Categories',
            type: 'multiselect',
            defaultValue: suggestedCategoryNames,
            options: categoryNameOptions,
            hint:
              suggestedCategoryNames.length > 0
                ? 'Auto-suggested from product details / selected product categories. You can select multiple.'
                : 'Select one or more categories to guide the AI.',
          },
          {
            key: 'keywords',
            label: 'Known attributes / pack details',
            type: 'textarea',
            rows: 4,
            defaultValue: [
              shortDescription,
              ...highlights,
              ...specifications.filter((s) => s.key || s.value).map((s) => `${s.key}: ${s.value}`),
            ]
              .filter(Boolean)
              .join('\n'),
            placeholder: 'Pack size, material, colour, flavour, usage…',
          },
        ]
      : [
          {
            key: 'productName',
            label: 'Product name / working title',
            type: 'text',
            defaultValue: name,
            placeholder: 'e.g. Organic Darjeeling Green Tea 250g',
            required: true,
          },
          {
            key: 'category',
            label: 'Categories',
            type: 'multiselect',
            defaultValue: suggestedCategoryNames,
            options: categoryNameOptions,
            hint:
              suggestedCategoryNames.length > 0
                ? 'Auto-suggested from product details / selected product categories. You can select multiple.'
                : 'Select one or more categories to guide the AI.',
          },
          { key: 'brand', label: 'Brand', type: 'text', defaultValue: brand },
          {
            key: 'keywords',
            label: 'Key features / keywords',
            type: 'textarea',
            rows: 3,
            defaultValue: [shortDescription, ...highlights].filter(Boolean).join('\n'),
            placeholder: 'Pack size, material, colour, flavour, who it is for…',
          },
          {
            key: 'tone',
            label: 'Tone',
            type: 'select',
            defaultValue: 'Professional',
            options: ['Professional', 'Friendly', 'Premium', 'Playful'],
          },
          {
            key: 'language',
            label: 'Language',
            type: 'select',
            defaultValue: 'English (India)',
            options: ['English (India)', 'Hindi', 'Hinglish'],
          },
          {
            key: 'mode',
            label: 'Mode',
            type: 'select',
            defaultValue:
              description || shortDescription || highlights.length > 0 || tags.length > 0
                ? 'Improve existing copy'
                : 'Create fresh copy',
            options: ['Create fresh copy', 'Improve existing copy'],
            wide: true,
            hint: '“Improve” keeps the current facts and rewrites the existing copy. Applying replaces non-empty fields on the left.',
          },
        ];

  const inputCls =
    'w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 disabled:opacity-70 disabled:cursor-not-allowed';
  const labelCls = 'block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5';
  const cardCls = 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5 shadow-sm';

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-sky-500" />
        <span className="text-sm font-semibold">Loading product details...</span>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-4 max-w-5xl w-full mx-auto pb-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {isNew ? 'Add New Product' : isEditing ? `Edit: ${name}` : name || 'Product Details'}
              </h2>
              {!isNew && (
                <span
                  className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    approvalStatus === 'approved'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : approvalStatus === 'rejected'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                  }`}
                >
                  {approvalStatus === 'approved' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  <span>{approvalStatus === 'approved' ? 'Approved' : approvalStatus === 'rejected' ? 'Rejected' : 'Pending Approval'}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Step {currentStep + 1} of {visibleSteps.length}: {visibleSteps[currentStep]?.title}
              {!isNew && approvedByName
                ? ` • Approved by ${approvedByName}${approvedAt ? ` on ${new Date(approvedAt).toLocaleDateString()}` : ''}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isNew && canApprove && (
            <button
              type="button"
              onClick={() => setApprovalModalOpen(true)}
              className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                approvalStatus === 'approved'
                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {approvalStatus === 'approved' ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{approvalStatus === 'approved' ? 'Reject' : 'Approve'}</span>
            </button>
          )}

          {!isNew && isEditing && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          )}

          {!isNew && !isEditing && !isReadOnly && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          {!isNew && !isReadOnly && (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 text-xs font-bold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      {/* Stepper Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 shadow-sm">
        <div className={`grid grid-cols-2 sm:grid-cols-3 ${isNew ? 'lg:grid-cols-6' : 'lg:grid-cols-7'} gap-1.5`}>
          {visibleSteps.map((step) => {
            const Icon = step.icon;
            const active = currentStep === step.id;
            const completed = currentStep > step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => handleStepClick(step.id)}
                className={`flex items-center space-x-2 px-3 py-2.5 rounded-xl text-left transition-all ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : completed
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50'
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : completed
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : step.id + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold truncate flex items-center space-x-1">
                    <Icon className="w-3 h-3 shrink-0 hidden sm:inline" />
                    <span className="truncate">{step.title}</span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* STEP 1: Basic Info */}
        {currentStep === 0 && (
          <div className={cardCls}>
            {isEditing && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-gradient-to-r from-violet-50 to-sky-50 dark:from-violet-950/30 dark:to-sky-950/30 border border-violet-200 dark:border-violet-900/50">
                <div className="flex items-start space-x-2.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">AI Content Assistant</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Generate the title, descriptions, highlights, tags, specifications and SEO from a few keywords.
                    </p>
                  </div>
                </div>
                <AiAssistButton
                  label="Generate with AI"
                  onClick={() => setAiTask('product_content')}
                  className="self-start sm:self-auto"
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Seller *</label>
                <select
                  value={sellerId}
                  onChange={(e) => setSellerId(e.target.value)}
                  disabled={!isEditing || isSellerRole || (!isNew && hasOrders)}
                  className={inputCls}
                >
                  <option value="">Select Seller</option>
                  {sellers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.sellerStoreAddress?.businessName || s.name}
                      {s.sellerStoreAddress?.district
                        ? ` (${s.sellerStoreAddress.district}, ${s.sellerStoreAddress.state})`
                        : ''}
                    </option>
                  ))}
                </select>
                {!isNew && hasOrders && (
                  <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                    Seller cannot be changed because this product has already received an order.
                  </p>
                )}
              </div>

              <div>
                <label className={labelCls}>Product Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!isEditing}
                  placeholder="e.g., Organic Darjeeling Green Tea 250g"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Primary Category *</label>
                <select
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>URL Slug (Auto-generated if blank)</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  disabled={!isEditing}
                  placeholder="organic-darjeeling-green-tea-250g"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>SKU</label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  disabled={!isEditing}
                  placeholder="e.g., BD-TEA-001"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Barcode / EAN / UPC / GTIN</label>
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  disabled={!isEditing}
                  placeholder="e.g., 8901234567890"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Brand</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  disabled={!isEditing}
                  placeholder="e.g., Bazardoot Organics"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Manufacturer</label>
                <input
                  type="text"
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  disabled={!isEditing}
                  placeholder="Manufacturer name"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Model Number</label>
                <input
                  type="text"
                  value={modelNumber}
                  onChange={(e) => setModelNumber(e.target.value)}
                  disabled={!isEditing}
                  placeholder="Model / Part No."
                  className={inputCls}
                />
              </div>
            </div>

            {/* Is Quick Product */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <label
                className={`inline-flex items-center space-x-2.5 text-xs font-bold ${
                  !isQuickEligible
                    ? 'text-slate-400 dark:text-slate-500 cursor-not-allowed'
                    : 'text-slate-800 dark:text-slate-200 cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isQuickEligible ? isQuickProduct : false}
                  onChange={(e) => setIsQuickProduct(e.target.checked)}
                  disabled={!isEditing || !isQuickEligible}
                  className="w-4 h-4 rounded text-sky-600 disabled:opacity-50"
                />
                <span>Is Quick Product</span>
              </label>
              {sellerId && !isQuickEligible && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  We do not have a franchiese at your location for quick products
                </p>
              )}
              {sellerId && isQuickEligible && (
                <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  Eligible for Quick Delivery under franchise: {selectedSellerObj?.quickFranchiseName}
                </p>
              )}
            </div>

            {categories.length > 0 && (
              <div>
                <label className={labelCls}>Additional / Sub Categories</label>
                <div className="flex flex-wrap gap-2">
                  {categories
                    .filter((c) => String(c._id) !== String(categoryId))
                    .map((c) => {
                      const selected = subCategoryIds.includes(String(c._id));
                      return (
                        <button
                          key={c._id}
                          type="button"
                          disabled={!isEditing}
                          onClick={() => toggleArrayItem(subCategoryIds, setSubCategoryIds, String(c._id))}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                            selected
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          } disabled:opacity-70`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Short Description</label>
                <textarea
                  rows={2}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  disabled={!isEditing}
                  placeholder="Brief 1-2 line summary shown on product cards"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Full Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={!isEditing}
                  placeholder="Detailed product description, usage instructions, ingredients..."
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Key Highlights (Bullet Points)</label>
                {isEditing && (
                  <div className="flex space-x-2 mb-2">
                    <input
                      type="text"
                      value={highlightInput}
                      onChange={(e) => setHighlightInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addHighlight())}
                      placeholder="Add a key feature & press Add"
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={addHighlight}
                      className="px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}
                <div className="space-y-1.5">
                  {highlights.map((h, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <span>• {h}</span>
                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => setHighlights(highlights.filter((_, idx) => idx !== i))}
                          className="text-rose-500 hover:text-rose-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className={labelCls}>Search Tags</label>
                {isEditing && (
                  <div className="flex space-x-2 mb-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                      placeholder="Add tag & press Add"
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={addTag}
                      className="px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((t, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <span>#{t}</span>
                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => setTags(tags.filter((_, idx) => idx !== i))}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Media */}
        {currentStep === 1 && (
          <div className={cardCls}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <label className={labelCls}>Primary Cover Image</label>
                {isEditing ? (
                  <MediaImagePicker value={coverImage} onChange={setCoverImage} />
                ) : coverImage ? (
                  <img
                    src={
                      coverImage.startsWith('http') || coverImage.startsWith('/')
                        ? coverImage
                        : `/api/media/${coverImage}/file?role=${encodeURIComponent(activeRole || '')}`
                    }
                    alt={name}
                    className="w-40 h-40 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <p className="text-xs text-slate-400">No cover image selected.</p>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className={labelCls}>Additional Gallery Images</label>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-56 overflow-y-auto p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                    {mediaItems.map((m) => {
                      const selected = images.includes(m._id);
                      return (
                        <button
                          key={m._id}
                          type="button"
                          disabled={!isEditing}
                          onClick={() => toggleArrayItem(images, setImages, m._id)}
                          className={`relative rounded-lg overflow-hidden border-2 aspect-square transition-all ${
                            selected
                              ? 'border-sky-500 ring-2 ring-sky-500/30'
                              : 'border-transparent opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img src={m.url} alt={m.originalName} className="w-full h-full object-cover" />
                        </button>
                      );
                    })}
                    {mediaItems.length === 0 && (
                      <p className="col-span-full text-xs text-slate-400 py-4 text-center">No media assets found.</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Product Video URL (Optional)</label>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    disabled={!isEditing}
                    placeholder="https://youtube.com/watch?v=..."
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Pricing, GST & Offers */}
        {currentStep === 2 && (
          <div className={cardCls}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className={labelCls}>MRP (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={mrp}
                  onChange={(e) => {
                    const nextMrp = e.target.value;
                    setMrp(nextMrp);
                    if (isNew && !sellingPriceTouchedRef.current) {
                      setSellingPrice(nextMrp);
                    }
                  }}
                  disabled={!isEditing}
                  placeholder="0.00"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Selling Price (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={sellingPrice}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSellingPrice(next);
                    sellingPriceTouchedRef.current = !(isNew && next === '');
                  }}
                  disabled={!isEditing}
                  placeholder="0.00"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Cost Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  disabled={!isEditing}
                  placeholder="0.00"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>GST Slab</label>
                <select
                  value={gstSlab}
                  onChange={(e) => handleGstChange(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                >
                  <option value="">No GST / Exempt (0%)</option>
                  {gstSlabs.map((g) => (
                    <option key={g._id} value={g._id}>
                      {g.label} ({g.rate}%)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>HSN / SAC Code</label>
                <input
                  type="text"
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  disabled={!isEditing}
                  placeholder="e.g., 0902"
                  className={inputCls}
                />
              </div>

              <div className="flex items-center space-x-2 pt-6">
                <input
                  id="isGstInclusive"
                  type="checkbox"
                  checked={isGstInclusive}
                  onChange={(e) => setIsGstInclusive(e.target.checked)}
                  disabled={!isEditing}
                  className="w-4 h-4 rounded text-sky-600"
                />
                <label htmlFor="isGstInclusive" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Selling Price is GST Inclusive
                </label>
              </div>

              <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/50 text-xs">
                <p className="font-bold text-sky-700 dark:text-sky-300">Live Price Breakdown</p>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Discount: <strong>{pricingPreview.discountPct}%</strong> • After Offer:{' '}
                  <strong>₹{pricingPreview.afterOffer}</strong>
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  GST ({gstRate}%): <strong>₹{pricingPreview.gstAmount}</strong> • Final:{' '}
                  <strong>₹{pricingPreview.finalWithGst}</strong>
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="max-w-md">
                <label className={labelCls}>Applicable Offer</label>
                <select
                  value={offerId}
                  onChange={(e) => setOfferId(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                >
                  <option value="">No Offer Applied</option>
                  {sellerOffers.map((o) => (
                    <option key={o._id} value={o._id}>
                      {o.name} ({o.discountType === 'flat' ? `₹${o.discountValue} off` : `${o.discountValue}% off`} •{' '}
                      {o.scope})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Offers are bound at the product level; coupons are applied at order checkout.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Inventory, Specifications & Variants */}
        {currentStep === 3 && (
          <div className={cardCls}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className={labelCls}>Unit</label>
                <select
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                >
                  <option value="">Select Unit</option>
                  {units.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.unitName} {u.symbol ? `(${u.symbol})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Unit Quantity / Pack Size</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={unitValue}
                  onChange={(e) => setUnitValue(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Stock Quantity</label>
                <input
                  type="number"
                  min="0"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Low Stock Alert Threshold</label>
                <input
                  type="number"
                  min="0"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Min Order Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={minOrderQuantity}
                  onChange={(e) => setMinOrderQuantity(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Max Order Quantity (0 = Unlimited)</label>
                <input
                  type="number"
                  min="0"
                  value={maxOrderQuantity}
                  onChange={(e) => setMaxOrderQuantity(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>

              <div className="flex items-center space-x-2 pt-6">
                <input
                  id="trackInventory"
                  type="checkbox"
                  checked={trackInventory}
                  onChange={(e) => setTrackInventory(e.target.checked)}
                  disabled={!isEditing}
                  className="w-4 h-4 rounded text-sky-600"
                />
                <label htmlFor="trackInventory" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Track Inventory
                </label>
              </div>
            </div>

            {/* Specifications */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className={labelCls}>Technical / Product Specifications</label>
                {isEditing && (
                  <div className="flex items-center gap-3">
                    <AiTextButton label="Generate specs" onClick={() => setAiTask('product_specifications')} />
                    <button
                      type="button"
                      onClick={addSpec}
                      className="inline-flex items-center space-x-1 text-xs font-bold text-sky-600 hover:text-sky-500"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Spec</span>
                    </button>
                  </div>
                )}
              </div>
              {specifications.map((spec, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={spec.key}
                    disabled={!isEditing}
                    onChange={(e) => {
                      const next = [...specifications];
                      next[idx] = { ...next[idx], key: e.target.value };
                      setSpecifications(next);
                    }}
                    placeholder="Attribute (e.g., Color, Material)"
                    className={`${inputCls} sm:col-span-5`}
                  />
                  <input
                    type="text"
                    value={spec.value}
                    disabled={!isEditing}
                    onChange={(e) => {
                      const next = [...specifications];
                      next[idx] = { ...next[idx], value: e.target.value };
                      setSpecifications(next);
                    }}
                    placeholder="Value (e.g., Cotton, 100% Organic)"
                    className={`${inputCls} sm:col-span-6`}
                  />
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setSpecifications(specifications.filter((_, i) => i !== idx))}
                      className="sm:col-span-1 p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg justify-self-end"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Variants */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center space-x-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={hasVariants}
                    onChange={(e) => setHasVariants(e.target.checked)}
                    disabled={!isEditing}
                    className="w-4 h-4 rounded text-sky-600"
                  />
                  <span>This product has variants (Size, Color, Pack, etc.)</span>
                </label>
                {isEditing && hasVariants && (
                  <button
                    type="button"
                    onClick={addVariant}
                    className="inline-flex items-center space-x-1 text-xs font-bold text-sky-600 hover:text-sky-500"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Variant</span>
                  </button>
                )}
              </div>

              {hasVariants &&
                variants.map((v, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                      <div>
                        <label className={labelCls}>Variant Name *</label>
                        <input
                          type="text"
                          value={v.name}
                          disabled={!isEditing}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setVariants(next);
                          }}
                          placeholder="e.g., 500g Pack"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Variant SKU</label>
                        <input
                          type="text"
                          value={v.sku}
                          disabled={!isEditing}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx] = { ...next[idx], sku: e.target.value };
                            setVariants(next);
                          }}
                          placeholder="SKU-500G"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>MRP (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={v.mrp}
                          disabled={!isEditing}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx] = { ...next[idx], mrp: Number(e.target.value) };
                            setVariants(next);
                          }}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Selling Price (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={v.sellingPrice}
                          disabled={!isEditing}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx] = { ...next[idx], sellingPrice: Number(e.target.value) };
                            setVariants(next);
                          }}
                          className={inputCls}
                        />
                      </div>
                      <div className="flex items-end space-x-2">
                        <div className="flex-1">
                          <label className={labelCls}>Stock</label>
                          <input
                            type="number"
                            min="0"
                            value={v.stockQuantity}
                            disabled={!isEditing}
                            onChange={(e) => {
                              const next = [...variants];
                              next[idx] = { ...next[idx], stockQuantity: Number(e.target.value) };
                              setVariants(next);
                            }}
                            className={inputCls}
                          />
                        </div>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => setVariants(variants.filter((_, i) => i !== idx))}
                            className="p-2.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Variant Attributes */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Variant Attributes (e.g. Color, Size, Weight)
                        </span>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...variants];
                              const attrs = Array.isArray(next[idx].attributes) ? next[idx].attributes : [];
                              next[idx] = { ...next[idx], attributes: [...attrs, { key: '', value: '' }] };
                              setVariants(next);
                            }}
                            className="text-[11px] font-bold text-sky-600 hover:text-sky-500"
                          >
                            + Add Attribute
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(v.attributes || []).map((attr, aIdx) => (
                          <div key={aIdx} className="flex items-center space-x-1.5">
                            <input
                              type="text"
                              value={attr.key}
                              disabled={!isEditing}
                              onChange={(e) => {
                                const next = [...variants];
                                const attrs = [...(next[idx].attributes || [])];
                                attrs[aIdx] = { ...attrs[aIdx], key: e.target.value };
                                next[idx] = { ...next[idx], attributes: attrs };
                                setVariants(next);
                              }}
                              placeholder="Key (e.g., Size)"
                              className={inputCls}
                            />
                            <input
                              type="text"
                              value={attr.value}
                              disabled={!isEditing}
                              onChange={(e) => {
                                const next = [...variants];
                                const attrs = [...(next[idx].attributes || [])];
                                attrs[aIdx] = { ...attrs[aIdx], value: e.target.value };
                                next[idx] = { ...next[idx], attributes: attrs };
                                setVariants(next);
                              }}
                              placeholder="Value (e.g., L)"
                              className={inputCls}
                            />
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...variants];
                                  next[idx] = {
                                    ...next[idx],
                                    attributes: (next[idx].attributes || []).filter((_, i) => i !== aIdx),
                                  };
                                  setVariants(next);
                                }}
                                className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Variant Images (Multiple) */}
                    <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Variant Images (Select one or more — first selected is default)
                        </span>
                        {isEditing && (v.images?.length > 0 || v.image) && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...variants];
                              next[idx] = { ...next[idx], image: '', images: [] };
                              setVariants(next);
                            }}
                            className="text-[11px] font-bold text-rose-500 hover:text-rose-600"
                          >
                            Clear Images
                          </button>
                        )}
                      </div>
                      {(() => {
                        const vImgs = Array.isArray(v.images) && v.images.length > 0 ? v.images : v.image ? [v.image] : [];
                        return (
                          <div className="space-y-2">
                            {vImgs.length > 0 && (
                              <div className="flex items-center gap-2 flex-wrap">
                                {vImgs.map((imgId, imgIdx) => (
                                  <div key={imgId + imgIdx} className="relative">
                                    <img
                                      src={
                                        imgId.startsWith('http') || imgId.startsWith('/')
                                          ? imgId
                                          : `/api/media/${imgId}/file?role=${encodeURIComponent(activeRole || '')}`
                                      }
                                      alt={`${v.name} ${imgIdx + 1}`}
                                      className="w-12 h-12 rounded-lg object-cover border border-sky-500"
                                    />
                                    {imgIdx === 0 && (
                                      <span className="absolute -top-1 -left-1 px-1 rounded bg-sky-600 text-[9px] font-bold text-white">
                                        1st
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                            {isEditing && (
                              <div className="flex items-center gap-1.5 overflow-x-auto py-1">
                                {mediaItems.map((m) => {
                                  const selected = vImgs.includes(m._id);
                                  return (
                                    <button
                                      key={m._id}
                                      type="button"
                                      onClick={() => {
                                        const nextImgs = selected
                                          ? vImgs.filter((id) => id !== m._id)
                                          : [...vImgs, m._id];
                                        const next = [...variants];
                                        next[idx] = {
                                          ...next[idx],
                                          images: nextImgs,
                                          image: nextImgs[0] || '',
                                        };
                                        setVariants(next);
                                      }}
                                      className={`w-10 h-10 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                                        selected
                                          ? 'border-sky-500 ring-2 ring-sky-500/30'
                                          : 'border-transparent opacity-75 hover:opacity-100'
                                      }`}
                                    >
                                      <img src={m.url} alt={m.originalName} className="w-full h-full object-cover" />
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* STEP 5: Shipping */}
        {currentStep === 4 && (
          <div className={cardCls}>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div>
                <label className={labelCls}>Weight (Default 500)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Weight Unit</label>
                <select
                  value={weightUnit}
                  onChange={(e) => setWeightUnit(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                >
                  <option value="g">Grams (g)</option>
                  <option value="kg">Kilograms (kg)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Length (cm)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Width (cm)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Height (cm)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className={labelCls}>Seller Shipping Charge Contribution (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={shippingCharge}
                  onChange={(e) => setShippingCharge(e.target.value)}
                  disabled={!isEditing || isFreeShipping}
                  className={inputCls}
                />
                {!isFreeShipping && Number(shippingCharge || 0) === 0 && (
                  <p className="mt-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    Warning: 0 contribution means the customer will have to pay the full shipping charge.
                  </p>
                )}
              </div>
              <div className="pt-6 space-y-1.5">
                <label className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={isFreeShipping}
                    onChange={(e) => setIsFreeShipping(e.target.checked)}
                    disabled={!isEditing}
                    className="w-4 h-4 rounded text-sky-600"
                  />
                  <span>Free Shipping (100% borne by seller)</span>
                </label>
                {isFreeShipping && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    100% of the shipping charge will be levied to the seller during payout.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 6: Compliance & SEO */}
        {currentStep === 5 && (
          <div className={cardCls}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className={labelCls}>Country of Origin</label>
                <input
                  type="text"
                  value={countryOfOrigin}
                  onChange={(e) => setCountryOfOrigin(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Return Window (Days)</label>
                <input
                  type="number"
                  min="0"
                  value={returnWindowDays}
                  onChange={(e) => setReturnWindowDays(e.target.value)}
                  disabled={!isEditing || !isReturnable}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Warranty Period</label>
                <input
                  type="text"
                  value={warrantyPeriod}
                  onChange={(e) => setWarrantyPeriod(e.target.value)}
                  disabled={!isEditing}
                  placeholder="e.g., 1 Year Manufacturer Warranty"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>FSSAI License No. (Food items)</label>
                <input
                  type="text"
                  value={fssaiLicenseNo}
                  onChange={(e) => setFssaiLicenseNo(e.target.value)}
                  disabled={!isEditing}
                  placeholder="14-digit FSSAI number"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Manufacturing Date</label>
                <input
                  type="date"
                  value={manufacturingDate}
                  onChange={(e) => setManufacturingDate(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Expiry Date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  disabled={!isEditing}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-2">
              <label className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input type="checkbox" checked={isReturnable} onChange={(e) => setIsReturnable(e.target.checked)} disabled={!isEditing} className="w-4 h-4 rounded text-sky-600" />
                <span>Returnable</span>
              </label>
              <label className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input type="checkbox" checked={isReplaceable} onChange={(e) => setIsReplaceable(e.target.checked)} disabled={!isEditing} className="w-4 h-4 rounded text-sky-600" />
                <span>Replaceable</span>
              </label>
              <label className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input type="checkbox" checked={isFragile} onChange={(e) => setIsFragile(e.target.checked)} disabled={!isEditing} className="w-4 h-4 rounded text-sky-600" />
                <span>Fragile Item</span>
              </label>
              <label className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input type="checkbox" checked={requiresPrescription} onChange={(e) => setRequiresPrescription(e.target.checked)} disabled={!isEditing} className="w-4 h-4 rounded text-sky-600" />
                <span>Requires Prescription</span>
              </label>
              {canApprove && (
                <label className="inline-flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} disabled={!isEditing} className="w-4 h-4 rounded text-sky-600" />
                  <span>Featured Product</span>
                </label>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 flex items-center justify-between">
                <p className={labelCls}>SEO Metadata</p>
                {isEditing && (
                  <AiTextButton label="Generate SEO" onClick={() => setAiTask('product_seo')} />
                )}
              </div>
              <div>
                <label className={labelCls}>Meta Title</label>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  disabled={!isEditing}
                  placeholder="Custom SEO title"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Meta Keywords</label>
                <input
                  type="text"
                  value={metaKeywords}
                  onChange={(e) => setMetaKeywords(e.target.value)}
                  disabled={!isEditing}
                  placeholder="keyword1, keyword2, keyword3"
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>Meta Description</label>
                <textarea
                  rows={2}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  disabled={!isEditing}
                  placeholder="SEO description for search engines"
                  className={inputCls}
                />
              </div>
            </div>
          </div>
        )}

        {/* Step Navigation Footer */}
        <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div>
            {currentStep > 0 ? (
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Back to List
              </button>
            )}
          </div>

          <div className="flex items-center space-x-3">
            {currentStep === 5 && isEditing && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 disabled:opacity-50 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : isNew ? 'Create Product' : 'Save Changes'}</span>
              </button>
            )}
            {currentStep < visibleSteps.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <span>Next: {visibleSteps[currentStep + 1]?.title}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              isEditing &&
              currentStep !== 6 && (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 disabled:opacity-50 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : isNew ? 'Create Product' : 'Save Changes'}</span>
                </button>
              )
            )}
          </div>
        </div>
      </form>

      {/* STEP 7 (Existing products): Comments Tab */}
      {!isNew && currentStep === 6 && (
        <ProductCommentsTab
          productId={productId}
          activeRole={activeRole}
          currentUserId={user?._id}
        />
      )}

      {/* Modals */}
      <AiAssistModal
        isOpen={Boolean(aiTask)}
        onClose={() => setAiTask(null)}
        taskId={aiTask || 'product_content'}
        title={aiModalMeta.title}
        description={aiModalMeta.description}
        fields={aiFields}
        context={productAiContext}
        onApply={handleAiApply}
        applyLabel={aiModalMeta.applyLabel}
        footerNote="Generated with the Text AI model configured in Dashboard → AI Configuration. Review all facts before saving."
      />
      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete Product"
        message="Are you sure you want to permanently delete this product? This action cannot be undone."
        itemName={name}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteModalOpen(false)}
      />

      <ConfirmApprovalModal
        isOpen={approvalModalOpen}
        productName={name}
        nextApproved={!isApproved}
        loading={approving}
        onConfirm={handleApprovalConfirm}
        onClose={() => setApprovalModalOpen(false)}
      />
    </div>
  );
}
