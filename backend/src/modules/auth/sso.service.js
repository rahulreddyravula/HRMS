import crypto from 'node:crypto';
import zlib from 'node:zlib';
import env from '../../config/environment.js';
import ApiError from '../../utils/ApiError.js';
import Employee from '../employees/employee.model.js';
import userRepository from '../users/user.repository.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import { signAccessToken } from './auth.service.js';

export const SSO_PROVIDERS = Object.freeze(['google', 'microsoft', 'saml']);

export const signOAuthState = (payload = {}, secret = env.jwtSecret) => {
  const data = {
    ...payload,
    nonce: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + 10 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
};

export const verifyOAuthState = (stateToken, secret = env.jwtSecret) => {
  if (!stateToken || typeof stateToken !== 'string' || !stateToken.includes('.')) {
    return null;
  }
  const [encoded, sig] = stateToken.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const getConfiguredProviders = () => ({
  google: Boolean(env.sso.googleClientId && env.sso.googleClientSecret),
  microsoft: Boolean(env.sso.microsoftClientId && env.sso.microsoftClientSecret),
  saml: Boolean(env.sso.samlEntryPoint),
});

export const buildGoogleAuthorizeUrl = ({
  clientId = env.sso.googleClientId,
  redirectUri,
  state,
}) => {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
};

export const buildMicrosoftAuthorizeUrl = ({
  clientId = env.sso.microsoftClientId,
  tenantId = env.sso.microsoftTenantId || 'common',
  redirectUri,
  state,
}) => {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    response_mode: 'query',
    scope: 'openid email profile User.Read',
    state,
  });
  return `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/authorize?${params.toString()}`;
};

export const buildSamlAuthnRequestUrl = ({
  entryPoint = env.sso.samlEntryPoint,
  issuer = env.sso.samlIssuer,
  acsUrl,
  state,
}) => {
  const requestId = `_${crypto.randomBytes(16).toString('hex')}`;
  const issueInstant = new Date().toISOString();
  const xml = [
    '<samlp:AuthnRequest',
    ' xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol"',
    ' xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"',
    ` ID="${requestId}"`,
    ' Version="2.0"',
    ` IssueInstant="${issueInstant}"`,
    ` AssertionConsumerServiceURL="${acsUrl}"`,
    ' ProtocolBinding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST">',
    `<saml:Issuer>${issuer}</saml:Issuer>`,
    '<samlp:NameIDPolicy Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress" AllowCreate="true"/>',
    '</samlp:AuthnRequest>',
  ].join('');

  const deflated = zlib.deflateRawSync(Buffer.from(xml, 'utf8')).toString('base64');
  const sep = entryPoint.includes('?') ? '&' : '?';
  const params = new URLSearchParams({ SAMLRequest: deflated });
  if (state) params.set('RelayState', state);
  return `${entryPoint}${sep}${params.toString()}`;
};

export const parseAndVerifySamlResponse = (samlResponseBase64, certPem = '') => {
  if (!samlResponseBase64 || typeof samlResponseBase64 !== 'string') {
    throw new ApiError(400, 'Missing SAMLResponse payload.');
  }

  let xml;
  try {
    xml = Buffer.from(samlResponseBase64, 'base64').toString('utf8');
  } catch {
    throw new ApiError(400, 'Invalid Base64 SAMLResponse.');
  }

  if (!xml.includes('Response') || !xml.includes('Assertion')) {
    throw new ApiError(400, 'Malformed SAML 2.0 response XML.');
  }

  const statusMatch = /StatusCode[^>]*Value="([^"]+)"/i.exec(xml);
  if (statusMatch && !statusMatch[1].endsWith(':Success')) {
    throw new ApiError(401, `SAML IdP rejected authentication (${statusMatch[1]}).`);
  }

  if (certPem) {
    const signedInfoMatch = /<(?:ds:)?SignedInfo\b[^>]*>[\s\S]*?<\/(?:ds:)?SignedInfo>/i.exec(xml);
    const sigValMatch = /<(?:ds:)?SignatureValue\b[^>]*>([\s\S]*?)<\/(?:ds:)?SignatureValue>/i.exec(xml);
    if (!signedInfoMatch || !sigValMatch) {
      throw new ApiError(401, 'SAML assertion signature is missing while SAML_CERT_PEM is enforced.');
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(signedInfoMatch[0]);
    verifier.end();
    const signatureClean = sigValMatch[1].replace(/\s+/g, '');
    const isValid = verifier.verify(certPem, signatureClean, 'base64');
    if (!isValid) {
      throw new ApiError(401, 'SAML assertion XML signature verification failed.');
    }
  }

  const nameIdMatch = /<(?:saml2?:)?NameID\b[^>]*>([^<]+)<\/(?:saml2?:)?NameID>/i.exec(xml);
  const emailAttrMatch =
    /<(?:saml2?:)?Attribute\b[^>]*Name="(?:email|mail|http:\/\/schemas\.xmlsoap\.org\/ws\/2005\/05\/identity\/claims\/emailaddress)"[^>]*>[\s\S]*?<(?:saml2?:)?AttributeValue\b[^>]*>([^<]+)<\/(?:saml2?:)?AttributeValue>/i.exec(
      xml
    );

  const email = (emailAttrMatch?.[1] || nameIdMatch?.[1] || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new ApiError(400, 'Could not extract an email address from SAML assertion.');
  }

  const issuerMatch = /<(?:saml2?:)?Issuer\b[^>]*>([^<]+)<\/(?:saml2?:)?Issuer>/i.exec(xml);
  return {
    email,
    subject: nameIdMatch?.[1]?.trim() || email,
    issuer: issuerMatch?.[1]?.trim() || null,
  };
};

