import * as enquiryService from '../services/enquiry.service.js';
import { assertAuthenticated } from '../utils/authGuard.js';

export const createEnquiry = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const result = await enquiryService.createEnquiryService({
      ...req.body,
      buyerId: authUser.id,
    });
    return res.status(201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      code: err.code,
      message: err.message || 'Failed to submit enquiry.',
    });
  }
};

export const getBuyerEnquiries = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const result = await enquiryService.getBuyerEnquiriesService(authUser.id);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch buyer enquiries.',
    });
  }
};

export const getSellerEnquiries = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const result = await enquiryService.getSellerEnquiriesService(authUser.id);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch seller enquiries.',
    });
  }
};

export const replyToEnquiry = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const result = await enquiryService.replyToEnquiryService({
      enquiryId: req.params.id,
      userId: authUser.id,
      message: req.body?.message,
      requestedRole: req.body?.senderRole ? String(req.body.senderRole).toUpperCase() : undefined,
    });
    return res.status(201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to send reply.',
    });
  }
};

export const editEnquiryMessage = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const result = await enquiryService.editEnquiryMessageService({
      enquiryId: req.params.id,
      messageId: req.params.messageId,
      userId: authUser.id,
      message: req.body?.message,
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to edit message.',
    });
  }
};

export const deleteEnquiryMessage = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const result = await enquiryService.deleteEnquiryMessageService({
      enquiryId: req.params.id,
      messageId: req.params.messageId,
      userId: authUser.id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to delete message.',
    });
  }
};

export const reactToEnquiryMessage = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const result = await enquiryService.reactToEnquiryMessageService({
      enquiryId: req.params.id,
      messageId: req.params.messageId,
      userId: authUser.id,
      emoji: req.body?.emoji,
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to react to message.',
    });
  }
};

export const updateEnquiryStatus = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const result = await enquiryService.updateEnquiryStatusService({
      enquiryId: req.params.id,
      userId: authUser.id,
      status: req.body?.status,
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update enquiry status.',
    });
  }
};

export const updateReviewAccess = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const allowReview = req.body?.allowReview !== undefined
      ? Boolean(req.body.allowReview)
      : Boolean(req.body?.delivered);
    const result = await enquiryService.updateReviewAccessService({
      enquiryId: req.params.id,
      userId: authUser.id,
      allowReview,
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update review access.',
    });
  }
};
