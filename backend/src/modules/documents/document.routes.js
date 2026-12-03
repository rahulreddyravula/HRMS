import { Router } from 'express';
import { z } from 'zod';
import env from '../../config/environment.js';
import authenticate from '../../middleware/authenticate.js';
import validate from '../../middleware/validate.js';
import ApiError from '../../utils/ApiError.js';
import ApiResponse from '../../utils/ApiResponse.js';
import asyncHandler from '../../utils/asyncHandler.js';
import { objectIdSchema } from '../../utils/commonSchemas.js';
import {
  buildS3ObjectKey,
  createPresignedS3Url,
  isS3Configured,
} from '../../utils/s3Signer.js';
import DocumentFile, { DOCUMENT_CATEGORIES } from './document.model.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB for cloud object storage
const MAX_LEGACY_MONGO_BYTES = 2 * 1024 * 1024; // 2 MB fallback in MongoDB

const uploadValidation = {
  body: z.object({
    fileName: z.string().trim().min(1).max(180),
    mimeType: z.string().trim().min(3).max(100),
    category: z.enum(DOCUMENT_CATEGORIES).default('other'),
    contentBase64: z.string().min(4).max(3 * 1024 * 1024),
  }),
};

const presignUploadValidation = {
  body: z.object({
    fileName: z.string().trim().min(1).max(180),
    mimeType: z.string().trim().min(3).max(100),
    sizeBytes: z.number().int().min(1).max(MAX_FILE_BYTES),
    category: z.enum(DOCUMENT_CATEGORIES).default('other'),
  }),
};

const docIdValidation = {
  params: z.object({ id: objectIdSchema }),
};

const router = Router();
router.use(authenticate);

router.get(
  '/storage-status',
  asyncHandler(async (_req, res) => {
    const s3Ready = isS3Configured();
    return ApiResponse.send(res, 200, 'Document storage status retrieved', {
      provider: s3Ready ? 's3' : 'mongodb',
      bucket: s3Ready ? env.storage.s3Bucket : null,
      region: s3Ready ? env.storage.s3Region : null,
      directUploadSupported: s3Ready,
    });
  })
);

router.post(
  '/presign-upload',
  validate(presignUploadValidation),
  asyncHandler(async (req, res) => {
    const { fileName, mimeType, sizeBytes, category } = req.body;
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new ApiError(
        400,
        'Unsupported file type. Allowed: PNG, JPEG, WEBP, PDF, TXT, CSV.'
      );
    }

    if (!isS3Configured()) {
      return ApiResponse.send(res, 200, 'S3 not configured; use MongoDB fallback upload', {
        storageProvider: 'mongodb',
        uploadUrl: null,
        fallbackRequired: true,
      });
    }

    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = buildS3ObjectKey({
      category,
      userId: req.user._id,
      fileName: safeFileName,
    });

    const uploadUrl = createPresignedS3Url({
      method: 'PUT',
      objectKey: storageKey,
      expiresSeconds: 300,
    });

    const doc = await DocumentFile.create({
      uploadedBy: req.user._id,
      employeeId: req.employee?._id || null,
      fileName: safeFileName,
      mimeType,
      sizeBytes,
      category,
      storageProvider: 's3',
      storageKey,
      bucket: env.storage.s3Bucket,
    });

    return ApiResponse.send(res, 201, 'Pre-signed S3 upload URL issued', {
      storageProvider: 's3',
      uploadUrl,
      document: {
        _id: doc._id,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        category: doc.category,
        storageProvider: doc.storageProvider,
        storageKey: doc.storageKey,
        createdAt: doc.createdAt,
      },
    });
  })
);

