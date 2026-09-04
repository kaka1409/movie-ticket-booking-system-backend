import { PrismaClient } from '@prisma/client';
import { CAST_MAP } from './cast';

interface MovieSeed {
  title: string;
  slug: string;
  synopsis: string | null;
  director: string | null;
  language: string;
  duration: number;
  releaseDate: string;
  ageRating: string;
  posterUrl: string;
  rating: number;
  status: string;
  genres: string[];
  cast: { name: string; roleName?: string }[];
}

const MOVIES: MovieSeed[] = [
  {
    title: 'Interstellar',
    slug: 'interstellar',
    synopsis: "When Earth becomes uninhabitable in the future, a farmer and ex-NASA pilot is tasked with piloting a spacecraft along with a team of researchers to find a new planet for humanity.",
    director: 'Christopher Nolan',
    language: 'English',
    duration: 169,
    releaseDate: '2014-11-07',
    ageRating: 'PG-13',
    posterUrl: '/images/hero-interstellar.jpg',
    rating: 8.7,
    status: 'now_showing',
    genres: ['Sci-Fi', 'Drama', 'Adventure'],
    cast: CAST_MAP['interstellar'] || [],
  },
  {
    title: 'Avengers',
    slug: 'avengers',
    synopsis: "Earth\'s mightiest heroes must come together and learn to fight as a team if they are going to stop the mischievous Loki and his alien army from enslaving humanity.",
    director: 'Joss Whedon',
    language: 'English',
    duration: 143,
    releaseDate: '2012-05-04',
    ageRating: 'PG-13',
    posterUrl: 'https://i.ebayimg.com/images/g/wy8AAOSwGMFcv5s2/s-l1200.jpg',
    rating: 8.5,
    status: 'now_showing',
    genres: ['Sci-Fi', 'Action', 'Adventure'],
    cast: CAST_MAP['avengers'] || [],
  },
  {
    title: 'Joker',
    slug: 'joker',
    synopsis: "A mentally troubled stand-up comedian embarks on a downward spiral that leads to the creation of an iconic villain.",
    director: 'Todd Phillips',
    language: 'English',
    duration: 122,
    releaseDate: '2019-10-04',
    ageRating: 'R',
    posterUrl: 'https://cdn11.bigcommerce.com/s-ydriczk/images/stencil/500x500/products/89022/90210/1589463708.1280.1280__26149.1594339578.jpg?c=2',
    rating: 8.2,
    status: 'now_showing',
    genres: ['Action', 'Drama', 'Thriller'],
    cast: CAST_MAP['joker'] || [],
  },
  {
    title: 'Divided',
    slug: 'divided',
    synopsis: "In the near future, a group of strangers find themselves trapped in a mysterious and deadly building.",
    director: 'James DeMonaco',
    language: 'English',
    duration: 108,
    releaseDate: '2024-03-15',
    ageRating: 'R',
    posterUrl: 'https://cdn.dribbble.com/userupload/10858451/file/original-46e109e0c7ef6b4d31a2a3e69c13ef37.jpg',
    rating: 7.8,
    status: 'now_showing',
    genres: ['Thriller', 'Action'],
    cast: [],
  },
  {
    title: 'Inception',
    slug: 'inception',
    synopsis: "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
    director: 'Christopher Nolan',
    language: 'English',
    duration: 148,
    releaseDate: '2010-07-16',
    ageRating: 'PG-13',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/2/2e/Inception_%282010%29_theatrical_poster.jpg',
    rating: 8.8,
    status: 'now_showing',
    genres: ['Sci-Fi', 'Action', 'Adventure'],
    cast: CAST_MAP['inception'] || [],
  },
  {
    title: 'The Dark Knight',
    slug: 'the-dark-knight',
    synopsis: "When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological tests of his ability to fight injustice.",
    director: 'Christopher Nolan',
    language: 'English',
    duration: 152,
    releaseDate: '2008-07-18',
    ageRating: 'PG-13',
    posterUrl: 'https://m.media-amazon.com/images/M/MV5BMTMxNTMwODM0NF5BMl5BanBnXkFtZTcwODAyMTk2Mw@@._V1_.jpg',
    rating: 9.0,
    status: 'now_showing',
    genres: ['Action', 'Drama', 'Thriller'],
    cast: CAST_MAP['the-dark-knight'] || [],
  },
  {
    title: 'Oppenheimer',
    slug: 'oppenheimer',
    synopsis: "The story of American physicist J. Robert Oppenheimer and his role in the development of the atomic bomb.",
    director: 'Christopher Nolan',
    language: 'English',
    duration: 180,
    releaseDate: '2023-07-21',
    ageRating: 'R',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/4/4a/Oppenheimer_%282023%29_poster.jpg',
    rating: 8.4,
    status: 'now_showing',
    genres: ['Drama', 'Thriller'],
    cast: CAST_MAP['oppenheimer'] || [],
  },
  {
    title: 'Final Destination',
    slug: 'final-destination',
    synopsis: "A young man has a premonition of a deadly accident and saves several of his classmates, only for Death to come for them one by one.",
    director: 'Zack Lipovsky',
    language: 'English',
    duration: 0,
    releaseDate: '2025-05-16',
    ageRating: 'R',
    posterUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQS5Z3eIU3bJa7Y4aMpS2d4GQpFnPZi6UwVfQ&s',
    rating: 0,
    status: 'coming_soon',
    genres: ['Horror', 'Thriller'],
    cast: [],
  },
  {
    title: 'The Deep',
    slug: 'the-deep',
    synopsis: "A deep-sea expedition uncovers terrifying secrets lurking in the ocean's depths.",
    director: 'James Cameron',
    language: 'English',
    duration: 0,
    releaseDate: '2025-12-20',
    ageRating: 'PG-13',
    posterUrl: 'https://m.media-amazon.com/images/I/51zbb0xr4GL._AC_.jpg',
    rating: 0,
    status: 'coming_soon',
    genres: ['Horror', 'Sci-Fi'],
    cast: [],
  },
  {
    title: 'Hercules',
    slug: 'hercules',
    synopsis: "The son of Zeus must fight to live up to his divine heritage and become the hero he was destined to be.",
    director: 'Brett Ratner',
    language: 'English',
    duration: 0,
    releaseDate: '2025-07-25',
    ageRating: 'PG-13',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/6/65/Hercules_%282014%29_poster.jpg',
    rating: 0,
    status: 'coming_soon',
    genres: ['Action', 'Adventure'],
    cast: [],
  },
  {
    title: 'Wonder Woman 1984',
    slug: 'wonder-woman-1984',
    synopsis: "Wonder Woman squares off against the Cheetah, a villainess who possesses superhuman strength and agility.",
    director: 'Patty Jenkins',
    language: 'English',
    duration: 0,
    releaseDate: '2025-12-25',
    ageRating: 'PG-13',
    posterUrl: 'https://m.media-amazon.com/images/I/51D-7LjfJiL._AC_.jpg',
    rating: 0,
    status: 'coming_soon',
    genres: ['Action', 'Adventure'],
    cast: [],
  },
  {
    title: 'Shang-Chi and the Legend of the Ten Rings',
    slug: 'shang-chi-and-the-legend-of-the-ten-rings',
    synopsis: "Shang-Chi must confront the past he thought he left behind when he is drawn into the web of the mysterious Ten Rings organization.",
    director: 'Destin Daniel Cretton',
    language: 'English',
    duration: 0,
    releaseDate: '2025-11-05',
    ageRating: 'PG-13',
    posterUrl: 'https://m.media-amazon.com/images/I/71M9kkXbmSL._AC_SY679_.jpg',
    rating: 0,
    status: 'coming_soon',
    genres: ['Action', 'Adventure'],
    cast: [],
  },
];

