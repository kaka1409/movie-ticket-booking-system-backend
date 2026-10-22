import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { CurrentUser } from 'src/common/decorators/current-user';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { WishlistService } from './wishlist.service';

@ApiTags('Wishlist')
@ApiBearerAuth('JWT-auth')
@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: "Get current user's wishlist (newest first)" })
  @ApiResponse({ status: 200, description: 'Wishlist items with movie cards' })
  async getWishlist(
    @Query() query: LangQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const items = await this.wishlistService.getWishlist(
      user.id,
      resolveLocale(query.lang),
    );
    return new SuccessResponse(items);
  }

  @Post(':movieId')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Add a movie to the wishlist' })
  @ApiParam({
    name: 'movieId',
    description: 'UUID of the movie to wishlist',
    example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  })
  @ApiResponse({ status: 201, description: 'Movie added to wishlist' })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  @ApiResponse({
    status: 409,
    description: 'Movie is already in the wishlist',
  })
  async addToWishlist(
    @Param('movieId', new ParseUUIDPipe()) movieId: string,
    @Query() query: LangQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const item = await this.wishlistService.addToWishlist(
      user.id,
      movieId,
      resolveLocale(query.lang),
    );
    return new SuccessResponse(item);
  }

  @Delete(':movieId')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Remove a movie from the wishlist' })
  @ApiParam({
    name: 'movieId',
    description: 'UUID of the movie to remove',
    example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  })
  @ApiResponse({ status: 200, description: 'Movie removed from wishlist' })
  @ApiResponse({ status: 404, description: 'Movie is not in the wishlist' })
  async removeFromWishlist(
    @Param('movieId', new ParseUUIDPipe()) movieId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.wishlistService.removeFromWishlist(
      user.id,
      movieId,
    );
    return new SuccessResponse(result);
  }
}
