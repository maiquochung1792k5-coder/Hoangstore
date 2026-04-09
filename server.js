const express = require('express');
const sql = require('mssql');
const multer = require('multer');
const bcrypt = require('bcryptjs'); 
const jwt = require('jsonwebtoken');
const cors = require('cors');
require('dotenv').config();
const { BlobServiceClient } = require('@azure/storage-blob');
const waf = require('./security'); // Tường lửa vẫn canh cổng ở đây

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.use(cors());

app.use(waf.middleware()); 

const port = process.env.PORT || 8080;

const dbConfig = {
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: { 
        encrypt: true, 
        trustServerCertificate: true,
        connectTimeout: 20000 
    }
};

let pool;
async function connectDB() {
    try {
        pool = await sql.connect(dbConfig);
        console.log(">>> [DATABASE] Kết nối SQL thành công!");
    } catch (err) {
        console.error(">>> [ERROR] Lỗi kết nối SQL:", err);
    }
}
connectDB();

// ===== 2. CẤU HÌNH AZURE BLOB (LƯU ẢNH SINH VIÊN) =====
let containerClient = null;
const upload = multer({ storage: multer.memoryStorage() });

if (process.env.AZURE_STORAGE_CONNECTION_STRING) {
    try {
        const blobServiceClient = BlobServiceClient.fromConnectionString(process.env.AZURE_STORAGE_CONNECTION_STRING);
        containerClient = blobServiceClient.getContainerClient('images');
        console.log(">>> [STORAGE] Đã kết nối Azure Storage!");
    } catch (e) {
        console.log(">>> [WARNING] Chưa kết nối được Storage.");
    }
}

// ===== 3. MIDDLEWARE XÁC THỰC JWT =====
const auth = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).send("Hệ thống: Bạn chưa đăng nhập!");

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).send("Phiên làm việc hết hạn!");
        req.user = user;
        next();
    });
};

const isAdmin = (req, res, next) => {
    if (!req.user.isAdmin) return res.status(403).send("Quyền hạn: Chỉ cán bộ quản lý mới được thực hiện!");
    next();
};

// ===== 4. API TÀI KHOẢN (BẢO MẬT BCRYPT) =====
app.post('/api/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        // CHUYÊN ĐỀ 7: Mã hóa mật khẩu bằng Bcrypt
        const hash = await bcrypt.hash(password, 10);
        const request = pool.request();
        await request
            .input('user', sql.NVarChar, username)
            .input('email', sql.NVarChar, email)
            .input('pass', sql.NVarChar, hash)
            .query('INSERT INTO Users (username, email, password_hash) VALUES (@user, @email, @pass)');
        res.send('Đăng ký tài khoản quản lý thành công!');
    } catch (err) {
        res.status(500).send("Lỗi đăng ký: " + err.message);
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await pool.request()
            .input('email', sql.NVarChar, email)
            .query('SELECT * FROM Users WHERE email = @email');
        
        const user = result.recordset[0];

        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(400).send('Tài khoản hoặc mật khẩu không chính xác!');
        }

        const token = jwt.sign({ userId: user.user_id, isAdmin: user.isAdmin }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.json({ token, username: user.username, isAdmin: user.isAdmin });
    } catch (err) {
        res.status(500).send("Lỗi đăng nhập: " + err.message);
    }
});

// ===== 5. API QUẢN LÝ SINH VIÊN (CHUYÊN ĐỀ 8 & 10) =====

// Lấy danh sách sinh viên kèm tên chuyên ngành
app.get('/api/students', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT s.*, m.name as major_name 
            FROM Students s
            LEFT JOIN Majors m ON s.major_id = m.id
            ORDER BY s.student_id ASC
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).send("Lỗi lấy dữ liệu: " + err.message);
    }
});

// Lấy danh sách chuyên ngành cho Dropdown
app.get('/api/majors', async (req, res) => {
    try {
        const result = await pool.request().query('SELECT * FROM Majors');
        res.json(result.recordset);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// Thêm sinh viên (Yêu cầu Login + WAF bảo vệ đầu vào)
app.post('/api/students', auth, upload.single('image'), async (req, res) => {
    try {
        const { student_id, full_name, dob, major_id, gpa } = req.body;
        let imageUrl = 'https://via.placeholder.com/150'; 

        if (req.file && containerClient) {
            const blobName = Date.now() + "-" + req.file.originalname;
            const blob = containerClient.getBlockBlobClient(blobName);
            await blob.upload(req.file.buffer, req.file.size);
            imageUrl = blob.url;
        }

        await pool.request()
            .input('sid', sql.NVarChar, student_id)
            .input('name', sql.NVarChar, full_name)
            .input('dob', sql.Date, dob)
            .input('mid', sql.Int, parseInt(major_id))
            .input('gpa', sql.Float, parseFloat(gpa))
            .input('img', sql.NVarChar, imageUrl)
            .query(`INSERT INTO Students (student_id, full_name, dob, major_id, gpa, image_url)
                    VALUES (@sid, @name, @dob, @mid, @gpa, @img)`);
        
        res.send('Đã cập nhật sinh viên vào hệ thống!');
    } catch (err) {
        res.status(500).send("Lỗi thêm sinh viên: " + err.message);
    }
});

// Xóa sinh viên (Chỉ Admin mới được xóa)
app.delete('/api/students/:id', auth, isAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM Students WHERE id = @id');
        res.send('Đã xóa hồ sơ sinh viên thành công!');
    } catch (err) {
        res.status(500).send("Lỗi khi xóa: " + err.message);
    }
});

// ===== 6. KHỞI CHẠY SERVER =====
app.listen(port, () => {
    console.log("====================================");
    console.log(`>>> PTIT STUDENT MANAGER ONLINE TẠI PORT: ${port}`);
    console.log("HƯNG KIỂM TRA TRẠNG THÁI:");
    console.log("- DB Connection:", process.env.DB_SERVER ? "OK" : "MISSING");
    console.log("- WAF Shield: ACTIVE");
    console.log("====================================");
});