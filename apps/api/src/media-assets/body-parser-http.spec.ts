import { ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { MediaAssetsController } from './media-assets.controller';
import { MediaAssetsService } from './media-assets.service';

describe('JSON body parsing at HTTP boundary (login and media)', () => {
  let app: INestApplication;
  const login = jest.fn();
  const save = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController, MediaAssetsController],
      providers: [
        { provide: AuthService, useValue: { login } },
        { provide: MediaAssetsService, useValue: { save } },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest().user = { sub: 1 };
        return true;
      } })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const expressApp = moduleRef.createNestApplication<NestExpressApplication>();
    // Match production main.ts parser and validation order.
    expressApp.useBodyParser('json', { limit: '1mb' });
    expressApp.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await expressApp.init();
    app = expressApp;
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    login.mockReset().mockResolvedValue({
      accessToken: 'unit-test-token',
      roles: [{ role: 'SYSTEM_ADMIN' }],
      user: { id: 1, email: 'admin@example.test' },
    });
    save.mockReset().mockResolvedValue({ uploaded: true });
  });

  it('parses JSON email and password on POST /auth/login', async () => {
    const credentials = { email: 'admin@example.test', password: 'valid-demo-password' };
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send(credentials)
      .expect(200);

    expect(response.body.accessToken).toBe('unit-test-token');
    expect(login).toHaveBeenCalledWith(expect.objectContaining(credentials));
  });

  it('returns a validation error for genuinely missing login fields', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({})
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining(['email must be an email', 'password must be a string']),
    );
    expect(login).not.toHaveBeenCalled();
  });

  it('accepts a media JSON request larger than the default 100 KiB', async () => {
    const payload = { mimeType: 'image/png', base64: 'A'.repeat(160_000) };
    await request(app.getHttpServer())
      .post('/media/teams/1')
      .set('Content-Type', 'application/json')
      .send(payload)
      .expect(201);

    expect(save).toHaveBeenCalledWith(
      'team', 1, 1, expect.objectContaining(payload),
    );
  });
});
