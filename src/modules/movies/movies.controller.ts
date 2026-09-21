import { Controller, Get, Param, Query } from "@nestjs/common";
import { MoviesService } from "./movies.service";
import { GetMoviesDto } from "./dto/get-movies.dto";
import { SuccessResponse } from "src/common/response/success.response";

@Controller("movies")
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Get('')
  async getMovies(@Query() query: GetMoviesDto) {
    const { movies, pagination } = await this.moviesService.getMovies(query);
    return new SuccessResponse(movies, pagination);
  }

  @Get(':slug')
  async getMoviesBySlug(@Param('slug') slug: string) {
    const movie = await this.moviesService.getMoviesBySlug(slug);
    return new SuccessResponse(movie);
  }
}