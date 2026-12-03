import crypto from 'node:crypto';
import env from '../config/environment.js';

const sha256Hex = (data) => crypto.createHash('sha256').update(data).digest('hex');

const hmacSha256 = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

const encodeRfc3986 = (str) =>
  encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const formatAmzDate = (date = new Date()) => {
  const iso = date.toISOString(); // YYYY-MM-DDTHH:mm:ss.sssZ
  const dateStamp = iso.slice(0, 10).replace(/-/g, '');
  const amzDate = `${dateStamp}T${iso.slice(11, 19).replace(/:/g, '')}Z`;
  return { dateStamp, amzDate };
};

export const isS3Configured = (storageConfig = env.storage) =>
  storageConfig.provider === 's3' &&
  Boolean(storageConfig.s3Bucket && storageConfig.s3AccessKeyId && storageConfig.s3SecretAccessKey);

export const buildS3ObjectKey = ({ category = 'other', userId = 'system', fileName = 'file' }) => {
  const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const suffix = crypto.randomBytes(6).toString('hex');
  return `peoplehub/${category}/${String(userId)}/${Date.now()}-${suffix}-${safeName}`;
};

export const createPresignedS3Url = ({
  method = 'GET',
  bucket = env.storage.s3Bucket,
  region = env.storage.s3Region || 'us-east-1',
  endpoint = env.storage.s3Endpoint,
  accessKeyId = env.storage.s3AccessKeyId,
  secretAccessKey = env.storage.s3SecretAccessKey,
  forcePathStyle = env.storage.s3ForcePathStyle,
  objectKey,
  expiresSeconds = 300,
  responseContentDisposition = '',
  nowDate = new Date(),
}) => {
  if (!bucket || !accessKeyId || !secretAccessKey || !objectKey) {
    throw new Error('Missing required S3 configuration parameters.');
  }

  const baseUrlStr = endpoint
    ? endpoint.replace(/\/+$/, '')
    : `https://s3.${region}.amazonaws.com`;
  const parsedEndpoint = new URL(baseUrlStr);
  const usePathStyle = Boolean(forcePathStyle || endpoint);

  const encodedKeySegments = objectKey
    .replace(/^\/+/, '')
    .split('/')
    .map(encodeRfc3986)
    .join('/');

  const host = usePathStyle ? parsedEndpoint.host : `${bucket}.${parsedEndpoint.host}`;
  const canonicalUri = usePathStyle
    ? `${parsedEndpoint.pathname.replace(/\/+$/, '')}/${encodeRfc3986(bucket)}/${encodedKeySegments}`
    : `/${encodedKeySegments}`;

  const { dateStamp, amzDate } = formatAmzDate(nowDate);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const queryParams = new Map([
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expiresSeconds)],
    ['X-Amz-SignedHeaders', 'host'],
  ]);

  if (responseContentDisposition && method.toUpperCase() === 'GET') {
    queryParams.set('response-content-disposition', responseContentDisposition);
  }

  const sortedQuery = [...queryParams.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&');

  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    sortedQuery,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto
    .createHmac('sha256', kSigning)
    .update(stringToSign)
    .digest('hex');

  return `${parsedEndpoint.protocol}//${host}${canonicalUri}?${sortedQuery}&X-Amz-Signature=${signature}`;
};
