import request from 'supertest';

import app from '../index';

describe('App', () => {
  describe('API endpoints', () => {
    test.each([
      {
        endpoint: '/health',
        expectedStatus: 200,
        expectedBody: {
          status: 'ok',
          timestamp: expect.any(String),
        },
        description: 'health check endpoint',
      },
      {
        endpoint: '/api/version',
        expectedStatus: 200,
        expectedBody: {
          version: '1.0.0',
          environment: 'test',
        },
        description: 'version info endpoint',
      },
    ])('GET $endpoint - $description', async ({ endpoint, expectedStatus, expectedBody }) => {
      const response = await request(app)
        .get(endpoint)
        .expect(expectedStatus);

      expect(response.body).toMatchObject(expectedBody);
    });
  });

  describe('404 handling', () => {
    test.each([
      '/unknown-route',
      '/api/nonexistent',
      '/random/path',
      '/test/404',
    ])('should return 404 for %s', async (route) => {
      const response = await request(app)
        .get(route)
        .expect(404);

      expect(response.body).toMatchObject({
        status: 'error',
        message: expect.stringContaining(route),
      });
    });
  });
});