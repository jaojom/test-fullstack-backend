const express = require('express')
const cors = require('cors')
const pool = require('./db');
// const { faker } = require('@faker-js/faker');
const { faker } = require('@faker-js/faker');
const Joi = require('joi');
const rateLimit = require("express-rate-limit");
const compression = require('compression')

const app = express()
const port = 3001
app.use(express.json());

// app.use(cors())

// ===== CORS configuration =====
// อนุญาตเฉพาะ frontend domain ของเรา
app.use(cors({
  origin: 'http://localhost:3000', // origin: 'http://localhost:5173', // เปลี่ยนเป็น domain frontend จริง
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ===== Gzip/deflate =====
app.use(compression());

// ===== Timeout =====
app.use((req, res, next) => {
  // ตั้งเวลารอ response ไม่เกิน 10 วินาที
  res.setTimeout(10000, () => {
    console.warn(`Request timed out: ${req.method} ${req.originalUrl}`);
    res.status(503).json({ error: 'Server timeout, please try again' });
  });
  next();
});

const usersLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 นาที
  max: 100, // จำกัด 100 requests ต่อ IP ต่อ 15 นาที
  message: 'Too many requests from this IP, please try again later.'
});

// validate query param
const usersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(200).default(50),
  search: Joi.string().allow('').default(''),
  sortBy: Joi.string().valid('name', 'email', 'created_at', 'orderTotal').default('name'),
  sortDir: Joi.string().valid('asc', 'desc').default('asc')
});


// Test Mock data สำหรับเทส
const users = Array.from({ length: 100 }, (_, i) => ({
  id: i + 1,
  name: `User${i + 1}`,
  email: `user${i + 1}@test.com`,
  created_at: new Date().toISOString(),
  orderCount: Math.floor(Math.random() * 10),
  orderTotal: Math.floor(Math.random() * 1000),
}));

