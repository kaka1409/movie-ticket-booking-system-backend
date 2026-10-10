import 'reflect-metadata';
import { CACHE_KEY_PREFIX, CACHE_TTL_KEY, Cache } from './cache.decorator';

class MoviesController {
  @Cache(120)
  list(): string {
    return 'list';
  }

  @Cache(60, 'custom')
  detail(): string {
    return 'detail';
  }
}

type Handler = () => string;

/** The raw function object — `proto.method` would trip `unbound-method`. */
const handler = (name: string): Handler =>
  Object.getOwnPropertyDescriptor(MoviesController.prototype, name)
    ?.value as Handler;

const listHandler = handler('list');
const detailHandler = handler('detail');

describe('Cache decorator', () => {
  it('stores the ttl in metadata', () => {
    expect(Reflect.getMetadata(CACHE_TTL_KEY, listHandler)).toBe(120);
    expect(Reflect.getMetadata(CACHE_TTL_KEY, detailHandler)).toBe(60);
  });

  it('stores a ClassName:method prefix when none is given', () => {
    expect(Reflect.getMetadata(CACHE_KEY_PREFIX, listHandler)).toBe(
      'MoviesController:list',
    );
  });

  it('stores the explicit prefix when given', () => {
    expect(Reflect.getMetadata(CACHE_KEY_PREFIX, detailHandler)).toBe('custom');
  });

  it('leaves the original handler callable', () => {
    expect(listHandler()).toBe('list');
  });
});
