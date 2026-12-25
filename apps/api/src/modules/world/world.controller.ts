import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { WorldService } from './world.service';

@ApiTags('World')
@Controller('world')
export class WorldController {
  constructor(private readonly world: WorldService) {}

  @Public()
  @Get('bootstrap')
  bootstrap() {
    return this.world.getBootstrap();
  }

  @Public()
  @Get('districts')
  listDistricts() {
    return this.world.listDistricts();
  }

  @Public()
  @Get('districts/:slug')
  getDistrict(@Param('slug') slug: string) {
    return this.world.getDistrictBySlug(slug);
  }

  @Public()
  @Get('shops/:slug')
  getShop(@Param('slug') slug: string) {
    return this.world.getShopBySlug(slug);
  }

  @Public()
  @Get('map/search')
  searchMap(@Query('q') q = '') {
    return this.world.searchMap(q);
  }
}