const exchangeOAuthCodeForProfile = async (provider, code, redirectUri) => {
  if (provider === 'google') {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.sso.googleClientId,
        client_secret: env.sso.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) {
      throw new ApiError(401, 'Google OAuth2 token exchange failed.');
    }
    const tokenData = await tokenRes.json();
    const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userRes.ok) {
      throw new ApiError(401, 'Failed to fetch Google user profile.');
    }
    const profile = await userRes.json();
    if (!profile.email || profile.email_verified === false) {
      throw new ApiError(401, 'Google account does not have a verified email address.');
    }
    return {
      email: String(profile.email).trim().toLowerCase(),
      subject: String(profile.sub || profile.email),
    };
  }

  if (provider === 'microsoft') {
    const tenantId = env.sso.microsoftTenantId || 'common';
    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: env.sso.microsoftClientId,
          client_secret: env.sso.microsoftClientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          scope: 'openid email profile User.Read',
        }),
      }
    );
    if (!tokenRes.ok) {
      throw new ApiError(401, 'Microsoft OAuth2 token exchange failed.');
    }
    const tokenData = await tokenRes.json();
    const graphRes = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!graphRes.ok) {
      throw new ApiError(401, 'Failed to fetch Microsoft Entra user profile.');
    }
    const profile = await graphRes.json();
    const email = (profile.mail || profile.userPrincipalName || '').trim().toLowerCase();
    return {
      email,
      subject: String(profile.id || email),
    };
  }

  throw new ApiError(400, 'Unsupported OAuth2 provider.');
};

export const ssoService = {
  getProviderStatus: () => ({
    providers: getConfiguredProviders(),
    callbackBaseUrl: env.sso.redirectBaseUrl,
  }),

  startSsoFlow: (provider) => {
    const normalized = String(provider || '').toLowerCase();
    if (!SSO_PROVIDERS.includes(normalized)) {
      throw new ApiError(400, `Unsupported SSO provider: ${provider}`);
    }

    const configured = getConfiguredProviders();
    if (!configured[normalized]) {
      throw new ApiError(
        503,
        `${normalized.toUpperCase()} SSO is not configured in environment variables yet.`
      );
    }

    const state = signOAuthState({ provider: normalized });
    const redirectUri = `${env.sso.redirectBaseUrl}/${normalized}/callback`;

    if (normalized === 'google') {
      return {
        provider: 'google',
        authorizeUrl: buildGoogleAuthorizeUrl({ redirectUri, state }),
      };
    }
    if (normalized === 'microsoft') {
      return {
        provider: 'microsoft',
        authorizeUrl: buildMicrosoftAuthorizeUrl({ redirectUri, state }),
      };
    }
    return {
      provider: 'saml',
      authorizeUrl: buildSamlAuthnRequestUrl({
        acsUrl: `${env.sso.redirectBaseUrl}/saml/acs`,
        state,
      }),
    };
  },

  completeSsoLoginByEmail: async ({ provider, email, subject, req }) => {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      await recordAuditLog({
        action: 'AUTH_SSO_LOGIN_FAILED',
        targetType: 'User',
        details: { provider, email, reason: 'user_not_found' },
        req,
      });
      throw new ApiError(
        403,
        `No active PeopleHub account exists for ${email}. Ask HR/Admin to onboard your user first.`
      );
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Your PeopleHub account is deactivated.');
    }

    const updatedUser = await userRepository.updateById(user._id, {
      lastLoginAt: new Date(),
      ssoProvider: provider,
      ssoSubject: subject || null,
      failedLoginAttempts: 0,
      lockUntil: null,
    });

    const token = signAccessToken(updatedUser || user);
    const employee = await Employee.findOne({ userId: user._id })
      .populate('departmentId', 'name isActive')
      .lean();

    if (employee && ['inactive', 'terminated'].includes(employee.employmentStatus)) {
      throw new ApiError(403, 'Your employee record is inactive. Please contact HR/Admin.');
    }

    await recordAuditLog({
      actorId: user._id,
      action: 'AUTH_SSO_LOGIN_SUCCESS',
      targetType: 'User',
      targetId: user._id,
      details: { provider, email: user.email },
      req,
    });

    return {
      token,
      user: (updatedUser || user).toJSON(),
      employee: employee || null,
    };
  },

  handleOAuthCallback: async ({ provider, code, state, req }) => {
    const verified = verifyOAuthState(state);
    if (!verified || verified.provider !== provider) {
      throw new ApiError(401, 'Invalid or expired SSO state token.');
    }
    if (!code) {
      throw new ApiError(400, 'Authorization code is required.');
    }

    const redirectUri = `${env.sso.redirectBaseUrl}/${provider}/callback`;
    const profile = await exchangeOAuthCodeForProfile(provider, code, redirectUri);
    return ssoService.completeSsoLoginByEmail({
      provider,
      email: profile.email,
      subject: profile.subject,
      req,
    });
  },

  handleSamlCallback: async ({ samlResponse, relayState, req }) => {
    if (relayState) {
      const verified = verifyOAuthState(relayState);
      if (!verified || verified.provider !== 'saml') {
        throw new ApiError(401, 'Invalid or expired SAML RelayState token.');
      }
    }
    const parsed = parseAndVerifySamlResponse(samlResponse, env.sso.samlCertPem);
    return ssoService.completeSsoLoginByEmail({
      provider: 'saml',
      email: parsed.email,
      subject: parsed.subject,
      req,
    });
  },
};

export default ssoService;
