import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  loginSchema,
  otpRequestSchema,
  otpVerifySchema,
  registerSchema,
  type JwtPayload,
  type LoginInput,
  type OtpRequestInput,
  type OtpVerifyInput,
  type RegisterInput,
} from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { AppEnv } from '../../config/env';
import { AuthService, type TokenBundle } from './auth.service';
import { OtpService } from './otp.service';

const REFRESH_COOKIE = 'sv_refresh';
const CSRF_COOKIE = 'sv_csrf';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly otp: OtpService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  private attachCookies(res: Response, bundle: TokenBundle) {
    const secure = this.config.get('COOKIE_SECURE', { infer: true });
    const domain = this.config.get('COOKIE_DOMAIN', { infer: true }) || undefined;

    res.cookie(REFRESH_COOKIE, bundle.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      domain,
      path: '/api/v1/auth',
      expires: bundle.refreshExpiresAt,
    });

    res.cookie(CSRF_COOKIE, bundle.csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      secure,
      domain,
      path: '/',
      expires: bundle.refreshExpiresAt,
    });
  }

  private clearCookies(res: Response) {
    const domain = this.config.get('COOKIE_DOMAIN', { infer: true }) || undefined;
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth', domain });
    res.clearCookie(CSRF_COOKIE, { path: '/', domain });
  }

  private getMeta(req: Request) {
    return {
      ipAddress: req.ip,
      deviceInfo: req.headers['user-agent']?.toString(),
    };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const bundle = await this.auth.register(body, this.getMeta(req));
    this.attachCookies(res, bundle);
    return bundle.auth;
  }

  @Public()
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const bundle = await this.auth.login(body, this.getMeta(req));
    this.attachCookies(res, bundle);
    return bundle.auth;
  }

  @Public()
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @HttpCode(200)
  @Post('otp/request')
  requestOtp(@Body(new ZodValidationPipe(otpRequestSchema)) body: OtpRequestInput) {
    return this.otp.requestOtp(body.target, body.purpose);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('otp/verify')
  async verifyOtp(
    @Body(new ZodValidationPipe(otpVerifySchema)) body: OtpVerifyInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (body.purpose !== 'LOGIN') {
      const phone = await this.otp.verifyOtp(body.target, body.purpose, body.code);
      return { verified: true, phone };
    }
    const bundle = await this.auth.loginWithOtp(body.target, body.code, body.name, this.getMeta(req));
    this.attachCookies(res, bundle);
    return bundle.auth;
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const csrfCookie = req.cookies?.[CSRF_COOKIE] as string | undefined;
    const csrfHeader = req.headers['x-csrf-token']?.toString();
    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
      throw new UnauthorizedException('Invalid CSRF token');
    }

    const rawRefresh = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    const bundle = await this.auth.refresh(rawRefresh ?? '', this.getMeta(req));
    this.attachCookies(res, bundle);
    return bundle.auth;
  }

  @Public()
  @HttpCode(200)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    await this.auth.logout(rawRefresh);
    this.clearCookies(res);
    return { ok: true };
  }

  @Public()
  @Get('google')
  googleStart(@Res() res: Response) {
    const clientId = this.config.get('GOOGLE_CLIENT_ID', { infer: true });
    if (!clientId) {
      throw new ServiceUnavailableException(
        'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to apps/api/.env.',
      );
    }
    const redirectUri = encodeURIComponent(this.config.get('GOOGLE_CALLBACK_URL', { infer: true }));
    const scope = encodeURIComponent('openid email profile');
    return res.redirect(
      `https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${redirectUri}&scope=${scope}`,
    );
  }

  @Public()
  @Get('google/callback')
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const clientId = this.config.get('GOOGLE_CLIENT_ID', { infer: true });
    const clientSecret = this.config.get('GOOGLE_CLIENT_SECRET', { infer: true });
    const webOrigin = this.config.get('WEB_ORIGIN', { infer: true });
    const code = req.query.code?.toString();

    if (!clientId || !clientSecret || !code) {
      return res.redirect(`${webOrigin}/en/login?error=google_unavailable`);
    }

    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: this.config.get('GOOGLE_CALLBACK_URL', { infer: true }),
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResp.ok) {
      return res.redirect(`${webOrigin}/en/login?error=google_token_failed`);
    }
    const tokenJson = (await tokenResp.json()) as { access_token?: string };
    const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!profileResp.ok) {
      return res.redirect(`${webOrigin}/en/login?error=google_profile_failed`);
    }
    const profile = (await profileResp.json()) as { sub: string; email: string; name?: string };
    const bundle = await this.auth.handleGoogleLogin(
      { googleId: profile.sub, email: profile.email, name: profile.name || profile.email.split('@')[0] },
      this.getMeta(req),
    );
    this.attachCookies(res, bundle);
    return res.redirect(`${webOrigin}/en/account`);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: JwtPayload) {
    return this.auth.getMe(user.sub);
  }
}
