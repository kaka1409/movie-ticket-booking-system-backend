import 'reflect-metadata';

// @nestjs/config v12 ships ESM-only; jest's CJS runtime cannot require it.
// Integration specs never bootstrap Nest DI — repositories are constructed
// directly with a stub config — so an empty class is enough.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
