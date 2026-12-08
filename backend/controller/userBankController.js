const User = require('../models/User');

/**
 * GET /api/users/:id/bank-details
 */
exports.getUserBankDetails = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('bankDetails name');
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: {
        bankDetails: user.bankDetails || [],
      },
    });
  } catch (error) {
    console.error('getUserBankDetails Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve bank details.',
    });
  }
};

/**
 * POST /api/users/:id/bank-details
 * Restricted to Super Admin & Admin
 */
exports.addUserBankDetail = async (req, res) => {
  try {
    const { bankName, branchName, ifsc, accountName, accountNumber, upiId } = req.body;

    if (!bankName || !branchName || !ifsc || !accountName || !accountNumber) {
      return res.status(400).json({
        status: 'error',
        message: 'Bank Name, Branch Name, IFSC, Account Name, and Account Number are required.',
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found.',
      });
    }

    if (!Array.isArray(user.bankDetails)) {
      user.bankDetails = [];
    }

    user.bankDetails.push({
      bankName: String(bankName).trim(),
      branchName: String(branchName).trim(),
      ifsc: String(ifsc).trim().toUpperCase(),
      accountName: String(accountName).trim(),
      accountNumber: String(accountNumber).trim(),
      upiId: upiId ? String(upiId).trim() : '',
    });

    await user.save();

    return res.status(201).json({
      status: 'success',
      message: 'Bank detail added successfully.',
      data: {
        bankDetails: user.bankDetails,
      },
    });
  } catch (error) {
    console.error('addUserBankDetail Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to add bank detail.',
    });
  }
};

/**
 * PUT /api/users/:id/bank-details/:bankId
 * Restricted to Super Admin & Admin
 */
exports.updateUserBankDetail = async (req, res) => {
  try {
    const { bankName, branchName, ifsc, accountName, accountNumber, upiId } = req.body;

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found.',
      });
    }

    const bankEntry = user.bankDetails?.id(req.params.bankId);
    if (!bankEntry) {
      return res.status(404).json({
        status: 'error',
        message: 'Bank detail not found.',
      });
    }

    if (bankName !== undefined) bankEntry.bankName = String(bankName).trim();
    if (branchName !== undefined) bankEntry.branchName = String(branchName).trim();
    if (ifsc !== undefined) bankEntry.ifsc = String(ifsc).trim().toUpperCase();
    if (accountName !== undefined) bankEntry.accountName = String(accountName).trim();
    if (accountNumber !== undefined) bankEntry.accountNumber = String(accountNumber).trim();
    if (upiId !== undefined) bankEntry.upiId = String(upiId).trim();

    await user.save();

    return res.status(200).json({
      status: 'success',
      message: 'Bank detail updated successfully.',
      data: {
        bankDetails: user.bankDetails,
      },
    });
  } catch (error) {
    console.error('updateUserBankDetail Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update bank detail.',
    });
  }
};

/**
 * DELETE /api/users/:id/bank-details/:bankId
 * Restricted to Super Admin & Admin
 */
exports.deleteUserBankDetail = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found.',
      });
    }

    const bankEntry = user.bankDetails?.id(req.params.bankId);
    if (!bankEntry) {
      return res.status(404).json({
        status: 'error',
        message: 'Bank detail not found.',
      });
    }

    bankEntry.deleteOne();
    await user.save();

    return res.status(200).json({
      status: 'success',
      message: 'Bank detail deleted successfully.',
      data: {
        bankDetails: user.bankDetails,
      },
    });
  } catch (error) {
    console.error('deleteUserBankDetail Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete bank detail.',
    });
  }
};
