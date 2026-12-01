import { Body, Controller, Get, Inject, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  loginEmailSchema,
  otpRequestSchema,
  otpVerifyRegisterSchema,
  registerEmailSchema,
} from '@biosetu/shared';
import { CurrentUser, JwtAuthGuard, type AuthUserContext } from '../../common/auth.guard.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { AuthService } from './auth.service.js';

const refreshSchema = z.object({ refreshToken: z.string().min(10) });
const resetRequestSchema = z.object({ email: z.string().email() });
const resetConfirmSchema = z.object({ token: z.string().min(8), newPassword: z.string().min(8) });
const demoLoginSchema = z.object({
  userId: z.string().uuid(),
  portal: z.enum(['SUPPLIER', 'PLANT', 'PLATFORM']),
});

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post('register')
  register(@Body(new ZodValidationPipe(registerEmailSchema)) body: z.infer<typeof registerEmailSchema>) {
    return this.authService.registerWithEmail(body);
  }

  @Post('otp/request')
  requestOtp(@Body(new ZodValidationPipe(otpRequestSchema)) body: z.infer<typeof otpRequestSchema>) {
    return this.authService.requestOtp(body.phone, body.purpose);
  }

  @Post('otp/verify')
  verifyOtp(
    @Body(new ZodValidationPipe(otpVerifyRegisterSchema))
    body: z.infer<typeof otpVerifyRegisterSchema>,
  ) {
    return this.authService.verifyOtp(body);
  }

  @Post('login')
  login(@Body(new ZodValidationPipe(loginEmailSchema)) body: z.infer<typeof loginEmailSchema>) {
    return this.authService.loginWithEmail(body.email, body.password, body.portal);
  }

  @Get('demo-profiles')
  demoProfiles(@Query('portal') portal?: 'SUPPLIER' | 'PLANT' | 'PLATFORM') {
    return this.authService.listDemoProfiles(portal);
  }

  @Post('demo-login')
  demoLogin(@Body(new ZodValidationPipe(demoLoginSchema)) body: z.infer<typeof demoLoginSchema>) {
    return this.authService.loginDemoProfile(body.userId, body.portal);
  }

  @Post('refresh')
  refresh(@Body(new ZodValidationPipe(refreshSchema)) body: z.infer<typeof refreshSchema>) {
    return this.authService.refreshSession(body.refreshToken);
  }

  @Post('logout')
  logout(@Body() body: { refreshToken?: string }) {
    return this.authService.logout(body?.refreshToken);
  }

  @Post('password-reset/request')
  requestReset(
    @Body(new ZodValidationPipe(resetRequestSchema)) body: z.infer<typeof resetRequestSchema>,
  ) {
    return this.authService.requestPasswordReset(body.email);
  }

  @Post('password-reset/confirm')
  confirmReset(
    @Body(new ZodValidationPipe(resetConfirmSchema)) body: z.infer<typeof resetConfirmSchema>,
  ) {
    return this.authService.resetPassword(body.token, body.newPassword);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUserContext) {
    return this.authService.getMe(user.userId, user.organizationId);
  }
}
