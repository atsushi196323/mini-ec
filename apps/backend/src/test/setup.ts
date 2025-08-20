import dotenv from 'dotenv';

dotenv.config({ path: '.env.test' });

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
});

afterAll(async () => {
  await new Promise<void>((resolve) => setTimeout(resolve, 500));
});