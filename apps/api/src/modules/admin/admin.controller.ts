import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  adminBannerSchema,
  adminCouponSchema,
  adminOrderStatusSchema,
  adminSellerStatusSchema,
  adminWorldObjectSchema,
  adminWorldSettingsSchema,
  type AdminWorldObjectInput,
  type JwtPayload,
} from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AdminService } from './admin.service';

@ApiTags('Admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('analytics/overview')
  analytics() {
    return this.admin.getAnalyticsOverview();
  }

  @Get('users')
  users() {
    return this.admin.listUsers();
  }

  @Patch('users/:id/status')
  userStatus(
    @CurrentUser() actor: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) })))
    body: { status: 'ACTIVE' | 'SUSPENDED' },
  ) {
    return this.admin.updateUserStatus(actor.sub, id, body.status);
  }

  @Get('sellers')
  sellers() {
    return this.admin.listSellers();
  }

  @Patch('sellers/:id')
  updateSeller(
    @CurrentUser() actor: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminSellerStatusSchema))
    body: { status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'; commissionRatePct?: number },
  ) {
    return this.admin.updateSeller(actor.sub, id, body.status, body.commissionRatePct);
  }

  @Get('orders')
  orders() {
    return this.admin.listOrders();
  }

  @Patch('orders/:id')
  updateOrder(
    @CurrentUser() actor: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminOrderStatusSchema))
    body: {
      status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
      trackingCode?: string;
      note?: string;
    },
  ) {
    return this.admin.updateOrderStatus(actor.sub, id, body.status, body.trackingCode, body.note);
  }

  @Get('commissions')
  commissions() {
    return this.admin.listCommissions();
  }

  @Get('coupons')
  coupons() {
    return this.admin.listCoupons();
  }

  @Post('coupons')
  createCoupon(
    @CurrentUser() actor: JwtPayload,
    @Body(new ZodValidationPipe(adminCouponSchema)) body: Parameters<AdminService['createCoupon']>[1],
  ) {
    return this.admin.createCoupon(actor.sub, body);
  }

  @Get('banners')
  banners() {
    return this.admin.listBanners();
  }

  @Post('banners')
  createBanner(
    @CurrentUser() actor: JwtPayload,
    @Body(new ZodValidationPipe(adminBannerSchema)) body: Parameters<AdminService['createBanner']>[1],
  ) {
    return this.admin.createBanner(actor.sub, body);
  }

  @Get('world/settings')
  worldSettings() {
    return this.admin.getWorldSettings();
  }

  @Patch('world/settings')
  updateWorldSettings(
    @CurrentUser() actor: JwtPayload,
    @Body(new ZodValidationPipe(adminWorldSettingsSchema))
    body: Parameters<AdminService['updateWorldSettings']>[1],
  ) {
    return this.admin.updateWorldSettings(actor.sub, body);
  }

  @Get('world/objects')
  worldObjects(@Query('districtId') districtId?: string) {
    return this.admin.listWorldObjects(districtId);
  }

  @Post('world/objects')
  createWorldObject(
    @CurrentUser() actor: JwtPayload,
    @Body(new ZodValidationPipe(adminWorldObjectSchema)) body: AdminWorldObjectInput,
  ) {
    return this.admin.createWorldObject(actor.sub, body);
  }

  @Patch('world/objects/:id')
  updateWorldObject(
    @CurrentUser() actor: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminWorldObjectSchema.partial())) body: Partial<AdminWorldObjectInput>,
  ) {
    return this.admin.updateWorldObject(actor.sub, id, body);
  }

  @Delete('world/objects/:id')
  deleteWorldObject(@CurrentUser() actor: JwtPayload, @Param('id') id: string) {
    return this.admin.deleteWorldObject(actor.sub, id);
  }

  @Get('audit-logs')
  auditLogs() {
    return this.admin.listAuditLogs();
  }
}
