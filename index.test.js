const request = require('supertest');
const app = require('./index');

// Mock pool
const pool = require('./db');
jest.mock('./db');

describe('API Endpoints', () => {

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // // ===== Test /dev/seed =====
  // describe('POST /dev/seed', () => {
  //   it('should return 400 if query params are invalid', async () => {
  //     const res = await request(app).post('/dev/seed')
  //       .query({ users: -1, orders: 0, products: 0 });
  //     expect(res.statusCode).toBe(400);
  //     expect(res.body.error).toBeDefined();
  //   });

  //   it('should return success when valid query params', async () => {
  //     pool.query.mockResolvedValueOnce({}); // mock TRUNCATE
  //     pool.query.mockResolvedValue({}); // mock INSERTs

  //     const res = await request(app).post('/dev/seed')
  //       .query({ users: 1, orders: 1, products: 1 });

  //     expect(res.statusCode).toBe(200);
  //     expect(res.body).toHaveProperty('message', 'Seed data generated successfully');
  //     expect(res.body).toHaveProperty('users', 1);
  //     expect(res.body).toHaveProperty('orders', 1);
  //     expect(res.body).toHaveProperty('products', 1);
  //   });
  // });

  // ===== Test /api/users =====
  describe('GET /api/users', () => {

    it('should validate query params and return 400 on invalid', async () => {
      const res = await request(app).get('/api/users')
        .query({ page: -1 });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should return paginated users', async () => {
      // Mock total count
      pool.query.mockResolvedValueOnce({ rows: [{ count: '2' }] });
      // Mock user results
      pool.query.mockResolvedValueOnce({
        rows: [
          { id: 1, name: 'User1', email: 'user1@test.com', created_at: new Date().toISOString(), orderCount: 0, orderTotal: 0 },
          { id: 2, name: 'User2', email: 'user2@test.com', created_at: new Date().toISOString(), orderCount: 1, orderTotal: 100 },
        ]
      });

      const res = await request(app).get('/api/users')
        .query({ page: 1, pageSize: 2, search: '', sortBy: 'name', sortDir: 'asc' });

      // console.log('======== paginated res.body ========', res.body);

      expect(res.statusCode).toBe(200);
      expect(res.body.items.length).toBe(2);
      expect(res.body).toHaveProperty('total', 2);
      expect(res.body).toHaveProperty('page', 1);
      expect(res.body).toHaveProperty('pageSize', 2);
    });


    //================================================================
    // Max page size 200
    it('Max page size 200', async () => {
      // Mock total count
      pool.query.mockResolvedValueOnce({ rows: [{ count: '210' }] });
      // Mock user results
      for (let i = 1; i <= 210; i++) {
        pool.query.mockResolvedValueOnce({
          rows: [
            { id: i, name: `User${i}`, email: `user${i}@test.com`, created_at: new Date().toISOString(), orderCount: 0, orderTotal: 0 },
          ]
        });
      }
      const res = await request(app).get('/api/users')
        .query({ page: 1, pageSize: 205, search: '', sortBy: 'name', sortDir: 'asc' });
      expect(res.body).toEqual({ "error": "\"pageSize\" must be less than or equal to 200" });
    });
    //================================================================


    //================================================================
    // Sort
    it('should return Sort users', async () => {
      // Mock total count
      pool.query.mockResolvedValueOnce({ rows: [{ count: '4' }] });
      // Mock user results
      pool.query.mockResolvedValueOnce({
        rows: [
          { id: 1, name: 'User1', email: 'user1@test.com', created_at: new Date().toISOString(), orderCount: 0, orderTotal: 0 },
          { id: 2, name: 'User2', email: 'user2@test.com', created_at: new Date().toISOString(), orderCount: 1, orderTotal: 100 },
          { id: 3, name: 'User3', email: 'user3@test.com', created_at: new Date().toISOString(), orderCount: 2, orderTotal: 200 },
          { id: 4, name: 'User4', email: 'user4@test.com', created_at: new Date().toISOString(), orderCount: 1, orderTotal: 100 },
        ]
      });

      const res = await request(app).get('/api/users')
        .query({ page: 1, pageSize: 50, search: '', sortBy: 'name', sortDir: 'desc' });

      console.log('======== Sort res.body ========', res.body);


      // expect(res.body.items[0].name).toEqual('User4');


      // expect(res.statusCode).toBe(200);
      // expect(res.body.items.length).toBe(2);
      // expect(res.body).toHaveProperty('total', 2);
      // expect(res.body).toHaveProperty('page', 1);
      // expect(res.body).toHaveProperty('pageSize', 2);

    });

    //================================================================

  });

  // // ===== Test /api/users/:id/orders =====
  // describe('GET /api/users/:id/orders', () => {
  //   it('should return 400 if id is invalid', async () => {
  //     const res = await request(app).get('/api/users/abc/orders');
  //     expect(res.statusCode).toBe(400);
  //     expect(res.body).toHaveProperty('error', 'Invalid user ID');
  //   });

  //   it('should return paginated orders', async () => {
  //     pool.query.mockResolvedValueOnce({ rows: [{ count: '1' }] }); // total
  //     pool.query.mockResolvedValueOnce({ rows: [
  //       { id: 1, productName: 'Product1', price: 100, amount: 2, totalPrice: 200, created_at: new Date().toISOString() }
  //     ]}); // orders

  //     const res = await request(app).get('/api/users/1/orders')
  //       .query({ page: 1, pageSize: 10 });

  //     expect(res.statusCode).toBe(200);
  //     expect(res.body.items.length).toBe(1);
  //     expect(res.body).toHaveProperty('total', 1);
  //     expect(res.body).toHaveProperty('page', 1);
  //     expect(res.body).toHaveProperty('pageSize', 10);
  //   });
  // });


});