// 1.1
// http://localhost:5000/dev/seed?users=50000&orders=500000&products=10000
app.post('/dev/seed', async (req, res) => {

  try {
    // query params
    const usersCount = parseInt(req.query.users) || 0;
    const ordersCount = parseInt(req.query.orders) || 0;
    const productsCount = parseInt(req.query.products) || 0;

    // Validate input
    if (usersCount < 0 || ordersCount < 0 || productsCount < 0) {
      return res.status(400).json({ error: "Invalid query parameters" });
    }
    // 
    if (usersCount <= 0 || ordersCount <= 0 || productsCount <= 0) {
      return res.status(400).json({ error: "No seed data generated" });
    }

    // Clear seed
    await pool.query('TRUNCATE TABLE orders, users, products RESTART IDENTITY CASCADE');

    // Seed Users
    const userValues = [];
    for (let i = 0; i < usersCount; i++) {
      userValues.push(`('${faker.internet.username()}', '${faker.internet.email()}', '${faker.date.past().toISOString()}')`);
    }

    // console.log('Start INSERT INTO users ...');
    await pool.query(`INSERT INTO users(name, email, created_at) VALUES ${userValues.join(',')}`);
    // console.log('End INSERT INTO users ');

    // Seed Products
    const productValues = [];
    for (let i = 0; i < productsCount; i++) {
      productValues.push(`('${faker.commerce.productName()}', ${faker.commerce.price()})`);
    }
    // console.log('Start INSERT INTO products ...');
    await pool.query(`INSERT INTO products(name, price) VALUES ${productValues.join(',')}`);
    // console.log('End INSERT INTO products ');

    // Seed Orders
    const orderValues = [];
    for (let i = 0; i < ordersCount; i++) {
      const userId = Math.floor(Math.random() * usersCount) + 1;
      const productId = Math.floor(Math.random() * productsCount) + 1;

      // Jom ตีความว่า amount คือจำนวนชิ้นที่สั่ง Qty
      const amount = faker.number.int({ max: 10 });

      const created_at = faker.date.past().toISOString();
      orderValues.push(`(${userId}, ${productId}, ${amount}, '${created_at}')`);
      if (orderValues.length >= 1000) { // insert batch 1000 records at a time
        // console.log('Start INSERT INTO orders ...');
        await pool.query(`INSERT INTO orders(user_id, product_id, amount, created_at) VALUES ${orderValues.join(',')}`);
        // console.log('End INSERT INTO orders ');
        orderValues.length = 0;
      }
    }
    if (orderValues.length) {
      // console.log('Start INSERT INTO orders ...');
      await pool.query(`INSERT INTO orders(user_id, product_id, amount, created_at) VALUES ${orderValues.join(',')}`);
      // console.log('End INSERT INTO orders ...');
    }

    res.json({
      message: "Seed data generated successfully",
      users: usersCount,
      products: productsCount,
      orders: ordersCount
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Seeding failed' });
  }

}) // end post seed

// 1.2
// http://localhost:5000/api/users?page=1&pageSize=10&search=john&sortBy=orderTotal&sortDir=asc
app.get('/api/users', usersLimiter, async (req, res) => {

  try {

    // Validate query params
    const { value, error } = usersQuerySchema.validate(req.query);
    if (error) return res.status(400).json({ error: error.details[0].message });

    // Query params
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const pageSize = Math.min(parseInt(req.query.pageSize) || 50, 200);
    const search = req.query.search || '';
    const sortBy = ['name', 'email', 'created_at', 'orderTotal'].includes(req.query.sortBy) ? req.query.sortBy : 'name';
    const sortDir = req.query.sortDir === 'desc' ? 'DESC' : 'ASC';

    // Map sortBy to DB columns
    const sortMap = {
      name: 'u.name',
      email: 'u.email',
      created_at: 'u.created_at',
      orderTotal: 's.order_total'
    };
    const orderBy = sortMap[sortBy];

    // Count total matching users
    const totalResult = await pool.query(
      `SELECT COUNT(*) FROM users u
       WHERE u.name ILIKE $1 OR u.email ILIKE $1`,
      [`%${search}%`]
    );
    const total = parseInt(totalResult.rows[0].count);

    // Avoid O(n) scans on every request when n=50k
    const sql = `
      SELECT
        u.id,
        u.name,
        u.email,
        u.created_at,
        COALESCE(s.order_count, 0) AS "orderCount",
        COALESCE(s.order_total, 0) AS "orderTotal"
      FROM users u
      LEFT JOIN user_order_summary s ON u.id = s.user_id
      WHERE u.name ILIKE $1 OR u.email ILIKE $1
      ORDER BY ${orderBy} ${sortDir}
      LIMIT $2 OFFSET $3
      `

    // const sql = `
    //   SELECT
    //     u.id,
    //     u.name,
    //     u.email,
    //     u.created_at,
    //     COUNT(o.id) AS "orderCount",
    //     COALESCE(SUM(o.amount * p.price), 0) AS "orderTotal"
    //   FROM users u
    //   LEFT JOIN orders o ON u.id = o.user_id
    //   LEFT JOIN products p ON o.product_id = p.id
    //   WHERE u.name ILIKE $1 OR u.email ILIKE $1
    //   GROUP BY u.id
    //   ORDER BY ${orderBy} ${sortDir}
    //   LIMIT $2 OFFSET $3
    //   `
    const sql_param = [`%${search}%`, pageSize, (page - 1) * pageSize]

    console.log("===== sql = ", sql);
    console.log("===== sql_param  = ", sql_param);

    // Fetch paginated users with aggregate
    const usersResult = await pool.query(sql, sql_param);



    res.json({
      items: usersResult.rows,
      total,
      page,
      pageSize
    });

    // const result = await pool.query('SELECT * FROM public.users limit 50;');
    // res.json(result.rows);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }

})


// 1.3
// GET /api/users/:id/orders
app.get('/api/users/:id/orders', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const pageSize = Math.min(parseInt(req.query.pageSize) || 20, 100);

    // นับจำนวน order ทั้งหมดของ user นี้
    const totalResult = await pool.query(
      'SELECT COUNT(*) FROM orders WHERE user_id = $1',
      [userId]
    );
    const total = parseInt(totalResult.rows[0].count);

    // ดึงข้อมูล order (join กับ product)
    const ordersResult = await pool.query(
      `
      SELECT
        o.id,
        p.name AS "productName",
        p.price,
        o.amount,
        (o.amount * p.price) AS "totalPrice",
        o.created_at AS "created_at"
      FROM orders o
      JOIN products p ON o.product_id = p.id
      WHERE o.user_id = $1
      ORDER BY o.created_at DESC
      LIMIT $2 OFFSET $3
      `,
      [userId, pageSize, (page - 1) * pageSize]
    );

    res.json({
      items: ordersResult.rows,
      total,
      page,
      pageSize,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Jest + Supertest
module.exports = app;

// ถ้า run ตรงนี้ → start server
if (require.main === module) {
  app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`)
  });
}

// app.listen(port, () => {
//   console.log(`App listening on port ${port}`)
// })