export async function seedMovies(prisma: PrismaClient, castMap: Record<string, string>) {
  console.log('  Seeding movies...');
  const movieMap: Record<string, string> = {};

  for (const movie of MOVIES) {
    const existing = await prisma.movie.findFirst({ where: { slug: movie.slug } });
    const record = existing
      ? await prisma.movie.update({
          where: { id: existing.id },
          data: {
            title: movie.title,
            synopsis: movie.synopsis,
            director: movie.director,
            language: movie.language,
            duration: movie.duration,
            releaseDate: new Date(movie.releaseDate),
            ageRating: movie.ageRating,
            posterUrl: movie.posterUrl,
            rating: movie.rating,
            status: movie.status,
          },
        })
      : await prisma.movie.create({
          data: {
            title: movie.title,
            slug: movie.slug,
            synopsis: movie.synopsis,
            director: movie.director,
            language: movie.language,
            duration: movie.duration,
            releaseDate: new Date(movie.releaseDate),
            ageRating: movie.ageRating,
            posterUrl: movie.posterUrl,
            rating: movie.rating,
            status: movie.status,
          },
        });

    movieMap[movie.slug] = record.id;

    for (const genreName of movie.genres) {
      const genre = await prisma.genre.findFirst({ where: { name: genreName } });
      if (genre) {
        await prisma.movieGenre.upsert({
          where: { movieId_genreId: { movieId: record.id, genreId: genre.id } },
          update: {},
          create: { movieId: record.id, genreId: genre.id },
        });
      }
    }

    for (const castItem of movie.cast) {
      const castId = castMap[castItem.name];
      if (castId) {
        await prisma.movieCast.upsert({
          where: { movieId_castId: { movieId: record.id, castId } },
          update: {},
          create: { movieId: record.id, castId, roleName: castItem.roleName },
        });
      }
    }
  }

  console.log(`  ✓ ${MOVIES.length} movies seeded`);
  return movieMap;
}
