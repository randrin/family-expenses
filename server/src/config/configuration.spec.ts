import { clientOrigins, configuration } from './configuration.js';

describe('clientOrigins', () => {
  it('keeps a single origin', () => {
    expect(clientOrigins('http://localhost:3000')).toEqual(['http://localhost:3000']);
  });

  it('splits several origins and drops the trailing slash', () => {
    expect(clientOrigins('http://localhost:3000/, http://localhost:3001')).toEqual([
      'http://localhost:3000',
      'http://localhost:3001',
    ]);
  });

  it('falls back to the local client when the value is empty', () => {
    expect(clientOrigins('  , ')).toEqual(['http://localhost:3000']);
  });
});

describe('configuration', () => {
  const previous = process.env.CLIENT_ORIGIN;

  afterEach(() => {
    if (previous === undefined) delete process.env.CLIENT_ORIGIN;
    else process.env.CLIENT_ORIGIN = previous;
  });

  it('uses the first origin for invitation links', () => {
    process.env.CLIENT_ORIGIN = 'http://localhost:3000,http://localhost:3001';
    expect(configuration().clientOrigin).toBe('http://localhost:3000');
    expect(configuration().clientOrigins).toEqual([
      'http://localhost:3000',
      'http://localhost:3001',
    ]);
  });
});
