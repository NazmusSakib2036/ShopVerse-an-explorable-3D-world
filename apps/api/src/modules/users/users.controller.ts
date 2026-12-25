import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  addressSchema,
  avatarConfigSchema,
  updateProfileSchema,
  type AddressInput,
  type AvatarConfig,
  type JwtPayload,
  type UpdateProfileInput,
} from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Patch('me')
  updateProfile(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileInput,
  ) {
    return this.users.updateProfile(user.sub, body);
  }

  @Patch('me/avatar')
  updateAvatar(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(avatarConfigSchema)) body: AvatarConfig,
  ) {
    return this.users.updateAvatar(user.sub, body);
  }

  @Get('me/addresses')
  listAddresses(@CurrentUser() user: JwtPayload) {
    return this.users.listAddresses(user.sub);
  }

  @Post('me/addresses')
  createAddress(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(addressSchema)) body: AddressInput,
  ) {
    return this.users.createAddress(user.sub, body);
  }

  @Patch('me/addresses/:id')
  updateAddress(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(addressSchema.partial())) body: Partial<AddressInput>,
  ) {
    return this.users.updateAddress(user.sub, id, body);
  }

  @Delete('me/addresses/:id')
  deleteAddress(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.users.deleteAddress(user.sub, id);
  }

  @Roles('ADMIN')
  @Get('admin-ping')
  adminPing(@CurrentUser() user: JwtPayload) {
    return { ok: true, role: user.role };
  }
}