router.post(
  '/',
  validate(uploadValidation),
  asyncHandler(async (req, res) => {
    const { fileName, mimeType, category, contentBase64 } = req.body;
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new ApiError(
        400,
        'Unsupported file type. Allowed: PNG, JPEG, WEBP, PDF, TXT, CSV.'
      );
    }

    const stripped = contentBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(stripped, 'base64');
    if (!buffer.length || buffer.length > MAX_LEGACY_MONGO_BYTES) {
      throw new ApiError(400, 'File size must be between 1 byte and 2 MB.');
    }

    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');

    // If S3 is configured, upload server-side via SigV4 PUT and persist metadata only
    if (isS3Configured()) {
      const storageKey = buildS3ObjectKey({
        category,
        userId: req.user._id,
        fileName: safeFileName,
      });
      const uploadUrl = createPresignedS3Url({
        method: 'PUT',
        objectKey: storageKey,
        expiresSeconds: 300,
      });
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': mimeType },
        body: buffer,
      });
      if (!putRes.ok) {
        throw new ApiError(502, `Object storage upload failed (${putRes.status}).`);
      }

      const doc = await DocumentFile.create({
        uploadedBy: req.user._id,
        employeeId: req.employee?._id || null,
        fileName: safeFileName,
        mimeType,
        sizeBytes: buffer.length,
        category,
        storageProvider: 's3',
        storageKey,
        bucket: env.storage.s3Bucket,
      });

      return ApiResponse.send(res, 201, 'Document uploaded to cloud object storage', {
        document: {
          _id: doc._id,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
          category: doc.category,
          storageProvider: doc.storageProvider,
          createdAt: doc.createdAt,
        },
      });
    }

    const doc = await DocumentFile.create({
      uploadedBy: req.user._id,
      employeeId: req.employee?._id || null,
      fileName: safeFileName,
      mimeType,
      sizeBytes: buffer.length,
      category,
      storageProvider: 'mongodb',
      contentBase64: stripped,
    });

    return ApiResponse.send(res, 201, 'Document uploaded successfully', {
      document: {
        _id: doc._id,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        category: doc.category,
        storageProvider: doc.storageProvider,
        createdAt: doc.createdAt,
      },
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = ['admin', 'hr'].includes(req.user.role)
      ? {}
      : { uploadedBy: req.user._id };

    const documents = await DocumentFile.find(filter)
      .populate('uploadedBy', 'email role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return ApiResponse.send(res, 200, 'Documents retrieved successfully', { documents });
  })
);

router.get(
  '/:id/download',
  validate(docIdValidation),
  asyncHandler(async (req, res) => {
    const doc = await DocumentFile.findById(req.params.id).select('+contentBase64').lean();
    if (!doc) {
      throw new ApiError(404, 'Document not found.');
    }
    const isAdminOrHr = ['admin', 'hr'].includes(req.user.role);
    const isSharedAttachment = doc.category === 'attachment';
    if (!isAdminOrHr && !isSharedAttachment && String(doc.uploadedBy) !== String(req.user._id)) {
      throw new ApiError(403, 'Not authorized to download this document.');
    }

    if (doc.storageProvider === 's3' && doc.storageKey) {
      const signedUrl = createPresignedS3Url({
        method: 'GET',
        bucket: doc.bucket || env.storage.s3Bucket,
        objectKey: doc.storageKey,
        expiresSeconds: 300,
        responseContentDisposition: `attachment; filename="${doc.fileName}"`,
      });
      if (req.query.mode === 'json') {
        return ApiResponse.send(res, 200, 'Pre-signed S3 download URL issued', {
          downloadUrl: signedUrl,
          fileName: doc.fileName,
        });
      }
      return res.redirect(signedUrl);
    }

    if (!doc.contentBase64) {
      throw new ApiError(404, 'Document payload not found.');
    }
    const buffer = Buffer.from(doc.contentBase64, 'base64');
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${doc.fileName}"`);
    return res.send(buffer);
  })
);

router.delete(
  '/:id',
  validate(docIdValidation),
  asyncHandler(async (req, res) => {
    const doc = await DocumentFile.findById(req.params.id);
    if (!doc) {
      throw new ApiError(404, 'Document not found.');
    }
    const isAdminOrHr = ['admin', 'hr'].includes(req.user.role);
    if (!isAdminOrHr && String(doc.uploadedBy) !== String(req.user._id)) {
      throw new ApiError(403, 'Not authorized to delete this document.');
    }
    if (doc.storageProvider === 's3' && doc.storageKey && isS3Configured()) {
      try {
        const delUrl = createPresignedS3Url({
          method: 'DELETE',
          bucket: doc.bucket || env.storage.s3Bucket,
          objectKey: doc.storageKey,
          expiresSeconds: 120,
        });
        await fetch(delUrl, { method: 'DELETE' });
      } catch {
        // Best-effort S3 object deletion
      }
    }
    await doc.deleteOne();
    return ApiResponse.send(res, 200, 'Document deleted successfully', {});
  })
);

export default router;
